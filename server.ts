import 'dotenv/config';
import express from 'express';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer } from 'ws';
import {
  Behavior,
  Modality,
  ThinkingLevel,
  Type,
  type FunctionDeclaration,
  type LiveServerMessage,
} from '@google/genai';
import {
  ai,
  audioAi,
  liveAi,
  MODELS,
  isAiConfigured,
  getProviderRegistry,
  getFacultySystemDirective,
  runTutorInteraction,
  extractJson,
  formatAiError,
} from './server/aiProvider.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const server = http.createServer(app);

app.use(express.json({ limit: '25mb' }));

// Health & AI provider status (no secrets exposed)
app.get('/api/ai/status', (_req, res) => {
  res.json({
    configured: isAiConfigured(),
    providers: getProviderRegistry(),
  });
});

// ---- ATHAR Tutoring Chat + Web Search Grounding + Synchronized Whiteboard Commands ----
app.post('/api/athar/chat', async (req, res) => {
  if (!isAiConfigured()) {
    return res.status(503).json({ error: 'خدمة الذكاء الاصطناعي غير مهيأة حاليًا (GEMINI_API_KEY غير متوفر).' });
  }
  try {
    const {
      message,
      history = [],
      mode = 'tutor',
      style = 'step-by-step',
      language = 'ar',
      facultyName = 'عام',
      department = '',
      year = '',
      courseTitle = '',
      memory = null,
      fileContext = '',
      fileName = '',
      imageBase64 = '',
      imageMime = '',
      withWhiteboard = true,
      useWebSearch = false,
      deepMode = false,
      extraInstruction = '',
    } = req.body || {};

    if (!message || typeof message !== 'string') {
      return res.status(400).json({ error: 'الرسالة مطلوبة.' });
    }

    const modeMap: Record<string, string> = {
      tutor: 'مدرس يشرح المفهوم بوضوح بطريقة Markdown منظمة (عناوين، نقاط، جداول، أمثلة محلولة، وسؤال فهم قصير).',
      assistant: 'مساعد ذكي شامل بأسلوب ChatGPT يجيب بدقة وعمق وتنسيق Markdown احترافي.',
      examiner: 'ممتحن يختبر الطالب بأسئلة متدرجة بأسلوب سقراطي ويصحح إجاباته مع تفسير.',
      reviewer: 'مراجع يلخص ويراجع أهم النقاط والقوانين والروابط قبل الامتحان في جداول ونقاط.',
      analyst: 'محلل يفكك النصوص والملفات والجداول ويستخرج العلاقات والمفاهيم بدقة مع ذكر الصفحة/القسم.',
      coach: 'مدرب عملي يعطي تمارين وتطبيقات وتلميحات متدرجة بدون حرق الحل مباشرة.',
      translator: 'مترجم أكاديمي دقيق يحافظ على المصطلحات العلمية ويقدم المقابل العربي والإنجليزي.',
      planner: 'منظم مذاكرة يبني خططًا وجداول زمنية واضحة بالأولويات.',
      researcher: 'باحث أكاديمي يقترح محاور البحث، الفرضيات، المنهجية، والمراجع العلمية الموثقة.',
    };

    const styleMap: Record<string, string> = {
      simple: 'شرح مبسط جدًا للمبتدئين باستخدام تشبيهات يومية.',
      academic: 'شرح أكاديمي مفصل ودقيق بالمصطلحات العلمية والمقارنات.',
      quick: 'مراجعة سريعة ومركزة في نقاط مختصرة.',
      'step-by-step': 'شرح خطوة بخطوة مع توضيح كل خطوة قبل الانتقال للتالية.',
      examples: 'شرح يركز على الأمثلة التطبيقية المحلولة والتمارين.',
      'voice-only': 'أسلوب حواري طبيعي مختصر ومناسب للاستماع الصوتي المباشر.',
      'voice-whiteboard': 'أسلوب شرح حي ومتزامن مع الرسم والكتابة على السبورة.',
      'file-based': 'اعتمد أساسًا على الملف المرفوع مع الإشارة إلى أرقام الصفحات/الأقسام وتمييز أي إضافة خارجية.',
    };

    const memoryText = memory
      ? `\nالذاكرة التعليمية للطالب:\n- آخر نقطة توقف عندها: ${memory.lastStoppedTopic || 'لا توجد'}\n- دروس مكتملة: ${(memory.completedLessons || []).slice(0, 10).join('، ') || 'لا توجد'}\n- نقاط تحتاج مراجعة: ${(memory.weakTopics || []).slice(0, 10).join('، ') || 'لا توجد'}`
      : '';

    const docText = fileContext
      ? `\n[محتوى الملف المرفق: ${fileName || 'مستند'}]\n${String(fileContext).slice(0, 18000)}\n[نهاية الملف المرفق]`
      : '';

    const historyText = Array.isArray(history) && history.length > 0
      ? `\nسياق المحادثة السابقة:\n${history
          .slice(-12)
          .map((h: { role?: string; text?: string }) => `${h.role === 'user' ? 'الطالب' : 'أثَر'}: ${String(h.text || '').slice(0, 900)}`)
          .join('\n')}`
      : '';

    const systemInstruction = [
      getFacultySystemDirective(facultyName, department, year, language),
      courseTitle ? `المادة الحالية: ${courseTitle}` : '',
      `الوضع النشط: ${modeMap[mode] || modeMap.tutor}`,
      `أسلوب الشرح: ${styleMap[style] || styleMap['step-by-step']}`,
      extraInstruction && typeof extraInstruction === 'string'
        ? `توجيهات إضافية من إدارة المنصة:\n${extraInstruction.slice(0, 1200)}`
        : '',
      memoryText,
      useWebSearch
        ? 'استخدم البحث في الويب عند الحاجة لتقديم أحدث المعلومات الدقيقة والموثقة. أجب بصيغة Markdown منظمة وغنية.'
        : 'أخرج ردك بصيغة JSON فقط حسب المخطط المحدد. استخدم Markdown غني (عناوين، **غامق**، قوائم، جداول، كود) داخل reply، وأوامر رسم مفيدة ومتزامنة في whiteboardCommands عند تفعيل السبورة (title, bullet, equation, triangle, rect, circle, pie, cell, arrow, table, staff).',
    ]
      .filter(Boolean)
      .join('\n');

    const prompt = `${historyText}${docText}\n\nسؤال الطالب:\n${message.slice(0, 5000)}`;
    const hasImage = Boolean(imageBase64 && String(imageMime).startsWith('image/'));
    const inputPayload = hasImage
      ? [
          { type: 'image', mime_type: String(imageMime), data: String(imageBase64) },
          { type: 'text', text: prompt },
        ]
      : prompt;

    // When Web Search Grounding is enabled, try Google Search and gracefully fall back if grounding quota is busy
    if (useWebSearch) {
      try {
        const interaction = await ai.interactions.create({
          model: MODELS.tutor,
          system_instruction: systemInstruction,
          input: inputPayload as never,
          tools: [{ type: 'google_search' }],
          store: false,
          generation_config: { thinking_level: deepMode ? 'medium' : 'low' },
        });

        const sources: Array<{ url: string; title?: string }> = [];
        const seen = new Set<string>();
        for (const step of interaction.steps ?? []) {
          if (step.type === 'model_output') {
            for (const block of step.content ?? []) {
              if (block.type === 'text') {
                for (const ann of block.annotations ?? []) {
                  if (ann.type === 'url_citation' && ann.url && !seen.has(ann.url)) {
                    seen.add(ann.url);
                    sources.push({ url: ann.url, title: ann.title });
                  }
                }
              }
            }
          }
        }

        return res.json({
          reply: interaction.output_text || 'تم البحث ولم تتوفر نتيجة نصية.',
          followUpQuestion: '',
          sourceNote: sources.length > 0 ? (language === 'en' ? `Verified from ${sources.length} web sources` : `موثق من ${sources.length} مصادر عبر الويب`) : '',
          detectedTopic: message.slice(0, 60),
          sources: sources.slice(0, 8),
          whiteboardCommands: [],
        });
      } catch {
        // Grounding quota busy on free tier — seamlessly continue with normal answer!
        const fallbackRes = await runTutorInteraction({
          system_instruction: systemInstruction,
          input: inputPayload as never,
          store: false,
          generation_config: { thinking_level: 'low' },
        });
        return res.json({
          reply: fallbackRes.output_text || 'تعذر الوصول للبحث اللحظي، وهذه الإجابة من معرفة أثَر.',
          followUpQuestion: '',
          sourceNote: language === 'en' ? 'Answered directly (live web search busy)' : 'إجابة مباشرة (بحث الويب مشغول مؤقتًا)',
          detectedTopic: message.slice(0, 60),
          sources: [],
          whiteboardCommands: [],
        });
      }
    }

    const interaction = await runTutorInteraction({
      system_instruction: systemInstruction,
      input: inputPayload as never,
      store: false,
      generation_config: { thinking_level: deepMode ? 'medium' : 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            reply: { type: 'string', description: 'الشرح التعليمي الكامل للطالب بصيغة Markdown.' },
            followUpQuestion: { type: 'string', description: 'سؤال قصير للتحقق من فهم الطالب.' },
            sourceNote: { type: 'string', description: 'ملاحظة مرجعية حول المصدر أو رقم الصفحة.' },
            detectedTopic: { type: 'string', description: 'عنوان مختصر للموضوع المشروح.' },
            whiteboardCommands: {
              type: 'array',
              description: 'أوامر الرسم على السبورة المتزامنة مع الشرح.',
              items: {
                type: 'object',
                properties: {
                  type: { type: 'string', enum: ['title', 'text', 'bullet', 'equation', 'arrow', 'rect', 'circle', 'triangle', 'table', 'staff', 'pie', 'cell'] },
                  content: { type: 'string' },
                  color: { type: 'string' },
                },
                required: ['type', 'content'],
              },
            },
          },
          required: ['reply', 'whiteboardCommands'],
        },
      },
    });

    const parsed = extractJson(interaction.output_text, {
      reply: interaction.output_text || 'تم استلام سؤالك، حاول صياغته مرة أخرى.',
      followUpQuestion: '',
      sourceNote: '',
      detectedTopic: '',
      whiteboardCommands: [] as Array<{ type: string; content: string; color?: string }>,
    });

    if (!withWhiteboard) {
      parsed.whiteboardCommands = [];
    }

    res.json({ ...parsed, sources: [] });
  } catch (error) {
    const { status, message } = formatAiError(error);
    res.status(status).json({ error: message });
  }
});

