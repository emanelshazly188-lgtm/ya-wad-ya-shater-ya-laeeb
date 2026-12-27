/**
 * OpenAI-Compatible REST API Adapter (Optional — Admin-configured only)
 */

export async function testOpenAIConnection({
  apiKey,
  baseUrl = 'https://api.openai.com/v1',
  model = 'gpt-4o-mini',
}) {
  if (!apiKey || apiKey.trim().length < 10) {
    return {
      ok: false,
      message_ar: 'يرجى إدخال مفتاح OpenAI API صالح قبل اختبار الاتصال.',
    };
  }
  const cleanUrl = baseUrl.replace(/\/+$/, '');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const res = await fetch(`${cleanUrl}/models`, {
      headers: { Authorization: `Bearer ${apiKey.trim()}` },
      signal: controller.signal,
    });
    if (!res.ok) {
      return {
        ok: false,
        message_ar:
          res.status === 401 || res.status === 403
            ? 'مفتاح OpenAI غير صحيح أو منتهي الصلاحية.'
            : `تعذر الاتصال بمزود OpenAI (رمز الحالة ${res.status}).`,
      };
    }
    return {
      ok: true,
      message_ar: `تم الاتصال بنجاح بمزود OpenAI المتوافق (${model}).`,
    };
  } catch (err) {
    return {
      ok: false,
      message_ar: 'تعذر الوصول إلى خادم OpenAI. تحقق من الرابط واتصال الإنترنت.',
      detail: err.message,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function generateLessonWithOpenAI({
  apiKey,
  baseUrl = 'https://api.openai.com/v1',
  model = 'gpt-4o-mini',
  prompt,
}) {
  const cleanUrl = baseUrl.replace(/\/+$/, '');
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 35000);
  try {
    const res = await fetch(`${cleanUrl}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey.trim()}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        response_format: { type: 'json_object' },
        temperature: 0.3,
        messages: [
          {
            role: 'system',
            content:
              'You are an Egyptian educational curriculum assistant. Return strict JSON only. Preserve all teacher facts and math equations faithfully.',
          },
          { role: 'user', content: prompt },
        ],
      }),
    });
    if (!res.ok) throw new Error(`OpenAI HTTP ${res.status}`);
    const data = await res.json();
    const raw = data?.choices?.[0]?.message?.content || '';
    return JSON.parse(raw);
  } finally {
    clearTimeout(timeout);
  }
}
