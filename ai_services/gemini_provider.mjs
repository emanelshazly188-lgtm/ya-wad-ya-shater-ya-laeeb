/**
 * Google Gemini REST API Adapter (Optional — Admin-configured only)
 * Passes API key via x-goog-api-key header (never in URL logs or frontend).
 */

export async function testGeminiConnection({ apiKey, model = 'gemini-2.5-flash' }) {
  if (!apiKey || apiKey.trim().length < 10) {
    return {
      ok: false,
      message_ar: 'يرجى إدخال مفتاح Gemini API صالح قبل اختبار الاتصال.',
    };
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey.trim(),
      },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: 'Respond with JSON: {"status":"ok"}' }] }],
        generationConfig: { maxOutputTokens: 24 },
      }),
    });
    if (!res.ok) {
      const errBody = await res.text().catch(() => '');
      return {
        ok: false,
        message_ar:
          res.status === 400 || res.status === 401 || res.status === 403
            ? 'مفتاح Gemini API غير صالح أو لا يملك صلاحية الوصول لهذا النموذج.'
            : `تعذر الاتصال بـ Gemini API (رمز الحالة ${res.status}).`,
        detail: errBody.slice(0, 200),
      };
    }
    return {
      ok: true,
      message_ar: `تم الاتصال بنجاح بخدمة Google Gemini (${model}).`,
    };
  } catch (err) {
    return {
      ok: false,
      message_ar: 'تعذر الوصول إلى خادم Google Gemini. تحقق من اتصال الإنترنت.',
      detail: err.message,
    };
  } finally {
    clearTimeout(timeout);
  }
}

export async function generateLessonWithGemini({ apiKey, model = 'gemini-2.5-flash', prompt }) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 35000);
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey.trim(),
      },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: 'application/json',
          temperature: 0.3,
        },
      }),
    });
    if (!res.ok) {
      throw new Error(`Gemini HTTP ${res.status}`);
    }
    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    return JSON.parse(raw);
  } finally {
    clearTimeout(timeout);
  }
}

export async function extractImageOcrWithGemini({ apiKey, model = 'gemini-2.5-flash', base64Data, mimeType }) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 35000);
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
    const res = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': apiKey.trim(),
      },
      signal: controller.signal,
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: 'Extract all Arabic, English text, and mathematical equations accurately from this educational whiteboard or page image. Do NOT invent missing text. Wrap any unclear words in [غير مؤكد: ...]. Return plain text only.',
              },
              {
                inlineData: { mimeType, data: base64Data },
              },
            ],
          },
        ],
      }),
    });
    if (!res.ok) throw new Error(`Gemini Vision HTTP ${res.status}`);
    const data = await res.json();
    return data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
  } finally {
    clearTimeout(timeout);
  }
}