// ---- Fast Live Voice -> Synchronized Whiteboard Extractor ----
app.post('/api/athar/live-board-sync', async (req, res) => {
  if (!isAiConfigured()) {
    return res.json({ commands: [] });
  }
  try {
    const { transcript = '', topic = '', language = 'ar', facultyName = 'عام' } = req.body || {};
    if (!transcript || String(transcript).trim().length < 10) {
      return res.json({ commands: [] });
    }
    const interaction = await runTutorInteraction({
      system_instruction: `${language === 'en' ? 'Convert this spoken tutoring explanation into 2 to 5 crisp visual whiteboard commands.' : 'حوّل هذا الشرح الصوتي للمدرس إلى 2 إلى 4 عناصر بصرية واضحة للرسم على السبورة.'}
أنواع الرسم:
- title: عنوان الدرس
- equation: قانون أو معادلة رياضية/فيزيائية (مثل F = m × a أو a² + b² = c²)
- bullet: نقطة مختصرة وواضحة
- triangle: مثلث فيثاغورس مع وصف مختصر
- pie: نسب مئوية بصيغة label:num, label:num (مثل TV:50, Online:35, Print:15)
- cell: رسم تخطيطي للخلية الحية وعضياتها
- table: جدول بصيغة col1|col2; row1a|row1b
- staff: مدرج موسيقي
- circle / rect / arrow: شكل مفاهيمي أو علاقة
التخصص: ${facultyName}. السياق: ${topic}. أخرج JSON فقط.`,
      input: String(transcript).slice(0, 1200),
      store: false,
      generation_config: { thinking_level: 'low' },
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            commands: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  type: { type: 'string', enum: ['title', 'text', 'bullet', 'equation', 'arrow', 'rect', 'circle', 'triangle', 'table', 'staff', 'pie', 'cell'] },
                  content: { type: 'string' },
                  color: { type: 'string' },
                },
                required: ['type', 'content'],
              },
            },
          },
          required: ['commands'],
        },
      },
    });
    const parsed = extractJson<{ commands: Array<{ type: string; content: string; color?: string }> }>(
      interaction.output_text,
      { commands: [] }
    );
    const cmds = (parsed.commands || [])
      .slice(0, 5)
      .map((c) => ({
        id: `sync_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        type: c.type || 'bullet',
        content: String(c.content || '').slice(0, 220),
        color: c.color || '#0ea5a4',
      }))
      .filter((c) => c.content.trim().length > 0);
    res.json({ commands: cmds });
  } catch {
    res.json({ commands: [] });
  }
});

// ---- Multimodal File Analysis (PDF, Images, Text, Slides notes) ----
app.post('/api/athar/analyze-file', async (req, res) => {
  if (!isAiConfigured()) {
    return res.status(503).json({ error: 'خدمة الذكاء الاصطناعي غير مهيأة حاليًا.' });
  }
  try {
    const {
      fileName = 'document',
      mimeType = 'text/plain',
      base64Data = '',
      textContent = '',
      task = 'summary',
      language = 'ar',
      facultyName = 'عام',
    } = req.body || {};

    const taskInstructions: Record<string, string> = {
      explain: 'اشرح محتوى الملف بالكامل بأسلوب مدرس واضح مع تقسيمه إلى أجزاء والإشارة إلى الصفحات/الأقسام.',
      summary: 'لخّص المحاضرة أو الملف في نقاط مرتبة وشاملة.',
      points: 'استخرج أهم النقاط والمفاهيم الأساسية.',
      glossary: 'حدد أهم المصطلحات العلمية مع تعريف واضح لكل مصطلح.',
      questions: 'أنشئ مجموعة أسئلة مراجعة متنوعة مع إجاباتها.',
      tables: 'استخرج الجداول والبيانات الرقمية أو القوانين المهمة.',
      pages: 'حدد الأجزاء أو الصفحات الأكثر أهمية للمذاكرة قبل الامتحان.',
    };

    const instruction = `${getFacultySystemDirective(facultyName, '', '', language)}\nالمهمة المطلوبة على الملف "${fileName}": ${taskInstructions[task] || taskInstructions.summary}\nأخرج النتيجة بصيغة JSON منظمة تحتوي على summary, keyPoints, glossary, importantSections, extractedText.`;

    const inputBlocks: Array<Record<string, string>> = [];
    if (base64Data && (mimeType.startsWith('image/') || mimeType === 'application/pdf')) {
      inputBlocks.push({
        type: mimeType === 'application/pdf' ? 'document' : 'image',
        mime_type: mimeType,
        data: base64Data,
      });
    }
    inputBlocks.push({
      type: 'text',
      text: textContent
        ? `محتوى الملف (${fileName}):\n${String(textContent).slice(0, 18000)}\n\nنفّذ المهمة المطلوبة.`
        : `حلّل الملف المرفق (${fileName}) ونفّذ المهمة المطلوبة بدقة مع ذكر أرقام الصفحات/الأقسام متى ظهرت.`,
    });

    const interaction = await runTutorInteraction({
      system_instruction: instruction,
      input: inputBlocks as never,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            summary: { type: 'string' },
            keyPoints: { type: 'array', items: { type: 'string' } },
            glossary: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  term: { type: 'string' },
                  definition: { type: 'string' },
                },
                required: ['term', 'definition'],
              },
            },
            importantSections: { type: 'array', items: { type: 'string' } },
            extractedText: { type: 'string' },
          },
          required: ['summary', 'keyPoints', 'glossary', 'importantSections'],
        },
      },
    });

    res.json(extractJson(interaction.output_text, {
      summary: interaction.output_text || '',
      keyPoints: [],
      glossary: [],
      importantSections: [],
      extractedText: textContent || '',
    }));
  } catch (error) {
    const { status, message } = formatAiError(error);
    res.status(status).json({ error: message });
  }
});

// ---- Unified Exam & Summary Hub (Summary / Exam-Night / Q&A Bank / Flashcards) ----
app.post('/api/athar/exam-hub', async (req, res) => {
  if (!isAiConfigured()) {
    return res.status(503).json({ error: 'خدمة الذكاء الاصطناعي غير مهيأة حاليًا.' });
  }
  try {
    const {
      mode = 'summary',
      topic = '',
      fileName = '',
      mimeType = 'text/plain',
      base64Data = '',
      sourceText = '',
      language = 'ar',
      facultyName = 'عام',
    } = req.body || {};

    const modePrompts: Record<string, string> = {
      summary:
        'اكتب تلخيصًا شاملًا ومرتبًا بصيغة Markdown مع تحديد واضح لـ "الحتت المهمة للامتحان" (أهم النقاط التي تتكرر كثيرًا)، والأفكار الرئيسية، والملاحظات الذكية، وقاموس المصطلحات.',
      'exam-night':
        'اكتب "تلخيص ليلة الامتحان" مركزًا جدًا وجاهزًا للمراجعة السريعة في 10 دقائق: (1) أهم التعريفات، (2) القوانين أو القواعد أو التواريخ في جدول، (3) الفروق والمقارنات المتوقعة، (4) أخطاء شائعة يجب تجنبها، (5) 5 أسئلة متوقعة مع إجاباتها السريعة.',
      'qa-bank':
        'أنشئ بنك أسئلة وإجابات نموذجية شامل (10 أسئلة متنوعة: اختيار من متعدد، علل/فسر، قارن، سؤال تطبيقي) مع الإجابة النموذجية والشرح المختصر لكل سؤال.',
      flashcards:
        'حوّل المحتوى إلى 8 بطاقات مراجعة وحفظ (سؤال واضح في الوجه الأمامي وإجابة دقيقة ومختصرة في الوجه الخلفي).',
    };

    const inputBlocks: Array<Record<string, string>> = [];
    if (base64Data && (String(mimeType).startsWith('image/') || mimeType === 'application/pdf')) {
      inputBlocks.push({
        type: mimeType === 'application/pdf' ? 'document' : 'image',
        mime_type: String(mimeType),
        data: String(base64Data),
      });
    }
    inputBlocks.push({
      type: 'text',
      text: `${modePrompts[mode] || modePrompts.summary}\nالموضوع/العنوان: ${topic || fileName || 'الدرس'}\n${
        sourceText ? `المصدر:\n${String(sourceText).slice(0, 18000)}` : ''
      }`,
    });

    const interaction = await runTutorInteraction({
      system_instruction: `${getFacultySystemDirective(facultyName, '', '', language)}\nأخرج النتيجة بصيغة JSON فقط بالحقول: title, markdown, highlights (أهم الحتت للامتحان), flashcards (مصفوفة اختيارية من front/back عند طلب flashcards).`,
      input: inputBlocks as never,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            markdown: { type: 'string' },
            highlights: { type: 'array', items: { type: 'string' } },
            flashcards: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  front: { type: 'string' },
                  back: { type: 'string' },
                },
                required: ['front', 'back'],
              },
            },
          },
          required: ['title', 'markdown', 'highlights'],
        },
      },
    });

    res.json(
      extractJson(interaction.output_text, {
        title: topic || fileName || (language === 'en' ? 'Study Summary' : 'ملخص الدرس'),
        markdown: interaction.output_text || '',
        highlights: [],
        flashcards: [],
      })
    );
  } catch (error) {
    const { status, message } = formatAiError(error);
    res.status(status).json({ error: message });
  }
});

// ---- Audio Transcription (gemini-3.5-transcribe) ----
app.post('/api/athar/transcribe', async (req, res) => {
  if (!isAiConfigured()) {
    return res.status(503).json({ error: 'خدمة التفريغ الصوتي غير مهيأة حاليًا.' });
  }
  try {
    const { base64Audio, mimeType = 'audio/webm', language = 'ar' } = req.body || {};
    if (!base64Audio) {
      return res.status(400).json({ error: 'ملف الصوت مطلوب.' });
    }
    const interaction = await audioAi.interactions.create({
      model: MODELS.transcribe,
      input: [
        { type: 'audio', data: base64Audio, mime_type: mimeType },
        {
          type: 'text',
          text: language === 'en' ? 'Transcribe this audio accurately.' : 'فرّغ هذا التسجيل الصوتي بدقة باللغة المنطوقة (العربية أو الإنجليزية).',
        },
      ],
      store: false,
    });
    res.json({ transcript: interaction.output_text || '' });
  } catch (error) {
    const { status, message } = formatAiError(error);
    res.status(status).json({ error: message });
  }
});

// ---- Text-to-Speech (gemini-3.8-flash-lite-tts) ----
app.post('/api/athar/tts', async (req, res) => {
  if (!isAiConfigured()) {
    return res.status(503).json({ error: 'خدمة النطق الصوتي غير مهيأة حاليًا.' });
  }
  try {
    const { text, voice = 'Kore', language = 'ar' } = req.body || {};
    if (!text || typeof text !== 'string') {
      return res.status(400).json({ error: 'النص مطلوب.' });
    }
    const cleanText = text.slice(0, 1500);
    const interaction = await audioAi.interactions.create({
      model: MODELS.tts,
      input: [
        {
          type: 'text',
          text: cleanText,
          annotations: [
            {
              type: 'speech_metadata',
              style: 'Warm, clear, encouraging academic tutor',
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: language === 'en' ? 'en-US' : 'ar-EG',
            voice,
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      return res.status(502).json({ error: 'لم يتم توليد الصوت، حاول مرة أخرى.' });
    }
    res.json({ audioBase64: audio.data, mimeType: audio.mime_type || 'audio/wav' });
  } catch (error) {
    const { status, message } = formatAiError(error);
    res.status(status).json({ error: message });
  }
});

// ---- Quiz Generator ----
app.post('/api/athar/quiz-generate', async (req, res) => {
  if (!isAiConfigured()) {
    return res.status(503).json({ error: 'خدمة إنشاء الاختبارات غير مهيأة حاليًا.' });
  }
  try {
    const {
      topic,
      courseTitle = '',
      sourceText = '',
      difficulty = 'medium',
      count = 5,
      types = ['mcq', 'tf', 'short'],
      language = 'ar',
      facultyName = 'عام',
    } = req.body || {};

    const safeCount = Math.max(1, Math.min(20, Number(count) || 5));
    const systemInstruction = `${getFacultySystemDirective(facultyName, '', '', language)}\nأنشئ اختبارًا تعليميًا دقيقًا بصيغة JSON فقط يحتوي على questions.`;

    const prompt = `المادة: ${courseTitle || topic}\nالموضوع: ${topic}\nمستوى الصعوبة: ${difficulty}\nعدد الأسئلة: ${safeCount}\nالأنواع المسموحة: ${types.join(', ')}\n${sourceText ? `المصدر المرجعي:\n${String(sourceText).slice(0, 10000)}` : ''}\nلكل سؤال: id, type (mcq|tf|fill|short|essay|math|practical|oral), question, options (4 خيارات لـ mcq، أو ["صح","خطأ"] لـ tf، أو فارغة للباقي), correctAnswer, explanation, points.`;

    const interaction = await runTutorInteraction({
      system_instruction: systemInstruction,
      input: prompt,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            questions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  id: { type: 'string' },
                  type: { type: 'string' },
                  question: { type: 'string' },
                  options: { type: 'array', items: { type: 'string' } },
                  correctAnswer: { type: 'string' },
                  explanation: { type: 'string' },
                  points: { type: 'number' },
                },
                required: ['id', 'type', 'question', 'correctAnswer', 'explanation', 'points'],
              },
            },
          },
          required: ['title', 'questions'],
        },
      },
    });

    res.json(extractJson(interaction.output_text, { title: topic, questions: [] }));
  } catch (error) {
    const { status, message } = formatAiError(error);
    res.status(status).json({ error: message });
  }
});

// ---- Essay / Short Answer AI Grading with Rubric ----
app.post('/api/athar/grade-essay', async (req, res) => {
  if (!isAiConfigured()) {
    return res.status(503).json({ error: 'خدمة التصحيح غير مهيأة حاليًا.' });
  }
  try {
    const { question, expectedAnswer, studentAnswer, maxPoints = 10, language = 'ar' } = req.body || {};
    const interaction = await runTutorInteraction({
      system_instruction: language === 'en'
        ? 'Grade the student answer fairly using a clear rubric. Return JSON only.'
        : 'قيّم إجابة الطالب بأمانة وموضوعية مع توضيح معايير التصحيح ونقاط القوة والتحسين. أعد JSON فقط.',
      input: `السؤال: ${question}\nالإجابة النموذجية/المعيار: ${expectedAnswer}\nإجابة الطالب: ${studentAnswer}\nالدرجة العظمى: ${maxPoints}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            score: { type: 'number' },
            feedback: { type: 'string' },
            strengths: { type: 'array', items: { type: 'string' } },
            improvements: { type: 'array', items: { type: 'string' } },
            rubric: { type: 'string' },
          },
          required: ['score', 'feedback', 'strengths', 'improvements', 'rubric'],
        },
      },
    });
    res.json(extractJson(interaction.output_text, { score: 0, feedback: '', strengths: [], improvements: [], rubric: '' }));
  } catch (error) {
    const { status, message } = formatAiError(error);
    res.status(status).json({ error: message });
  }
});

