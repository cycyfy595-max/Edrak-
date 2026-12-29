import React, { useEffect, useRef, useState } from 'react';
import {
  Trash2,
  Download,
  Printer,
  ZoomIn,
  ZoomOut,
  Sun,
  Moon,
  X,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  Lock,
  Sparkles,
} from 'lucide-react';
import type { Language, WhiteboardCommand } from '../types/edrak';

export type BoardTheme = 'paper' | 'dark';

interface InteractiveWhiteboardProps {
  language: Language;
  commands?: WhiteboardCommand[];
  compact?: boolean;
  fullScreen?: boolean;
  defaultTheme?: BoardTheme;
  themeOverride?: BoardTheme;
  onThemeChange?: (theme: BoardTheme) => void;
  hideToolbar?: boolean;
  onClearCommands?: () => void;
  onClose?: () => void;
}

const PIE_PALETTE = ['#0ea5e9', '#14b8a6', '#f59e0b', '#8b5cf6', '#f43f5e', '#10b981'];
const CANVAS_W = 1440;
const CANVAS_H = 860;

/**
 * Read-only smart presenter whiteboard.
 * ONLY ATHAR writes, draws diagrams, highlights equations, and animates steps here.
 * Students cannot draw manually on the board.
 */
export function InteractiveWhiteboard({
  language,
  commands = [],
  compact = false,
  fullScreen = false,
  defaultTheme = 'paper',
  themeOverride,
  onThemeChange,
  hideToolbar = false,
  onClearCommands,
  onClose,
}: InteractiveWhiteboardProps) {
  const isAr = language === 'ar';
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [internalTheme, setInternalTheme] = useState<BoardTheme>(defaultTheme);
  const boardTheme = themeOverride ?? internalTheme;
  const isPaper = boardTheme === 'paper';

  const [zoom, setZoom] = useState(1);
  const [visibleCount, setVisibleCount] = useState(0);
  const [pointerPos, setPointerPos] = useState<{ xPct: number; yPct: number } | null>(null);
  const [activeCaption, setActiveCaption] = useState('');

  const timersRef = useRef<number[]>([]);
  const cursorYRef = useRef<number>(92);
  const rightSlotRef = useRef<number>(0);
  const prevLenRef = useRef<number>(0);

  const toggleTheme = () => {
    const next: BoardTheme = isPaper ? 'dark' : 'paper';
    if (onThemeChange) onThemeChange(next);
    else setInternalTheme(next);
  };

  const clearScheduled = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  const initBoard = (ctx: CanvasRenderingContext2D, w: number, h: number, theme: BoardTheme) => {
    if (theme === 'paper') {
      ctx.fillStyle = '#fbfcfd';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.08)';
      for (let x = 28; x < w; x += 36) {
        for (let y = 28; y < h; y += 36) {
          ctx.beginPath();
          ctx.arc(x, y, 1.15, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.strokeStyle = 'rgba(14, 165, 233, 0.1)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(40, 26);
      ctx.lineTo(w - 40, 26);
      ctx.stroke();
    } else {
      ctx.fillStyle = '#061119';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(20, 241, 198, 0.065)';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y < h; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
    }
    cursorYRef.current = 92;
    rightSlotRef.current = 0;
  };

  const drawSingleCommand = (
    ctx: CanvasRenderingContext2D,
    cmd: WhiteboardCommand,
    theme: BoardTheme,
    isRtl: boolean
  ): { px: number; py: number } => {
    const content = String(cmd.content || '').trim();
    if (!content) return { px: CANVAS_W / 2, py: cursorYRef.current };
    const paper = theme === 'paper';
    const ink = paper ? '#0f172a' : '#f1f5f9';
    const mutedInk = paper ? '#475569' : '#94a3b8';
    const accent =
      cmd.color && cmd.color.startsWith('#')
        ? paper && cmd.color.toLowerCase() === '#ffffff'
          ? '#0f172a'
          : cmd.color
        : paper
          ? '#0d9488'
          : '#14f1c6';

    const padX = 64;
    const visualColW = 470;
    const mainColX = isRtl ? CANVAS_W - padX : padX;
    const mainMaxW = CANVAS_W - padX * 2 - visualColW - 40;
    const visualCenterX = isRtl ? padX + visualColW / 2 : CANVAS_W - padX - visualColW / 2;

    const isVisual = ['triangle', 'circle', 'pie', 'cell'].includes(cmd.type);
    if (!isVisual && cursorYRef.current > CANVAS_H - 110 && !cmd.y) {
      initBoard(ctx, CANVAS_W, CANVAS_H, theme);
    }

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.direction = isRtl ? 'rtl' : 'ltr';
    ctx.textAlign = isRtl ? 'right' : 'left';

    let px = mainColX;
    let py = cursorYRef.current;

    if (cmd.type === 'title') {
      const y = cmd.y ?? cursorYRef.current;
      ctx.font = '800 34px Cairo, Outfit, sans-serif';
      const measured = Math.min(mainMaxW + visualColW * 0.4, ctx.measureText(content.slice(0, 64)).width + 26);
      ctx.fillStyle = paper ? 'rgba(253, 224, 71, 0.42)' : 'rgba(20, 241, 198, 0.16)';
      const hx = isRtl ? mainColX - measured : mainColX - 8;
      ctx.fillRect(hx, y - 28, measured, 38);
      ctx.fillStyle = paper ? '#0f172a' : '#5eead4';
      ctx.fillText(content.slice(0, 64), mainColX, y, mainMaxW + visualColW * 0.35);
      ctx.strokeStyle = paper ? '#0d9488' : 'rgba(20, 241, 198, 0.45)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(isRtl ? mainColX : padX, y + 18);
      ctx.lineTo(
        isRtl ? mainColX - Math.min(measured + 120, mainMaxW) : Math.min(CANVAS_W - padX, padX + measured + 120),
        y + 18
      );
      ctx.stroke();
      px = isRtl ? mainColX - Math.min(measured * 0.6, 220) : mainColX + Math.min(measured * 0.6, 220);
      py = y;
      cursorYRef.current = y + 66;
    } else if (cmd.type === 'equation') {
      const y = cmd.y ?? cursorYRef.current;
      const boxW = Math.min(mainMaxW, 640);
      const boxX = isRtl ? mainColX - boxW : mainColX;
      ctx.fillStyle = paper ? 'rgba(14, 165, 233, 0.09)' : 'rgba(20, 241, 198, 0.1)';
      ctx.strokeStyle = paper ? '#0284c7' : accent;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(boxX, y - 34, boxW, 56, 12);
      ctx.fill();
      ctx.stroke();
      ctx.font = '700 26px "IBM Plex Mono", monospace';
      ctx.fillStyle = paper ? '#b45309' : '#f5b942';
      ctx.direction = 'ltr';
      ctx.textAlign = 'center';
      ctx.fillText(content.slice(0, 56), boxX + boxW / 2, y + 4, boxW - 32);
      px = boxX + boxW / 2;
      py = y;
      cursorYRef.current = y + 68;
    } else if (cmd.type === 'rect') {
      const y = cmd.y ?? cursorYRef.current;
      const rw = Math.min(mainMaxW, 420);
      const rh = 64;
      const rx = isRtl ? mainColX - rw : mainColX;
      ctx.fillStyle = paper ? 'rgba(124, 58, 237, 0.08)' : 'rgba(139, 92, 246, 0.14)';
      ctx.strokeStyle = paper ? '#7c3aed' : '#a78bfa';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.roundRect(rx, y - 30, rw, rh, 12);
      ctx.fill();
      ctx.stroke();
      ctx.font = '700 20px Cairo, Outfit, sans-serif';
      ctx.fillStyle = ink;
      ctx.textAlign = 'center';
      ctx.fillText(content.slice(0, 42), rx + rw / 2, y + 9, rw - 24);
      px = rx + rw / 2;
      py = y + 2;
      cursorYRef.current = y + 74;
    } else if (cmd.type === 'arrow') {
      const y = cmd.y ?? cursorYRef.current;
      const ax1 = mainColX;
      const dir = isRtl ? -1 : 1;
      const ax2 = ax1 + dir * Math.min(mainMaxW - 60, 420);
      ctx.strokeStyle = paper ? '#0284c7' : accent;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ax1, y);
      ctx.lineTo(ax2, y);
      ctx.lineTo(ax2 - dir * 16, y - 9);
      ctx.moveTo(ax2, y);
      ctx.lineTo(ax2 - dir * 16, y + 9);
      ctx.stroke();
      ctx.font = '600 18px Cairo, Outfit, sans-serif';
      ctx.fillStyle = ink;
      ctx.fillText(content.slice(0, 62), mainColX, y - 14, mainMaxW);
      px = ax2;
      py = y;
      cursorYRef.current = y + 54;
    } else if (cmd.type === 'triangle') {
      const slot = rightSlotRef.current++ % 2;
      const baseX = visualCenterX - 130;
      const baseY = slot === 0 ? 310 : 670;
      ctx.beginPath();
      ctx.moveTo(baseX, baseY);
      ctx.lineTo(baseX + 250, baseY);
      ctx.lineTo(baseX, baseY - 175);
      ctx.closePath();
      ctx.fillStyle = paper ? 'rgba(14, 165, 233, 0.12)' : 'rgba(34, 211, 238, 0.12)';
      ctx.fill();
      ctx.strokeStyle = paper ? '#0284c7' : '#22d3ee';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.strokeRect(baseX, baseY - 22, 22, 22);
      ctx.font = 'bold 20px "IBM Plex Mono", monospace';
      ctx.fillStyle = paper ? '#e11d48' : '#f87171';
      ctx.direction = 'ltr';
      ctx.textAlign = 'center';
      ctx.fillText('a', baseX - 20, baseY - 82);
      ctx.fillText('b', baseX + 125, baseY + 28);
      ctx.fillStyle = paper ? '#0d9488' : '#14f1c6';
      ctx.fillText('c', baseX + 142, baseY - 96);
      ctx.font = '700 18px Cairo, Outfit, sans-serif';
      ctx.fillStyle = ink;
      ctx.direction = isRtl ? 'rtl' : 'ltr';
      ctx.fillText(content.slice(0, 42), baseX + 125, baseY + 58, 360);
      px = baseX + 125;
      py = baseY - 70;
    } else if (cmd.type === 'circle') {
      const slot = rightSlotRef.current++ % 2;
      const cx = visualCenterX;
      const cy = slot === 0 ? 235 : 590;
      const r = 92;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = paper ? 'rgba(20, 184, 166, 0.12)' : 'rgba(20, 241, 198, 0.12)';
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.beginPath();
      ctx.setLineDash([6, 5]);
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + r, cy);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.font = '700 18px Cairo, Outfit, sans-serif';
      ctx.fillStyle = ink;
      ctx.textAlign = 'center';
      ctx.fillText(content.slice(0, 32), cx, cy + r + 32, 340);
      px = cx;
      py = cy;
    } else if (cmd.type === 'pie') {
      const slot = rightSlotRef.current++ % 2;
      const cx = visualCenterX - 55;
      const cy = slot === 0 ? 230 : 590;
      const r = 104;
      const parsed = content
        .split(/[,،;]/)
        .map((pair) => {
          const parts = pair.split(':');
          if (parts.length < 2) return null;
          const label = parts[0].trim();
          const num = parseFloat(parts[1].replace(/[^\d.]/g, ''));
          if (!label || !Number.isFinite(num) || num <= 0) return null;
          return { label, num };
        })
        .filter((item): item is { label: string; num: number } => Boolean(item));
      const slices = parsed.length
        ? parsed.slice(0, 6)
        : [
            { label: isRtl ? 'الجزء 1' : 'Part A', num: 50 },
            { label: isRtl ? 'الجزء 2' : 'Part B', num: 35 },
            { label: isRtl ? 'الجزء 3' : 'Part C', num: 15 },
          ];
      const total = slices.reduce((s, item) => s + item.num, 0) || 1;
      let startAngle = -Math.PI / 2;

      slices.forEach((slice, i) => {
        const angle = (slice.num / total) * Math.PI * 2;
        const mid = startAngle + angle / 2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, r, startAngle, startAngle + angle);
        ctx.closePath();
        ctx.fillStyle = paper ? `${PIE_PALETTE[i % PIE_PALETTE.length]}33` : `${PIE_PALETTE[i % PIE_PALETTE.length]}55`;
        ctx.fill();
        ctx.strokeStyle = PIE_PALETTE[i % PIE_PALETTE.length];
        ctx.lineWidth = 2.6;
        ctx.stroke();

        const pct = Math.round((slice.num / total) * 100);
        const lx = cx + Math.cos(mid) * (r * 0.62);
        const ly = cy + Math.sin(mid) * (r * 0.62);
        ctx.font = 'bold 15px "IBM Plex Mono", monospace';
        ctx.fillStyle = ink;
        ctx.direction = 'ltr';
        ctx.textAlign = 'center';
        ctx.fillText(`${pct}%`, lx, ly + 5);
        startAngle += angle;
      });

      const legX = cx + r + 24;
      slices.forEach((slice, i) => {
        const ly = cy - (slices.length * 28) / 2 + i * 28 + 10;
        ctx.fillStyle = PIE_PALETTE[i % PIE_PALETTE.length];
        ctx.fillRect(legX, ly - 10, 14, 14);
        ctx.font = '600 15px Cairo, Outfit, sans-serif';
        ctx.fillStyle = ink;
        ctx.direction = isRtl ? 'rtl' : 'ltr';
        ctx.textAlign = 'left';
        const pct = Math.round((slice.num / total) * 100);
        ctx.fillText(`${slice.label} (${pct}%)`, legX + 22, ly + 2, 160);
      });
      px = cx;
      py = cy;
    } else if (cmd.type === 'cell') {
      const slot = rightSlotRef.current++ % 2;
      const cx = visualCenterX;
      const cy = slot === 0 ? 245 : 600;
      const r = 112;
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 1.18, r * 0.94, 0, 0, Math.PI * 2);
      ctx.fillStyle = paper ? 'rgba(16, 185, 129, 0.08)' : 'rgba(20, 241, 198, 0.08)';
      ctx.fill();
      ctx.strokeStyle = paper ? '#0f766e' : '#14f1c6';
      ctx.lineWidth = 3.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 1.09, r * 0.85, 0, 0, Math.PI * 2);
      ctx.strokeStyle = paper ? 'rgba(15, 118, 110, 0.3)' : 'rgba(20, 241, 198, 0.28)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(cx - 10, cy - 8, 38, 0, Math.PI * 2);
      ctx.fillStyle = paper ? 'rgba(139, 92, 246, 0.2)' : 'rgba(167, 139, 250, 0.25)';
      ctx.fill();
      ctx.strokeStyle = '#7c3aed';
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx - 12, cy - 10, 14, 0, Math.PI * 2);
      ctx.fillStyle = '#6d28d9';
      ctx.fill();

      [
        { x: cx + 62, y: cy - 30, rot: 0.4 },
        { x: cx - 64, y: cy + 44, rot: -0.5 },
      ].forEach((m) => {
        ctx.save();
        ctx.translate(m.x, m.y);
        ctx.rotate(m.rot);
        ctx.beginPath();
        ctx.ellipse(0, 0, 26, 12, 0, 0, Math.PI * 2);
        ctx.fillStyle = paper ? 'rgba(245, 158, 11, 0.28)' : 'rgba(251, 191, 36, 0.3)';
        ctx.fill();
        ctx.strokeStyle = '#d97706';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      });

      ctx.strokeStyle = '#0284c7';
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.arc(cx + 38, cy + 44 + i * 7, 24 - i * 4, Math.PI * 0.2, Math.PI * 0.9);
        ctx.stroke();
      }

      ctx.font = '700 14px Cairo, Outfit, sans-serif';
      ctx.fillStyle = ink;
      const callouts = isRtl
        ? [
            { lx: cx - 10, ly: cy - 8, tx: cx - r - 28, ty: cy - 58, label: 'النواة' },
            { lx: cx + 62, ly: cy - 30, tx: cx + r + 14, ty: cy - 52, label: 'الميتوكوندريا' },
            { lx: cx + 48, ly: cy + 48, tx: cx + r + 14, ty: cy + 52, label: 'جهاز جولجي' },
            { lx: cx - 96, ly: cy + 54, tx: cx - r - 24, ty: cy + 66, label: 'غشاء الخلية' },
          ]
        : [
            { lx: cx - 10, ly: cy - 8, tx: cx - r - 28, ty: cy - 58, label: 'Nucleus' },
            { lx: cx + 62, ly: cy - 30, tx: cx + r + 12, ty: cy - 52, label: 'Mitochondria' },
            { lx: cx + 48, ly: cy + 48, tx: cx + r + 12, ty: cy + 52, label: 'Golgi' },
            { lx: cx - 96, ly: cy + 54, tx: cx - r - 24, ty: cy + 66, label: 'Membrane' },
          ];
      callouts.forEach((c) => {
        ctx.strokeStyle = mutedInk;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(c.lx, c.ly);
        ctx.lineTo(c.tx, c.ty);
        ctx.stroke();
        ctx.direction = isRtl ? 'rtl' : 'ltr';
        ctx.textAlign = c.tx < cx ? 'right' : 'left';
        ctx.fillText(c.label, c.tx + (c.tx < cx ? -4 : 4), c.ty + 4);
      });

      ctx.textAlign = 'center';
      ctx.font = '700 18px Cairo, Outfit, sans-serif';
      ctx.fillText(content.slice(0, 38), cx, cy + r + 32, 340);
      px = cx;
      py = cy;
    } else if (cmd.type === 'staff') {
      const y = cmd.y ?? Math.min(CANVAS_H - 180, cursorYRef.current + 12);
      const sx = padX + 20;
      const sw = Math.min(CANVAS_W - padX * 2 - 40, mainMaxW + 180);
      ctx.strokeStyle = paper ? '#334155' : 'rgba(148, 163, 184, 0.85)';
      ctx.lineWidth = 2;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(sx, y + i * 18);
        ctx.lineTo(sx + sw, y + i * 18);
        ctx.stroke();
      }
      const notes = ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C'];
      notes.forEach((n, ni) => {
        const nx = sx + 68 + ni * Math.max(66, (sw - 120) / 8);
        const ny = y + 72 - ni * 9;
        ctx.beginPath();
        ctx.ellipse(nx, ny, 11, 8, -0.3, 0, Math.PI * 2);
        ctx.fillStyle = paper ? '#0d9488' : '#14f1c6';
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(nx + 10, ny);
        ctx.lineTo(nx + 10, ny - 36);
        ctx.strokeStyle = paper ? '#0d9488' : '#14f1c6';
        ctx.lineWidth = 2.4;
        ctx.stroke();
        ctx.font = 'bold 15px "IBM Plex Mono", monospace';
        ctx.direction = 'ltr';
        ctx.textAlign = 'center';
        ctx.fillStyle = paper ? '#0f172a' : '#e2e8f0';
        ctx.fillText(n, nx, y + 104);
      });
      ctx.font = '700 20px Cairo, Outfit, sans-serif';
      ctx.fillStyle = paper ? '#b45309' : '#f5b942';
      ctx.direction = isRtl ? 'rtl' : 'ltr';
      ctx.textAlign = isRtl ? 'right' : 'left';
      ctx.fillText(content.slice(0, 62), mainColX, y - 18, mainMaxW);
      px = sx + sw / 2;
      py = y + 36;
      cursorYRef.current = y + 140;
    } else if (cmd.type === 'table') {
      const rows = content
        .split(/\n|;/)
        .map((r) => r.trim())
        .filter(Boolean)
        .slice(0, 6);
      const startY = cmd.y ?? cursorYRef.current - 20;
      const tblW = Math.min(mainMaxW, 740);
      const tblX = isRtl ? mainColX - tblW : mainColX;
      const rowH = 42;
      rows.forEach((row, rIdx) => {
        const cols = row.split('|').map((c) => c.trim()).filter(Boolean);
        const colCount = Math.max(1, cols.length);
        const colW = tblW / colCount;
        const ry = startY + rIdx * rowH;
        ctx.fillStyle =
          rIdx === 0
            ? paper
              ? 'rgba(14, 165, 233, 0.14)'
              : 'rgba(20, 241, 198, 0.16)'
            : paper
              ? rIdx % 2 === 0
                ? 'rgba(15, 23, 42, 0.025)'
                : '#ffffff'
              : 'rgba(255, 255, 255, 0.03)';
        ctx.fillRect(tblX, ry, tblW, rowH);
        ctx.strokeStyle = paper ? 'rgba(15, 23, 42, 0.25)' : 'rgba(20, 241, 198, 0.35)';
        ctx.lineWidth = 1.4;
        ctx.strokeRect(tblX, ry, tblW, rowH);
        ctx.fillStyle = rIdx === 0 ? (paper ? '#0369a1' : '#5eead4') : ink;
        ctx.font = rIdx === 0 ? 'bold 17px Cairo, sans-serif' : '500 16px Cairo, sans-serif';
        ctx.textAlign = 'center';
        cols.forEach((cell, cIdx) => {
          const drawCol = isRtl ? colCount - 1 - cIdx : cIdx;
          ctx.fillText(cell.slice(0, 28), tblX + drawCol * colW + colW / 2, ry + 26, colW - 14);
        });
      });
      px = tblX + tblW / 2;
      py = startY + (rows.length * rowH) / 2;
      cursorYRef.current = startY + rows.length * rowH + 34;
    } else {
      const y = cmd.y ?? cursorYRef.current;
      ctx.font = cmd.type === 'bullet' ? '600 22px Cairo, Outfit, sans-serif' : '500 22px Cairo, Outfit, sans-serif';
      const prefix = cmd.type === 'bullet' ? '• ' : '';
      if (cmd.type === 'bullet' && paper) {
        const bx = isRtl ? mainColX - 6 : mainColX + 6;
        ctx.fillStyle = accent;
        ctx.beginPath();
        ctx.arc(bx, y - 6, 4.5, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = ink;
        ctx.fillText(content.slice(0, 96), isRtl ? mainColX - 20 : mainColX + 20, y, mainMaxW - 24);
      } else {
        ctx.fillStyle = cmd.type === 'bullet' ? ink : accent;
        ctx.fillText(`${prefix}${content}`.slice(0, 96), mainColX, y, mainMaxW);
      }
      px = isRtl ? mainColX - 180 : mainColX + 180;
      py = y;
      cursorYRef.current = y + 48;
    }

    ctx.restore();
    return { px, py };
  };

  // Render exact prefix of commands[0..visibleCount)
  const renderCount = (count: number, theme: BoardTheme, showPointer = false) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    initBoard(ctx, canvas.width, canvas.height, theme);

    const safeCount = Math.max(0, Math.min(count, commands.length));
    let lastPt: { px: number; py: number } | null = null;
    for (let i = 0; i < safeCount; i++) {
      lastPt = drawSingleCommand(ctx, commands[i], theme, isAr);
    }

    if (safeCount === 0) {
      // Friendly clean presenter empty state right on the board
      ctx.save();
      ctx.font = '700 28px Cairo, Outfit, sans-serif';
      ctx.fillStyle = theme === 'paper' ? 'rgba(15,23,42,0.28)' : 'rgba(94,234,212,0.3)';
      ctx.textAlign = 'center';
      ctx.direction = isAr ? 'rtl' : 'ltr';
      ctx.fillText(
        isAr ? 'سبورة أثَر الذكية — أثَر يكتب ويرسم هنا أثناء الشرح' : 'ATHAR Presenter Board — ATHAR writes & draws here live',
        CANVAS_W / 2,
        CANVAS_H / 2 - 10
      );
      ctx.font = '500 18px Cairo, Outfit, sans-serif';
      ctx.fillStyle = theme === 'paper' ? 'rgba(15,23,42,0.2)' : 'rgba(226,232,240,0.22)';
      ctx.fillText(
        isAr ? 'اسأل بالصوت أو ارفع كتابًا أو صورة وسيتولى أثَر الشرح والرسم تلقائيًا' : 'Speak, type, or upload a book/image and ATHAR will teach & draw automatically',
        CANVAS_W / 2,
        CANVAS_H / 2 + 30
      );
      ctx.restore();
      setPointerPos(null);
      setActiveCaption('');
      return;
    }

    if (showPointer && lastPt) {
      setPointerPos({ xPct: (lastPt.px / CANVAS_W) * 100, yPct: (lastPt.py / CANVAS_H) * 100 });
      setActiveCaption(String(commands[safeCount - 1]?.content || '').slice(0, 80));
    } else if (!showPointer) {
      setPointerPos(null);
    }
  };

  // Re-render when theme changes
  useEffect(() => {
    renderCount(visibleCount, boardTheme, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [boardTheme, isAr]);

  // Animate newly arriving commands step-by-step with laser pointer
  useEffect(() => {
    if (commands.length < prevLenRef.current || commands.length === 0) {
      clearScheduled();
      prevLenRef.current = commands.length;
      setVisibleCount(commands.length);
      renderCount(commands.length, boardTheme, commands.length > 0);
      return;
    }

    if (commands.length === prevLenRef.current) return;

    const startFrom = prevLenRef.current;
    prevLenRef.current = commands.length;
    clearScheduled();

    for (let nextIdx = startFrom + 1; nextIdx <= commands.length; nextIdx++) {
      const delay = (nextIdx - startFrom - 1) * 320;
      const tid = window.setTimeout(() => {
        setVisibleCount(nextIdx);
        renderCount(nextIdx, boardTheme, true);
      }, delay);
      timersRef.current.push(tid);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [commands]);

  useEffect(() => {
    renderCount(commands.length, boardTheme, false);
    return () => clearScheduled();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const replayAnimation = () => {
    if (!commands.length) return;
    clearScheduled();
    setVisibleCount(0);
    renderCount(0, boardTheme, false);
    for (let i = 1; i <= commands.length; i++) {
      const tid = window.setTimeout(() => {
        setVisibleCount(i);
        renderCount(i, boardTheme, true);
      }, i * 380);
      timersRef.current.push(tid);
    }
  };

  const stepTo = (next: number) => {
    clearScheduled();
    const clamped = Math.max(0, Math.min(commands.length, next));
    setVisibleCount(clamped);
    renderCount(clamped, boardTheme, clamped > 0);
  };

  const exportPng = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `athar-board-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div
      className={`overflow-hidden flex flex-col ${
        fullScreen
          ? `w-full h-full ${isPaper ? 'bg-[#fbfcfd]' : 'bg-[#061119]'}`
          : 'edrak-glass rounded-2xl'
      }`}
    >
      {/* Clean Presenter Toolbar (NO manual student drawing tools!) */}
      {!hideToolbar && (
        <div
          className={`px-3 py-2 border-b flex flex-wrap items-center justify-between gap-2 shrink-0 ${
            isPaper
              ? 'bg-white/95 border-slate-200 text-slate-700'
              : 'bg-black/45 border-white/10 text-slate-200'
          }`}
        >
          <div className="flex items-center gap-2 text-xs font-bold">
            <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[11px] ${
              isPaper
                ? 'bg-teal-50 border-teal-200 text-teal-700'
                : 'bg-emerald-500/15 border-[#14f1c6]/35 text-[#5eead4]'
            }`}>
              <Lock className="w-3 h-3" />
              <span>{isAr ? 'أثَر فقط يكتب ويرسم' : 'ATHAR Presenter Only'}</span>
            </span>

            {commands.length > 0 && (
              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => stepTo(visibleCount - 1)}
                  disabled={visibleCount <= 1}
                  title={isAr ? 'الخطوة السابقة' : 'Previous step'}
                  className={`p-1 rounded-lg cursor-pointer disabled:opacity-35 ${isPaper ? 'hover:bg-slate-100' : 'hover:bg-white/10'}`}
                >
                  {isAr ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
                </button>
                <span className="text-[11px] font-mono tabular-nums px-1">
                  {visibleCount}/{commands.length}
                </span>
                <button
                  type="button"
                  onClick={() => stepTo(visibleCount + 1)}
                  disabled={visibleCount >= commands.length}
                  title={isAr ? 'الخطوة التالية' : 'Next step'}
                  className={`p-1 rounded-lg cursor-pointer disabled:opacity-35 ${isPaper ? 'hover:bg-slate-100' : 'hover:bg-white/10'}`}
                >
                  {isAr ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                </button>
                <button
                  type="button"
                  onClick={replayAnimation}
                  title={isAr ? 'إعادة عرض الشرح خطوة بخطوة' : 'Replay explanation'}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold bg-amber-500/15 text-amber-600 dark:text-amber-300 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span className="hidden sm:inline">{isAr ? 'إعادة' : 'Replay'}</span>
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={toggleTheme}
              title={isPaper ? (isAr ? 'سبورة داكنة' : 'Dark Board') : (isAr ? 'سبورة بيضاء' : 'White Board')}
              className={`p-1.5 rounded-lg cursor-pointer ${isPaper ? 'hover:bg-slate-100 text-slate-700' : 'hover:bg-white/10 text-amber-300'}`}
            >
              {isPaper ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
              title={isAr ? 'تصغير' : 'Zoom out'}
              className={`p-1.5 rounded-lg cursor-pointer ${isPaper ? 'hover:bg-slate-100' : 'hover:bg-white/10'}`}
            >
              <ZoomOut className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.15).toFixed(2))))}
              title={isAr ? 'تكبير' : 'Zoom in'}
              className={`p-1.5 rounded-lg cursor-pointer ${isPaper ? 'hover:bg-slate-100' : 'hover:bg-white/10'}`}
            >
              <ZoomIn className="w-4 h-4" />
            </button>
            {onClearCommands && commands.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  clearScheduled();
                  onClearCommands();
                }}
                title={isAr ? 'مسح السبورة' : 'Clear board'}
                className="p-1.5 rounded-lg text-red-500 hover:bg-red-500/10 cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              onClick={exportPng}
              title={isAr ? 'حفظ صورة PNG' : 'Save PNG'}
              className="p-1.5 rounded-lg text-teal-600 dark:text-[#14f1c6] hover:bg-teal-500/10 cursor-pointer"
            >
              <Download className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              title={isAr ? 'طباعة / PDF' : 'Print / PDF'}
              className="p-1.5 rounded-lg text-amber-600 dark:text-amber-400 hover:bg-amber-500/10 cursor-pointer"
            >
              <Printer className="w-4 h-4" />
            </button>
            {onClose && (
              <button type="button" onClick={onClose} title={isAr ? 'إغلاق' : 'Close'} className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/60 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
      )}

      {/* Canvas Display (Read-Only: pointer-events-none so student cannot draw) */}
      <div
        className={`relative overflow-auto flex items-center justify-center select-none ${
          fullScreen ? 'flex-1 min-h-0 p-1' : compact ? 'h-[360px] p-2' : 'h-[540px] p-2'
        } ${isPaper ? 'bg-[#fbfcfd]' : 'bg-[#061119]'}`}
      >
        <div
          className="relative w-full h-full flex items-center justify-center transition-transform"
          style={{ transform: `scale(${zoom})`, transformOrigin: 'center center' }}
        >
          <canvas
            ref={canvasRef}
            width={CANVAS_W}
            height={CANVAS_H}
            className={`w-full h-full object-contain max-w-full pointer-events-none ${
              fullScreen ? '' : 'rounded-lg border border-teal-500/20'
            }`}
          />

          {/* Glowing Laser Presenter Dot marking where ATHAR is writing right now */}
          {pointerPos && (
            <div
              className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 transition-all duration-300"
              style={{ left: `${pointerPos.xPct}%`, top: `${pointerPos.yPct}%` }}
            >
              <span className="block w-4 h-4 rounded-full bg-[#14f1c6] shadow-[0_0_20px_rgba(20,241,198,0.95)] ring-4 ring-[#14f1c6]/30 animate-ping" />
              <span className="block w-2.5 h-2.5 rounded-full bg-teal-400 border border-white absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />
            </div>
          )}
        </div>

        {/* Live Writing Caption Pill */}
        {activeCaption && fullScreen && (
          <div className="pointer-events-none fixed bottom-20 left-1/2 -translate-x-1/2 max-w-[88vw] px-3.5 py-1.5 rounded-full bg-slate-900/80 text-white text-[11px] sm:text-xs backdrop-blur-md truncate shadow-lg inline-flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 text-[#14f1c6] shrink-0" />
            <span className="truncate">{activeCaption}</span>
          </div>
        )}
      </div>
    </div>
  );
}
