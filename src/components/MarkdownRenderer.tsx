import React, { useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';

interface MarkdownRendererProps {
  text: string;
  className?: string;
}

function renderInline(line: string, keyPrefix: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Matches **bold**, `code`, *italic*, or [label](https://url)
  const tokenRe = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*\n]+\*|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let idx = 0;

  while ((m = tokenRe.exec(line)) !== null) {
    if (m.index > last) {
      nodes.push(line.slice(last, m.index));
    }
    const tok = m[0];
    if (tok.startsWith('**') && tok.endsWith('**')) {
      nodes.push(
        <strong key={`${keyPrefix}_b_${idx++}`} className="font-bold text-slate-900 dark:text-white">
          {tok.slice(2, -2)}
        </strong>
      );
    } else if (tok.startsWith('`') && tok.endsWith('`')) {
      nodes.push(
        <code
          key={`${keyPrefix}_c_${idx++}`}
          dir="ltr"
          className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-700 dark:text-[#5eead4] font-mono text-[0.88em]"
        >
          {tok.slice(1, -1)}
        </code>
      );
    } else if (tok.startsWith('*') && tok.endsWith('*')) {
      nodes.push(
        <em key={`${keyPrefix}_i_${idx++}`} className="italic opacity-90">
          {tok.slice(1, -1)}
        </em>
      );
    } else if (tok.startsWith('[')) {
      const lm = tok.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
      if (lm) {
        nodes.push(
          <a
            key={`${keyPrefix}_a_${idx++}`}
            href={lm[2]}
            target="_blank"
            rel="noopener noreferrer"
            className="text-cyan-600 dark:text-cyan-300 underline inline-flex items-center gap-0.5 hover:opacity-80"
          >
            {lm[1]}
            <ExternalLink className="w-3 h-3 inline shrink-0" />
          </a>
        );
      } else {
        nodes.push(tok);
      }
    }
    last = m.index + tok.length;
  }

  if (last < line.length) {
    nodes.push(line.slice(last));
  }
  return nodes;
}

function CodeBlock({ lang, code }: { lang: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard?.writeText(code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div dir="ltr" className="my-2.5 rounded-xl overflow-hidden border border-white/15 bg-[#071018]">
      <div className="flex items-center justify-between px-3 py-1.5 bg-white/5 text-[11px] text-slate-300 font-mono">
        <span>{lang || 'code'}</span>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1 hover:text-[#14f1c6] cursor-pointer"
        >
          {copied ? <Check className="w-3.5 h-3.5 text-[#14f1c6]" /> : <Copy className="w-3.5 h-3.5" />}
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <pre className="p-3.5 overflow-x-auto text-xs font-mono text-emerald-100 leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
}

/**
 * Safe React-based Markdown renderer (no dangerouslySetInnerHTML).
 * Supports headings, bold, italic, inline/block code with copy button, tables, lists, blockquotes, and links.
 */
export function MarkdownRenderer({ text, className = '' }: MarkdownRendererProps) {
  const lines = String(text || '').replace(/\r\n/g, '\n').split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];

    // Fenced code block
    if (line.trim().startsWith('```')) {
      const lang = line.trim().slice(3).trim();
      const buf: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        buf.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      blocks.push(<CodeBlock key={`cb_${i}`} lang={lang} code={buf.join('\n')} />);
      continue;
    }

    // Markdown table
    if (line.trim().startsWith('|') && i + 1 < lines.length && /^\s*\|[\s\-:|]+\|\s*$/.test(lines[i + 1])) {
      const parseRow = (r: string) =>
        r
          .trim()
          .replace(/^\|/, '')
          .replace(/\|$/, '')
          .split('|')
          .map((c) => c.trim());
      const headers = parseRow(line);
      i += 2; // skip header & separator
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(parseRow(lines[i]));
        i++;
      }
      blocks.push(
        <div key={`tbl_${i}`} className="my-2.5 overflow-x-auto rounded-xl border border-slate-200 dark:border-white/15">
          <table className="w-full text-xs">
            <thead className="bg-emerald-500/15 text-emerald-800 dark:text-[#5eead4]">
              <tr>
                {headers.map((h, hi) => (
                  <th key={hi} className="px-3 py-2 text-start font-bold border-b border-white/10">
                    {renderInline(h, `th_${i}_${hi}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/70 dark:divide-white/5">
              {rows.map((r, ri) => (
                <tr key={ri} className="hover:bg-white/[0.03]">
                  {r.map((c, ci) => (
                    <td key={ci} className="px-3 py-2 align-top">
                      {renderInline(c, `td_${i}_${ri}_${ci}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Headings
    if (line.startsWith('### ')) {
      blocks.push(
        <h4 key={`h3_${i}`} className="text-sm font-bold text-emerald-700 dark:text-[#5eead4] mt-3 mb-1">
          {renderInline(line.slice(4), `h3_${i}`)}
        </h4>
      );
      i++;
      continue;
    }
    if (line.startsWith('## ')) {
      blocks.push(
        <h3 key={`h2_${i}`} className="text-base font-bold text-slate-900 dark:text-white mt-3.5 mb-1.5">
          {renderInline(line.slice(3), `h2_${i}`)}
        </h3>
      );
      i++;
      continue;
    }
    if (line.startsWith('# ')) {
      blocks.push(
        <h2 key={`h1_${i}`} className="text-lg font-extrabold text-slate-900 dark:text-white mt-3 mb-2">
          {renderInline(line.slice(2), `h1_${i}`)}
        </h2>
      );
      i++;
      continue;
    }

    // Blockquote
    if (line.trim().startsWith('> ')) {
      const qBuf: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('> ')) {
        qBuf.push(lines[i].trim().slice(2));
        i++;
      }
      blocks.push(
        <blockquote
          key={`bq_${i}`}
          className="my-2 ps-3 border-s-2 border-[#14f1c6]/60 text-slate-600 dark:text-slate-300 italic text-sm"
        >
          {qBuf.map((ql, qi) => (
            <p key={qi}>{renderInline(ql, `bq_${i}_${qi}`)}</p>
          ))}
        </blockquote>
      );
      continue;
    }

    // Horizontal rule
    if (/^\s*---+\s*$/.test(line)) {
      blocks.push(<hr key={`hr_${i}`} className="my-3 border-slate-200 dark:border-white/10" />);
      i++;
      continue;
    }

    // Unordered list
    if (/^\s*[-*•]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*[-*•]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*[-*•]\s+/, ''));
        i++;
      }
      blocks.push(
        <ul key={`ul_${i}`} className="my-1.5 list-disc list-inside space-y-1 text-sm">
          {items.map((it, ii) => (
            <li key={ii} className="leading-relaxed">
              {renderInline(it, `ul_${i}_${ii}`)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(lines[i].replace(/^\s*\d+[.)]\s+/, ''));
        i++;
      }
      blocks.push(
        <ol key={`ol_${i}`} className="my-1.5 list-decimal list-inside space-y-1 text-sm">
          {items.map((it, ii) => (
            <li key={ii} className="leading-relaxed">
              {renderInline(it, `ol_${i}_${ii}`)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Blank line
    if (!line.trim()) {
      blocks.push(<div key={`sp_${i}`} className="h-1.5" />);
      i++;
      continue;
    }

    // Normal paragraph
    blocks.push(
      <p key={`p_${i}`} className="leading-relaxed">
        {renderInline(line, `p_${i}`)}
      </p>
    );
    i++;
  }

  return <div className={`space-y-1 text-sm ${className}`}>{blocks}</div>;
}