// ---- AI Study Plan Generator ----
app.post('/api/athar/study-plan', async (req, res) => {
  if (!isAiConfigured()) {
    return res.status(503).json({ error: 'خدمة تخطيط المذاكرة غير مهيأة حاليًا.' });
  }
  try {
    const { courses = [], examDates = '', hoursPerDay = 3, weakTopics = [], language = 'ar' } = req.body || {};
    const interaction = await runTutorInteraction({
      system_instruction: language === 'en'
        ? 'You are an expert academic study planner. Output structured tasks JSON.'
        : 'أنت خبير تنظيم خطط مذاكرة جامعية. أنشئ مهام عملية مرتبة بصيغة JSON.',
      input: `المواد: ${JSON.stringify(courses)}\nمواعيد الامتحانات: ${examDates || 'غير محددة'}\nالساعات المتاحة يوميًا: ${hoursPerDay}\nنقاط تحتاج مراجعة: ${(weakTopics || []).join('، ')}\nاقترح 6 إلى 10 مهام عملية للأيام القادمة.`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            advice: { type: 'string' },
            tasks: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  title: { type: 'string' },
                  courseTitle: { type: 'string' },
                  kind: { type: 'string', enum: ['study', 'lecture', 'review', 'exam', 'assignment'] },
                  priority: { type: 'string', enum: ['low', 'medium', 'high'] },
                  dayOffset: { type: 'number' },
                  timeLabel: { type: 'string' },
                  durationMin: { type: 'number' },
                },
                required: ['title', 'kind', 'priority', 'dayOffset', 'timeLabel', 'durationMin'],
              },
            },
          },
          required: ['advice', 'tasks'],
        },
      },
    });
    res.json(extractJson(interaction.output_text, { advice: '', tasks: [] }));
  } catch (error) {
    const { status, message } = formatAiError(error);
    res.status(status).json({ error: message });
  }
});

