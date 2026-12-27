/**
 * Unified AI Provider Router & Notebook/Quiz Generation Interface
 * Supports: mock (honest local fallback), ollama, gemini, openai.
 * Never exposes API keys; enforces daily request limits and graceful fallback.
 */
import { generateWithMockProvider } from './mock_provider.mjs';
import { testOllamaConnection, generateLessonWithOllama } from './ollama_provider.mjs';
import { testGeminiConnection, generateLessonWithGemini } from './gemini_provider.mjs';
import { testOpenAIConnection, generateLessonWithOpenAI } from './openai_provider.mjs';

function buildStructuredLessonPrompt({ text, title, subject, grade }) {
  return `You are an Egyptian educational assistant for the platform "يا واد يا شاطر يا لعيب".
Analyze the teacher-approved lesson text below and return a STRICT JSON object with this exact shape:
{
  "summary_short": "string in Arabic",
  "summary_detailed": "string in Arabic",
  "faithful_pages": [
    { "id": "page-1", "pageNumber": 1, "heading": "string", "blocks": [ { "id": "b1", "type": "point|equation", "text": "exact teacher content", "origin": "teacher" } ] }
  ],
  "personalized_pages": [
    { "id": "page-1", "pageNumber": 1, "heading": "string", "blocks": [ { "id": "b1", "type": "point|equation", "text": "exact teacher content", "origin": "teacher" }, { "id": "ai1", "type": "ai_explanation", "label": "شرح مبسط من المساعد الذكي", "text": "friendly Egyptian Arabic explanation", "origin": "ai_addition" } ] }
  ],
  "flashcards": [
    { "id": "fc-1", "front": "question", "back": "answer", "topic": "topic" }
  ],
  "questions": [
    { "question_type": "mcq|true_false|fill_blank|short_answer", "prompt": "string", "options": ["a","b","c","d"], "correct_answer": "exact option or word", "hint": "string", "explanation": "string", "topic_tag": "string", "difficulty": "easy|medium|hard" }
  ]
}
Rules:
- Keep ALL teacher facts and math equations accurate; do NOT invent facts in faithful_pages.
- Generate 4 to 6 grounded questions.
- Lesson Title: ${title}
- Subject: ${subject}
- Grade: ${grade}
- Teacher Approved Content:
"""
${text}
"""`;
}

export async function testProviderConnection(config) {
  const { provider, apiKey, base_url, model_name } = config;
  if (provider === 'mock') {
    return {
      ok: true,
      message_ar:
        'وضع التطوير المحلي (Development Mock) يعمل بنجاح دون حاجة لمفتاح API، مع إظهار شارة واضحة على المحتوى المولّد.',
    };
  }
  if (provider === 'ollama') {
    return testOllamaConnection({ baseUrl: base_url || 'http://127.0.0.1:11434', model: model_name || 'qwen2.5:7b' });
  }
  if (provider === 'gemini') {
    return testGeminiConnection({ apiKey, model: model_name || 'gemini-2.5-flash' });
  }
  if (provider === 'openai') {
    return testOpenAIConnection({
      apiKey,
      baseUrl: base_url || 'https://api.openai.com/v1',
      model: model_name || 'gpt-4o-mini',
    });
  }
  return { ok: false, message_ar: `مزود الذكاء الاصطناعي (${provider}) غير مدعوم.` };
}

export async function generateEducationalBundle({
  text,
  title,
  subject,
  grade,
  activeProvider,
  onLog,
}) {
  const start = Date.now();

  const shouldUseExternal =
    activeProvider &&
    activeProvider.provider !== 'mock' &&
    activeProvider.enabled &&
    activeProvider.requests_today < activeProvider.daily_request_limit;

  if (shouldUseExternal) {
    const prompt = buildStructuredLessonPrompt({ text, title, subject, grade });
    try {
      let parsed = null;
      if (activeProvider.provider === 'ollama') {
        parsed = await generateLessonWithOllama({
          baseUrl: activeProvider.base_url || 'http://127.0.0.1:11434',
          model: activeProvider.model_name || 'qwen2.5:7b',
          prompt,
        });
      } else if (activeProvider.provider === 'gemini' && activeProvider.apiKey) {
        parsed = await generateLessonWithGemini({
          apiKey: activeProvider.apiKey,
          model: activeProvider.model_name || 'gemini-2.5-flash',
          prompt,
        });
      } else if (activeProvider.provider === 'openai' && activeProvider.apiKey) {
        parsed = await generateLessonWithOpenAI({
          apiKey: activeProvider.apiKey,
          baseUrl: activeProvider.base_url || 'https://api.openai.com/v1',
          model: activeProvider.model_name || 'gpt-4o-mini',
          prompt,
        });
      }

      if (
        parsed &&
        Array.isArray(parsed.faithful_pages) &&
        Array.isArray(parsed.questions) &&
        parsed.questions.length > 0
      ) {
        if (onLog) {
          onLog({
            provider: activeProvider.provider,
            feature: 'lesson_generation',
            status: 'success',
            latency_ms: Date.now() - start,
            error_message_ar: '',
          });
        }
        return {
          ...parsed,
          ai_mode: `live_${activeProvider.provider}`,
          provider: activeProvider.provider,
        };
      }
      throw new Error('استجابة النموذج غير مكتملة البنية');
    } catch (err) {
      if (onLog) {
        onLog({
          provider: activeProvider.provider,
          feature: 'lesson_generation',
          status: 'fallback',
          latency_ms: Date.now() - start,
          error_message_ar: `تعذر التوليد عبر ${activeProvider.display_name} (${err.message})؛ تم التحويل تلقائيًا لوضع التطوير المحلي الآمن.`,
        });
      }
    }
  } else if (
    activeProvider &&
    activeProvider.provider !== 'mock' &&
    activeProvider.requests_today >= activeProvider.daily_request_limit
  ) {
    if (onLog) {
      onLog({
        provider: activeProvider.provider,
        feature: 'lesson_generation',
        status: 'fallback',
        latency_ms: Date.now() - start,
        error_message_ar: 'تم بلوغ الحد اليومي لاستهلاك المزود الخارجي؛ تم التحويل تلقائيًا للوضع المحلي.',
      });
    }
  }

  const mockResult = generateWithMockProvider({ text, title, subject, grade });
  if (onLog) {
    onLog({
      provider: 'mock',
      feature: 'lesson_generation',
      status: 'success',
      latency_ms: Date.now() - start,
      error_message_ar: '',
    });
  }
  return mockResult;
}
