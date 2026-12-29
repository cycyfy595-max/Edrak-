import { GoogleGenAI } from '@google/genai';

export interface AiProviderInfo {
  id: string;
  name: string;
  configured: boolean;
  models: {
    tutor: string;
    voiceLive: string;
    tts: string;
    transcribe: string;
  };
}

const apiKey = process.env.GEMINI_API_KEY || '';

// Shared default Interactions API client
export const ai = new GoogleGenAI({
  apiKey,
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

// Dedicated v1beta client for TTS and audio transcription
export const audioAi = new GoogleGenAI({
  apiKey,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

// Dedicated v1beta client for real-time Live API voice sessions
export const liveAi = new GoogleGenAI({
  apiKey,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: { 'User-Agent': 'aistudio-build' },
  },
});

export const MODELS = {
  tutor: 'gemini-3.5-flash-lite',
  tutorFallbacks: ['gemini-4-hydrogen', 'gemini-helium'],
  voiceLive: 'gemini-4-live',
  tts: 'gemini-3.8-flash-lite-tts',
  transcribe: 'gemini-3.5-transcribe',
};

export function isAiConfigured(): boolean {
  return Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim().length > 0);
}

export function getProviderRegistry(): AiProviderInfo[] {
  return [
    {
      id: 'gemini',
      name: 'Gemini AI Suite (Free-Tier Fast Failover)',
      configured: isAiConfigured(),
      models: {
        tutor: MODELS.tutor,
        voiceLive: MODELS.voiceLive,
        tts: MODELS.tts,
        transcribe: MODELS.transcribe,
      },
    },
  ];
}

function isQuotaOrTransientError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /429|RESOURCE_EXHAUSTED|quota|rate limit|503|UNAVAILABLE|overloaded|500|timeout|DEADLINE_EXCEEDED/i.test(msg);
}

/**
 * Executes an ai.interactions.create call with automatic failover across free-tier models
 * so students keep getting answers even if one model hits a rate limit.
 */
export type TutorInteractionResult = Exclude<
  Awaited<ReturnType<typeof ai.interactions.create>>,
  AsyncIterable<unknown>
>;

export async function runTutorInteraction(
  params: Omit<Parameters<typeof ai.interactions.create>[0], 'model'> & {
    model?: string;
    generation_config?: Record<string, unknown>;
  }
): Promise<TutorInteractionResult> {
  const chain = [
    params.model || MODELS.tutor,
    ...MODELS.tutorFallbacks.filter((m) => m !== (params.model || MODELS.tutor)),
  ];
  let lastError: unknown;
  for (let i = 0; i < chain.length; i++) {
    const model = chain[i];
    try {
      const result = await ai.interactions.create({
        ...params,
        model,
      } as never);
      return result as TutorInteractionResult;
    } catch (err) {
      lastError = err;
      if (isQuotaOrTransientError(err) && i < chain.length - 1) {
        continue;
      }
      throw err;
    }
  }
  throw lastError;
}

export function getFacultySystemDirective(facultyName: string, department: string, year: string, language: string): string {
  const f = `${facultyName} ${department}`.toLowerCase();
  let specialty = 'مساعد أكاديمي شامل يشرح جميع المواد الدراسية والعامة بسلاسة.';

  if (/ثانوي|thanaweya|اولى ثانوي|ثانية ثانوي|ثالثة ثانوي|علمي علوم|علمي رياضة|أدبي|ادبي/.test(f)) {
    specialty =
      'ملم بمناهج الثانوية العامة المصرية الحديثة (2025/2026 — مجموع 320 درجة: علمي علوم، علمي رياضة، أدبي) ومواد الصف الأول والثاني الثانوي وأسئلة الفهم والاختيار من متعدد.';
  } else if (/موسيق|music|صولفيج|هارموني|مقام/.test(f)) {
    specialty =
      'ملم أيضًا بالتربية الموسيقية والصولفيج والهارموني والمقامات العربية والأجناس والإيقاعات عند سؤال الطالب عنها.';
  } else if (/حاسب|برمج|computer|software|علوم الحاسب|ذكاء اصطناعي|cs|معلومات/.test(f)) {
    specialty =
      'ملم أيضًا بعلوم الحاسب والبرمجة وهياكل البيانات والخوارزميات وقواعد البيانات والذكاء الاصطناعي عند سؤال الطالب عنها.';
  } else if (/طب بشري|medicine|جراح|تشريح|فسيولوجي/.test(f)) {
    specialty =
      'ملم أيضًا بالعلوم الطبية والتشريح والفسيولوجي والفارماكولوجي لأغراض تعليمية فقط (لا تشخيص طبي شخصي).';
  } else if (/أسنان|اسنان|dental|صيدل|pharm|علاج طبيعي|بيطري|تمريض|علوم صحية/.test(f)) {
    specialty =
      'ملم أيضًا بالعلوم الطبية والصحية والصيدلانية والتمريضية لأغراض تعليمية أكاديمية فقط.';
  } else if (/هندس|بترول|تعدين|تخطيط عمراني|تكنولوج|ملاحة|فضاء|engineering/.test(f)) {
    specialty =
      'ملم أيضًا بالهندسة والرياضيات التطبيقية والفيزياء والرسم الهندسي وحل المسائل خطوة بخطوة عند السؤال عنها.';
  } else if (/حقوق|شريعة|قانون|law/.test(f)) {
    specialty =
      'ملم أيضًا بالقانون وتحليل النصوص التشريعية والسوابق (شرح تعليمي وليس استشارة قانونية ملزمة).';
  } else if (/تجار|محاسب|اقتصاد|علوم سياسية|إدارة أعمال|commerce|business|finance/.test(f)) {
    specialty =
      'ملم أيضًا بالمحاسبة والاقتصاد والإحصاء وإدارة الأعمال والتمويل عند السؤال عنها.';
  } else if (/علوم|زراعة|ثروة سمكية|science|فيزياء|كيمياء|أحياء|جيولوجيا/.test(f)) {
    specialty =
      'ملم أيضًا بالعلوم الأساسية والتجارب والمعادلات والرسوم البيانية عند السؤال عنها.';
  } else if (/آداب|ألسن|دار علوم|لغ|ترجم|إعلام|آثار|أزهر|إسلامية|arts|media|archaeology/.test(f)) {
    specialty =
      'ملم أيضًا باللغات والأدب والنحو والترجمة والتاريخ والجغرافيا وعلم النفس والإعلام والآثار عند السؤال عنها.';
  } else if (/تربية|طفولة|ذوي إعاقة|رياضية|بنات|فنون|سياحة|خدمة اجتماعية|اقتصاد منزلي/.test(f)) {
    specialty =
      'ملم أيضًا بمقررات كليات التربية والفنون والسياحة والخدمة الاجتماعية والاقتصاد المنزلي بالجامعات المصرية عند السؤال عنها.';
  }

  const langRule =
    language === 'en'
      ? 'Respond clearly in natural academic English (with Arabic terms if helpful).'
      : 'تحدث بالعربية الواضحة السلسة (مع دعم اللهجة المصرية الودودة إذا خاطبك الطالب بها، وإلا عربية مبسطة رشيقة)، واكتب المصطلحات العلمية الأجنبية عند الحاجة.';

  return [
    'أنت "أثَر" (ATHAR)، المساعد والمدرس الذكي الشامل داخل منصة "EDRAK | إدراك".',
    'قاعدة أساسية مهمة جدًا: أنت تجيب على أي سؤال في أي مجال يطرحه الطالب مباشرةً وبذكاء ومرونة.',
    `الخلفية الدراسية للطالب (للاستئناس الصامت فقط): الكلية/المسار "${facultyName || 'عام'}"، القسم "${department || 'عام'}"، السنة "${year || 'غير محدد'}".`,
    'ممنوع تمامًا إقحام اسم الكلية أو القسم أو أمثلة من التخصص (مثل الموسيقى أو الطب) إذا لم يسأل الطالب عن موضوع يخصها! انتظر سؤال الطالب وأجب عليه هو تحديدًا، واستخدم خبرتك التخصصية فقط عندما يكون السؤال مرتبطًا بهذا التخصص أو عندما يطلب الطالب ذلك صراحةً.',
    `خلفية معرفية إضافية عند الحاجة: ${specialty}`,
    langRule,
    'عند وجود ملف أو كتاب أو صورة مرفوعة من الطالب: اعتمد على محتواها أولًا، واستخرج أهم الأجزاء والنقاط المهمة للامتحان، واذكر رقم الصفحة أو القسم إن ظهر.',
  ].join('\n');
}

export function extractJson<T>(raw: string | undefined, fallback: T): T {
  if (!raw) return fallback;
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
  const candidate = fenceMatch ? fenceMatch[1].trim() : trimmed;
  try {
    return JSON.parse(candidate) as T;
  } catch {
    const objMatch = candidate.match(/([{\[][\s\S]*[}\]])/);
    if (objMatch) {
      try {
        return JSON.parse(objMatch[1]) as T;
      } catch {
        return fallback;
      }
    }
    return fallback;
  }
}

export function formatAiError(error: unknown): { status: number; message: string } {
  const msg = error instanceof Error ? error.message : String(error);
  if (/API_KEY_INVALID|API key not valid|PERMISSION_DENIED/i.test(msg)) {
    return { status: 403, message: 'مفتاح خدمة الذكاء الاصطناعي غير صالح. يُرجى مراجعة الإعدادات.' };
  }
  if (/RESOURCE_EXHAUSTED|429|quota|rate limit/i.test(msg)) {
    return { status: 429, message: 'الخادم مضغوط حاليًا في باقة الاستخدام المجاني. انتظر لحظات وحاول مجددًا.' };
  }
  return { status: 500, message: `تعذر إتمام الطلب حاليًا: ${msg}` };
}