// ---- Smart Builder (صانعك الذكي ⚡) ----
app.post('/api/athar/smart-builder', async (req, res) => {
  if (!isAiConfigured()) {
    return res.status(503).json({ error: 'خدمة صانعك الذكي غير مهيأة حاليًا.' });
  }
  try {
    const { prompt, kind = 'review', sourceText = '', base64Data = '', mimeType = '', facultyName = 'عام', language = 'ar' } = req.body || {};
    if (!prompt || typeof prompt !== 'string') {
      return res.status(400).json({ error: 'وصف الأداة المطلوبة مطلوب.' });
    }
    const inputBlocks: Array<Record<string, string>> = [];
    if (base64Data && (String(mimeType).startsWith('image/') || mimeType === 'application/pdf')) {
      inputBlocks.push({
        type: mimeType === 'application/pdf' ? 'document' : 'image',
        mime_type: String(mimeType),
        data: String(base64Data),
      });
    }
    inputBlocks.push({
      type: 'text',
      text: `${prompt.slice(0, 3000)}${sourceText ? `\n\nالمصدر المرفق:\n${String(sourceText).slice(0, 14000)}` : ''}`,
    });
    const interaction = await runTutorInteraction({
      system_instruction: `${getFacultySystemDirective(facultyName, '', '', language)}\nأنت محرك "صانعك الذكي" في منصة إدراك. أنشئ محتوى تعليميًا احترافيًا ومنظمًا وجاهزًا للمعاينة والتعديل والحفظ بصيغة JSON. النوع المطلوب: ${kind}.`,
      input: inputBlocks as never,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            title: { type: 'string' },
            kind: { type: 'string' },
            summary: { type: 'string' },
            sections: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  heading: { type: 'string' },
                  body: { type: 'string' },
                },
                required: ['heading', 'body'],
              },
            },
          },
          required: ['title', 'kind', 'summary', 'sections'],
        },
      },
    });
    res.json(extractJson(interaction.output_text, { title: 'محتوى جديد', kind, summary: '', sections: [] }));
  } catch (error) {
    const { status, message } = formatAiError(error);
    res.status(status).json({ error: message });
  }
});

