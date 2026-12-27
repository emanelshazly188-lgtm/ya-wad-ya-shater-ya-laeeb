/**
 * Local Ollama AI Adapter (Free, Local, Private)
 */

export async function testOllamaConnection({ baseUrl = 'http://127.0.0.1:11434', model = 'qwen2.5:7b' }) {
  const cleanUrl = baseUrl.replace(/\/+$/, '');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`${cleanUrl}/api/tags`, { signal: controller.signal });
    if (!res.ok) {
      return {
        ok: false,
        message_ar: `خادم Ollama استجاب برمز خطأ (${res.status}). تأكد من تشغيله بشكل صحيح.`,
      };
    }
    const data = await res.json();
    const models = (data.models || []).map((m) => m.name);
    const hasModel = models.some((m) => m === model || m.startsWith(`${model}:`));
    return {
      ok: true,
      models,
      message_ar: hasModel
        ? `تم الاتصال بنجاح بخادم Ollama المحلي، والنموذج (${model}) جاهز للاستخدام.`
        : `تم الاتصال بـ Ollama بنجاح (النماذج المتاحة: ${models.join(', ') || 'لا يوجد'}). قد تحتاج لتحميل النموذج ${model} عبر: ollama pull ${model}`,
    };
  } catch (err) {
    return {
      ok: false,
      message_ar: `تعذر الاتصال بخادم Ollama المحلي على (${cleanUrl}). تأكد من تشغيل الأمر ollama serve على جهازك.`,
      detail: err.message,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function generateLessonWithOllama({ baseUrl = 'http://127.0.0.1:11434', model = 'qwen2.5:7b', prompt }) {
  const cleanUrl = baseUrl.replace(/\/+$/, '');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);
  try {
    const res = await fetch(`${cleanUrl}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        prompt,
        format: 'json',
        stream: false,
      }),
    });
    if (!res.ok) {
      throw new Error(`Ollama HTTP ${res.status}`);
    }
    const data = await res.json();
    return JSON.parse(data.response);
  } finally {
    clearTimeout(timeout);
  }
}
