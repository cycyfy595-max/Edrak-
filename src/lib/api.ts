async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string })?.error || `HTTP ${res.status}`);
  }
  return data as T;
}

export const api = {
  aiStatus: async () => {
    const res = await fetch('/api/ai/status');
    return res.json() as Promise<{ configured: boolean; providers: Array<{ id: string; name: string; configured: boolean; models: Record<string, string> }> }>;
  },
  atharChat: (payload: Record<string, unknown>) =>
    postJson<{
      reply: string;
      followUpQuestion?: string;
      sourceNote?: string;
      detectedTopic?: string;
      sources?: Array<{ url: string; title?: string }>;
      whiteboardCommands: Array<{
        type: 'title' | 'text' | 'bullet' | 'equation' | 'arrow' | 'rect' | 'circle' | 'triangle' | 'table' | 'staff' | 'pie' | 'cell';
        content: string;
        color?: string;
        x?: number;
        y?: number;
        w?: number;
        h?: number;
      }>;
    }>('/api/athar/chat', payload),
  liveBoardSync: (payload: { transcript: string; topic?: string; language?: string; facultyName?: string }) =>
    postJson<{
      commands: Array<{
        id?: string;
        type: 'title' | 'text' | 'bullet' | 'equation' | 'arrow' | 'rect' | 'circle' | 'triangle' | 'table' | 'staff' | 'pie' | 'cell';
        content: string;
        color?: string;
      }>;
    }>('/api/athar/live-board-sync', payload),
  analyzeFile: (payload: Record<string, unknown>) =>
    postJson<{
      summary: string;
      keyPoints: string[];
      glossary: Array<{ term: string; definition: string }>;
      importantSections: string[];
      extractedText?: string;
    }>('/api/athar/analyze-file', payload),
  examHub: (payload: Record<string, unknown>) =>
    postJson<{
      title: string;
      markdown: string;
      highlights: string[];
      flashcards?: Array<{ front: string; back: string }>;
    }>('/api/athar/exam-hub', payload),
  transcribe: (payload: Record<string, unknown>) =>
    postJson<{ transcript: string }>('/api/athar/transcribe', payload),
  tts: (payload: { text: string; voice?: string; language?: string }) =>
    postJson<{ audioBase64: string; mimeType: string }>('/api/athar/tts', payload),
  quizGenerate: (payload: Record<string, unknown>) =>
    postJson<{
      title: string;
      questions: Array<{
        id: string;
        type: string;
        question: string;
        options?: string[];
        correctAnswer: string;
        explanation: string;
        points: number;
      }>;
    }>('/api/athar/quiz-generate', payload),
  gradeEssay: (payload: Record<string, unknown>) =>
    postJson<{
      score: number;
      feedback: string;
      strengths: string[];
      improvements: string[];
      rubric: string;
    }>('/api/athar/grade-essay', payload),
  studyPlan: (payload: Record<string, unknown>) =>
    postJson<{
      advice: string;
      tasks: Array<{
        title: string;
        courseTitle?: string;
        kind: 'study' | 'lecture' | 'review' | 'exam' | 'assignment';
        priority: 'low' | 'medium' | 'high';
        dayOffset: number;
        timeLabel: string;
        durationMin: number;
      }>;
    }>('/api/athar/study-plan', payload),
  smartBuilder: (payload: Record<string, unknown>) =>
    postJson<{
      title: string;
      kind: string;
      summary: string;
      sections: Array<{ heading: string; body: string }>;
    }>('/api/athar/smart-builder', payload),
  tools: (payload: Record<string, unknown>) =>
    postJson<{ result: string }>('/api/athar/tools', payload),
  report: (payload: Record<string, unknown>) =>
    postJson<{
      headline: string;
      learnedSummary: string;
      mastered: string[];
      needsReview: string[];
      improvedSkills: string[];
      nextStep: string;
    }>('/api/athar/report', payload),
  musicAnalyze: (payload: Record<string, unknown>) =>
    postJson<{ analysis: string }>('/api/athar/music-analyze', payload),
  codeAssist: (payload: Record<string, unknown>) =>
    postJson<{ result: string }>('/api/athar/code-assist', payload),
};

export async function fileToBase64(file: File): Promise<string> {
  // Automatically compress large image files (> 450KB) for fast, reliable mobile uploads
  if (file.type.startsWith('image/') && file.size > 450 * 1024 && !file.type.includes('gif')) {
    try {
      const compressed = await new Promise<string>((resolve, reject) => {
        const img = new Image();
        const url = URL.createObjectURL(file);
        img.onload = () => {
          URL.revokeObjectURL(url);
          const maxDim = 1600;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const ratio = Math.min(maxDim / width, maxDim / height);
            width = Math.round(width * ratio);
            height = Math.round(height * ratio);
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) return reject(new Error('no canvas'));
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
          resolve(dataUrl.split(',')[1] || '');
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          reject(new Error('img load failed'));
        };
        img.src = url;
      });
      if (compressed) return compressed;
    } catch {
      // Fallback to raw base64 below
    }
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const base64 = result.includes(',') ? result.split(',')[1] : result;
      resolve(base64);
    };
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}