// ---- Smart Tools Hub (Summarizer, Translator, Flashcards, Mind Map, OCR, Glossary, Slides, Research) ----
app.post('/api/athar/tools', async (req, res) => {
  if (!isAiConfigured()) {
    return res.status(503).json({ error: 'الأداة الذكية غير مهيأة حاليًا.' });
  }
  try {
    const { tool, input = '', targetLang = 'en', base64Image = '', mimeType = 'image/png', language = 'ar', facultyName = 'عام' } = req.body || {};

    const prompts: Record<string, string> = {
      summarize: 'لخّص النص التالي في نقاط مركزة وواضحة.',
      translate: `ترجم النص التالي ترجمة أكاديمية دقيقة إلى اللغة: ${targetLang === 'ar' ? 'العربية' : targetLang === 'en' ? 'الإنجليزية' : targetLang}.`,
      flashcards: 'حوّل المحتوى التالي إلى 6 بطاقات تعليمية (سؤال / جواب) بصيغة JSON داخل الحقل result منسقًا بوضوح.',
      mindmap: 'حوّل الدرس التالي إلى خريطة ذهنية هرمية (فكرة رئيسية -> محاور فرعية -> نقاط تفصيلية).',
      ocr: 'استخرج النص الكامل من هذه الصورة بدقة عالية وحافظ على التنسيق والجداول إن وجدت.',
      questions: 'أنشئ 8 أسئلة مراجعة متنوعة مع إجاباتها النموذجية من النص التالي.',
      slides: 'أنشئ مخطط عرض تقديمي من 6 شرائح (عنوان الشريحة + نقاط مختصرة + ملاحظة المتحدث).',
      research: 'ساعد في إعداد هيكل بحث علمي متكامل (المقدمة، إشكالية البحث، الأهداف، المحاور، المنهجية، مراجع مقترحة).',
      glossary: 'استخرج قاموسًا للمصطلحات المهمة مع تعريف مبسط ومقابلها بالإنجليزية.',
      tables: 'استخرج جميع الجداول أو نظّم المعلومات التالية في جداول Markdown واضحة.',
      references: 'نظّم المراجع التالية وفق أسلوب APA واقترح طريقة توثيقها داخل المتن.',
      languageCoach: 'صحح النص التالي لغويًا، واشرح الأخطاء، واقترح صياغة أكثر سلاسة واحترافية.',
    };

    const inputContent: Array<Record<string, string>> = [];
    if (base64Image && mimeType.startsWith('image/')) {
      inputContent.push({ type: 'image', mime_type: mimeType, data: base64Image });
    }
    inputContent.push({
      type: 'text',
      text: `${prompts[tool] || prompts.summarize}\n\n${String(input).slice(0, 12000)}`,
    });

    const interaction = await runTutorInteraction({
      system_instruction: getFacultySystemDirective(facultyName, '', '', language),
      input: inputContent as never,
      store: false,
      generation_config: { thinking_level: 'low' },
    });

    res.json({ result: interaction.output_text || '' });
  } catch (error) {
    const { status, message } = formatAiError(error);
    res.status(status).json({ error: message });
  }
});

// ---- ATHAR Periodic Learning Report ----
app.post('/api/athar/report', async (req, res) => {
  if (!isAiConfigured()) {
    return res.status(503).json({ error: 'خدمة التقارير غير مهيأة حاليًا.' });
  }
  try {
    const { stats, courses = [], weakTopics = [], language = 'ar', facultyName = 'عام' } = req.body || {};
    const interaction = await runTutorInteraction({
      system_instruction: `${getFacultySystemDirective(facultyName, '', '', language)}\nأعد تقرير أثَر التعليمي الدوري بصيغة JSON فقط.`,
      input: `إحصائيات الطالب: ${JSON.stringify(stats)}\nالمواد: ${JSON.stringify(courses)}\nنقاط للمراجعة: ${JSON.stringify(weakTopics)}`,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            headline: { type: 'string' },
            learnedSummary: { type: 'string' },
            mastered: { type: 'array', items: { type: 'string' } },
            needsReview: { type: 'array', items: { type: 'string' } },
            improvedSkills: { type: 'array', items: { type: 'string' } },
            nextStep: { type: 'string' },
          },
          required: ['headline', 'learnedSummary', 'mastered', 'needsReview', 'improvedSkills', 'nextStep'],
        },
      },
    });
    res.json(extractJson(interaction.output_text, {
      headline: '',
      learnedSummary: '',
      mastered: [],
      needsReview: [],
      improvedSkills: [],
      nextStep: '',
    }));
  } catch (error) {
    const { status, message } = formatAiError(error);
    res.status(status).json({ error: message });
  }
});

// ---- Music Education Analyzer (Sheet Image / Audio) ----
app.post('/api/athar/music-analyze', async (req, res) => {
  if (!isAiConfigured()) {
    return res.status(503).json({ error: 'خدمة التحليل الموسيقي غير مهيأة حاليًا.' });
  }
  try {
    const { base64Data = '', mimeType = 'image/png', question = 'حلل هذا المثال الموسيقي', language = 'ar' } = req.body || {};
    const blocks: Array<Record<string, string>> = [];
    if (base64Data) {
      blocks.push({
        type: mimeType.startsWith('audio/') ? 'audio' : 'image',
        mime_type: mimeType,
        data: base64Data,
      });
    }
    blocks.push({
      type: 'text',
      text: `${question}\nاذكر: المدرج/المفتاح إن ظهر، السلم أو المقام العربي المحتمل، الأجناس الموسيقية، الإيقاع/الميزان، النغمات الأساسية، القفلات أو التآلفات الهارمونية، وتمرين صولفيج عملي مقترح.`,
    });

    const interaction = await runTutorInteraction({
      system_instruction: getFacultySystemDirective('كلية التربية الموسيقية', 'النظريات والمقامات والصولفيج', '', language),
      input: blocks as never,
      store: false,
    });
    res.json({ analysis: interaction.output_text || '' });
  } catch (error) {
    const { status, message } = formatAiError(error);
    res.status(status).json({ error: message });
  }
});

// ---- Computer Science Code Tutor (Safe static analysis, no arbitrary exec) ----
app.post('/api/athar/code-assist', async (req, res) => {
  if (!isAiConfigured()) {
    return res.status(503).json({ error: 'خدمة مساعد البرمجة غير مهيأة حاليًا.' });
  }
  try {
    const { code = '', lang = 'javascript', task = 'explain', language = 'ar' } = req.body || {};
    const interaction = await runTutorInteraction({
      system_instruction: getFacultySystemDirective('كلية الحاسبات والمعلومات', 'البرمجة والخوارزميات', '', language),
      input: `المهمة: ${task} (explain|debug|optimize|complexity|tests)\nاللغة: ${lang}\nالكود:\n\`\`\`${lang}\n${String(code).slice(0, 10000)}\n\`\`\``,
      store: false,
    });
    res.json({ result: interaction.output_text || '' });
  } catch (error) {
    const { status, message } = formatAiError(error);
    res.status(status).json({ error: message });
  }
});

// ---- Live Voice WebSocket Bridge (Gemini 4 Live bidirectional PCM + interruption + whiteboard tool) ----
const wss = new WebSocketServer({ server, path: '/live' });

const drawWhiteboardTool: FunctionDeclaration = {
  name: 'draw_on_whiteboard',
  description: 'Draws or writes synchronized educational content onto the student interactive whiteboard while explaining.',
  behavior: Behavior.NON_BLOCKING,
  parameters: {
    type: Type.OBJECT,
    properties: {
      type: {
        type: Type.STRING,
        description: 'Element type: title, text, bullet, equation, triangle, rect, circle, arrow, table, staff, pie, cell. For pie use "Label:Value,Label2:Value2". For table use rows separated by ; and columns by |.',
      },
      content: { type: Type.STRING, description: 'Text, equation, table rows, pie data, or diagram label to display' },
      color: { type: Type.STRING, description: 'Hex color such as #0d9488, #0284c7, #d97706, #7c3aed, #e11d48' },
    },
    required: ['type', 'content'],
  },
};

wss.on('connection', (clientWs, req) => {
  if (!isAiConfigured()) {
    clientWs.send(JSON.stringify({ type: 'error', message: 'مفتاح الذكاء الاصطناعي غير متوفر لتشغيل المحادثة الصوتية المباشرة.' }));
    clientWs.close();
    return;
  }

  const reqUrl = new URL(req.url || '/live', 'http://localhost');
  const voiceName = reqUrl.searchParams.get('voice') || 'Kore';
  const language = reqUrl.searchParams.get('lang') || 'ar';
  const facultyName = reqUrl.searchParams.get('faculty') || 'عام';
  const department = reqUrl.searchParams.get('dept') || '';
  const mode = reqUrl.searchParams.get('mode') || 'tutor';

  let sessionRef: Awaited<ReturnType<typeof liveAi.live.connect>> | null = null;
  let closed = false;

  const sessionPromise = liveAi.live.connect({
    model: MODELS.voiceLive,
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName },
        },
      },
      thinkingConfig: {
        thinkingLevel: ThinkingLevel.MINIMAL,
      },
      inputAudioTranscription: {},
      outputAudioTranscription: {},
      tools: [{ functionDeclarations: [drawWhiteboardTool] }],
      systemInstruction: `${getFacultySystemDirective(facultyName, department, '', language)}
أنت في جلسة صوتية تفاعلية مباشرة (Live Voice) في وضع: ${mode}.
تصرّف كمدرس مصري تفاعلي بارع يقف أمام سبورة ذكية:
1. اشرح كل فكرة في فقرات صوتية قصيرة وواضحة (2-3 جمل في كل مرة)، ثم اطرح سؤال فهم سريع أو شجع الطالب على التفاعل.
2. مهم جدًا — السبورة البيضاء كاملة الشاشة للقراءة فقط للطالب (أنت وحدك من يكتب ويرسم عليها). أثناء كلامك مباشرةً، استدعِ أداة draw_on_whiteboard بالتسلسل خطوة بخطوة: ابدأ بـ title لعنوان الدرس، ثم equation أو diagram (triangle / cell / pie / staff / table)، ثم bullet للنقاط الأساسية. لا تشرح درسًا أو كتابًا أبدًا بدون أن ترسم أو تكتب عليه بالتزامن!
3. للرسم الدائري pie استخدم "الاسم:نسبة,الاسم2:نسبة". للجدول table افصل الصفوف بـ ; والأعمدة بـ |.`,
    },
    callbacks: {
      onopen: () => {
        if (!closed && clientWs.readyState === 1) {
          clientWs.send(JSON.stringify({ type: 'ready' }));
        }
      },
      onmessage: (message: LiveServerMessage) => {
        if (closed || clientWs.readyState !== 1) return;
        const content = message.serverContent;
        if (content?.inputTranscription?.text) {
          clientWs.send(JSON.stringify({ type: 'inputTranscript', text: content.inputTranscription.text }));
        }
        if (content?.outputTranscription?.text) {
          clientWs.send(JSON.stringify({ type: 'outputTranscript', text: content.outputTranscription.text }));
        }
        for (const part of content?.modelTurn?.parts ?? []) {
          if (part.inlineData?.data) {
            clientWs.send(JSON.stringify({ type: 'audio', data: part.inlineData.data }));
          }
        }
        if (content?.interrupted) {
          clientWs.send(JSON.stringify({ type: 'interrupted' }));
        }
        if (content?.turnComplete) {
          clientWs.send(JSON.stringify({ type: 'turnComplete' }));
        }
        for (const call of message.toolCall?.functionCalls ?? []) {
          if (call.name === 'draw_on_whiteboard') {
            const rawArgs = (call.args || {}) as Record<string, unknown>;
            const allowedTypes = ['title', 'text', 'bullet', 'equation', 'arrow', 'rect', 'circle', 'triangle', 'table', 'staff', 'pie', 'cell'];
            const reqType = String(rawArgs.type || 'bullet').toLowerCase();
            const safeType = allowedTypes.includes(reqType) ? reqType : 'bullet';
            const cmd = {
              id: `wb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
              type: safeType,
              content: String(rawArgs.content || '').slice(0, 260),
              color: typeof rawArgs.color === 'string' && rawArgs.color.startsWith('#') ? rawArgs.color : '#14f1c6',
            };
            if (cmd.content) {
              clientWs.send(JSON.stringify({ type: 'whiteboard', command: cmd }));
            }
            const callId = call.id;
            const callName = call.name;
            sessionPromise.then((s) => {
              if (!closed) {
                s.sendToolResponse({
                  functionResponses: [
                    {
                      id: callId,
                      name: callName,
                      response: { result: 'Drawn on student whiteboard successfully.' },
                    },
                  ],
                });
              }
            }).catch(() => {});
          }
        }
      },
      onerror: (err: unknown) => {
        if (!closed && clientWs.readyState === 1) {
          clientWs.send(JSON.stringify({ type: 'error', message: err instanceof Error ? err.message : 'Live session error' }));
        }
      },
      onclose: () => {
        if (!closed && clientWs.readyState === 1) {
          clientWs.send(JSON.stringify({ type: 'closed' }));
          clientWs.close();
        }
      },
    },
  });

  sessionPromise
    .then((s) => {
      sessionRef = s;
      if (closed) s.close();
    })
    .catch((err) => {
      if (!closed && clientWs.readyState === 1) {
        clientWs.send(JSON.stringify({ type: 'error', message: err instanceof Error ? err.message : 'Failed to connect live voice.' }));
        clientWs.close();
      }
    });

  clientWs.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'audio' && msg.data) {
        sessionPromise.then((s) => {
          if (!closed) {
            s.sendRealtimeInput({
              audio: { data: msg.data, mimeType: 'audio/pcm;rate=16000' },
            });
          }
        });
      } else if (msg.type === 'text' && msg.text) {
        sessionPromise.then((s) => {
          if (!closed) {
            s.sendRealtimeInput({ text: String(msg.text) });
          }
        });
      } else if (msg.type === 'context' && msg.instruction) {
        sessionPromise.then((s) => {
          if (!closed) {
            s.sendContextUpdate({ systemInstruction: String(msg.instruction) });
          }
        });
      }
    } catch {
      // Ignore malformed frames
    }
  });

  clientWs.on('close', () => {
    closed = true;
    sessionRef?.close();
  });
});

// ---- Serve Vite in Dev / Static dist in Prod ----
async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT) || 3000;
  server.listen(PORT, '0.0.0.0', () => {
    console.log(`EDRAK server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start EDRAK server:', err);
  process.exit(1);
});
