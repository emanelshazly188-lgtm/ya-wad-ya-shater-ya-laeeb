/**
 * Honest Development Mock AI Provider
 * Structures real teacher-reviewed text into Faithful & Personalized Notebooks,
 * Flashcards, Summaries, and Practice Quizzes without fabricating fake cloud responses.
 */

function splitIntoSections(rawText, lessonTitle, subject) {
  const cleaned = (rawText || '').replace(/\r\n/g, '\n').trim();
  const lines = cleaned
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return [
      {
        heading: lessonTitle || 'محتوى الدرس',
        items: ['لم يتم إدخال نص بعد — يمكن للمدرس تعديل النص في شاشة المراجعة.'],
        equations: [],
      },
    ];
  }

  const sections = [];
  let current = {
    heading: lessonTitle || `مقدمة في ${subject || 'الدرس'}`,
    items: [],
    equations: [],
  };

  const equationRegex = /[=+\-×÷*/^²³√]|(\b[xXyY]\s*[=+\-])/;

  for (const line of lines) {
    const isHeading =
      /^#{1,3}\s+/.test(line) ||
      /^(أولًا|ثانيًا|ثالثًا|رابعًا|الوحدة|الدرس|مفهوم|تعريف|القانون|القاعدة|مثال|ملخص|Unit|Lesson|Definition|Rule|Example)/i.test(
        line
      ) ||
      (line.endsWith(':') && line.length < 70);

    if (isHeading && (current.items.length > 0 || current.equations.length > 0)) {
      sections.push(current);
      current = {
        heading: line.replace(/^#{1,3}\s+/, '').replace(/:$/, '').trim(),
        items: [],
        equations: [],
      };
      continue;
    }

    if (isHeading && current.items.length === 0 && current.equations.length === 0) {
      current.heading = line.replace(/^#{1,3}\s+/, '').replace(/:$/, '').trim();
      continue;
    }

    const stripped = line.replace(/^[-•*▪︎\d+.)]+\s*/, '').trim();
    if (equationRegex.test(stripped) && stripped.length < 110) {
      current.equations.push(stripped);
    }
    current.items.push(stripped);
  }

  if (current.items.length > 0 || current.equations.length > 0 || sections.length === 0) {
    sections.push(current);
  }

  return sections;
}

function buildInterestAnalogy(subject, heading, pageIndex = 0) {
  const s = (subject || '').toLowerCase();
  if (s.includes('رياض') || s.includes('math')) {
    const mathTips = [
      `فكّر في «${heading}» كأنها خطة بداية الماتش: لازم تفهم المعطيات كويس قبل ما تبدأ أول خطوة حل.`,
      `القاعدة الذهبية في «${heading}»: أي خطوة تعملها في طرف المعادلة الأيمن اعمل زيها بالضبط في الطرف الأيسر علشان الميزان يفضل مظبوط!`,
      `حركة أبطال الامتحانات في «${heading}»: بعد ما تجيب الناتج، عوّض بيه تاني في السؤال الأصلي في 10 ثواني علشان تضمن الدرجة النهائية 100%.`,
    ];
    return mathTips[pageIndex % mathTips.length];
  }
  if (s.includes('علوم') || s.includes('science')) {
    const sciTips = [
      `في مختبر المستكشف: اربط مفهوم «${heading}» بموقف حقيقي بتشوفه كل يوم، ده بيخلي المعلومة تثبت فورًا.`,
      `نصيحة ذكية لـ «${heading}»: ركّز على وحدة القياس والقانون مع بعض، لأن الوحدة بتساعدك تتأكد إن قانونك صح.`,
      `للمراجعة السريعة قبل الامتحان في «${heading}»: جرّب تشرح الفكرة بصوت عالٍ في جملتين قصيرتين كأنك بتشرحها لصاحبك.`,
    ];
    return sciTips[pageIndex % sciTips.length];
  }
  const generalTips = [
    `بداية سريعة لـ «${heading}»: اقرأ الفكرة الأساسية وحدّد أهم كلمتين مفتاحيتين فيها.`,
    `خطوة التطبيق في «${heading}»: اربط كل نقطة بمثال عملي من يومك أو هوايتك المفضلة.`,
    `مراجعة البطل لـ «${heading}»: اختبر نفسك ببطاقات المراجعة والاختبار التفاعلي للتأكد إنك أتقنت الجزء ده.`,
  ];
  return generalTips[pageIndex % generalTips.length];
}

function pickKeyTerm(sentence) {
  const clean = sentence.replace(/[.,!؟،:()]/g, ' ').trim();
  const words = clean.split(/\s+/).filter((w) => w.length >= 3);
  if (words.length === 0) return null;
  // Prefer a middle meaningful word
  return words[Math.min(Math.floor(words.length / 2), words.length - 1)];
}

export function generateWithMockProvider({ text, title, subject, grade }) {
  const sections = splitIntoSections(text, title, subject);

  const faithfulPages = sections.map((sec, idx) => ({
    id: `page-${idx + 1}`,
    pageNumber: idx + 1,
    heading: sec.heading,
    blocks: [
      ...sec.items.map((item, i) => ({
        id: `f-${idx + 1}-${i + 1}`,
        type: sec.equations.includes(item) ? 'equation' : 'point',
        text: item,
        origin: 'teacher',
      })),
    ],
  }));

  const personalizedPages = sections.map((sec, idx) => ({
    id: `page-${idx + 1}`,
    pageNumber: idx + 1,
    heading: sec.heading,
    blocks: [
      ...sec.items.map((item, i) => ({
        id: `p-${idx + 1}-${i + 1}`,
        type: sec.equations.includes(item) ? 'equation' : 'point',
        text: item,
        origin: 'teacher',
      })),
      {
        id: `ai-exp-${idx + 1}`,
        type: 'ai_explanation',
        label: 'شرح مبسّط مضاف بواسطة المساعد التعليمي (وضع التطوير)',
        text: buildInterestAnalogy(subject, sec.heading, idx),
        origin: 'ai_addition',
      },
    ],
  }));

  const allItems = sections.flatMap((s) =>
    s.items.map((item) => ({ heading: s.heading, text: item }))
  );

  const summaryShort =
    allItems.length > 0
      ? `يتناول درس "${title}" (${subject} - ${grade}) ${sections.length} محاور رئيسية: ${sections
          .map((s) => s.heading)
          .slice(0, 3)
          .join('، ')}.`
      : `ملخص درس ${title}.`;

  const summaryDetailed = sections
    .map(
      (s, i) =>
        `${i + 1}. ${s.heading}: ${s.items.slice(0, 2).join(' — ') || 'محتوى تمهيدي.'}`
    )
    .join('\n');

  const flashcards = sections.slice(0, 6).map((s, idx) => ({
    id: `fc-${idx + 1}`,
    front: `ما أهم ما جاء في محور: ${s.heading}؟`,
    back: s.items.slice(0, 2).join('\n• ') || s.heading,
    topic: s.heading,
  }));

  // Build grounded practice questions from the actual lesson content
  const questions = [];

  // Q1: MCQ on main section/concept
  const firstSec = sections[0];
  const firstPoint = firstSec.items[0] || title;
  const distractorPool = [
    'معلومة غير مرتبطة بمحتوى هذا الدرس',
    'تجاهل خطوات الحل الأساسية والاكتفاء بالتخمين',
    'تغيير القاعدة الأصلية دون التحقق من المعطيات',
  ];
  const otherHeadings = sections
    .slice(1)
    .map((s) => s.items[0] || s.heading)
    .filter((v) => v && v !== firstPoint);

  const q1Options = [
    firstPoint.slice(0, 110),
    (otherHeadings[0] || distractorPool[0]).slice(0, 110),
    distractorPool[1],
    distractorPool[2],
  ];

  questions.push({
    question_type: 'mcq',
    prompt: `وفقًا لمحتوى الدرس في محور «${firstSec.heading}»، أي عبارة من الآتي صحيحة؟`,
    options: q1Options,
    correct_answer: q1Options[0],
    hint: `ارجع إلى أول نقطة في قسم «${firstSec.heading}» داخل الكشكول.`,
    explanation: `الإجابة الصحيحة مأخوذة مباشرة من محتوى المدرس في قسم «${firstSec.heading}»: ${firstPoint}`,
    topic_tag: firstSec.heading,
    difficulty: 'easy',
  });

  // Q2: True/False grounded in lesson text
  const tfSource = allItems[Math.min(1, allItems.length - 1)] || {
    heading: firstSec.heading,
    text: firstPoint,
  };
  questions.push({
    question_type: 'true_false',
    prompt: `صح أم خطأ: من النقاط الأساسية في درس «${title}» أن: "${tfSource.text.slice(0, 130)}"`,
    options: ['صح', 'خطأ'],
    correct_answer: 'صح',
    hint: `تأكد من قسم «${tfSource.heading}» في الكشكول الذكي.`,
    explanation: `العبارة صحيحة لأنها وردت ضمن نقاط المدرس المعتمدة في محور «${tfSource.heading}».`,
    topic_tag: tfSource.heading,
    difficulty: 'easy',
  });

  // Q3: Fill in the blank from an actual sentence or equation
  const blankSource = allItems[Math.min(2, allItems.length - 1)] || tfSource;
  const targetWord = pickKeyTerm(blankSource.text) || 'الدرس';
  const blankedPrompt = blankSource.text.includes(targetWord)
    ? blankSource.text.replace(targetWord, '______')
    : `أكمل الفكرة الرئيسية في ${blankSource.heading}: ______`;

  questions.push({
    question_type: 'fill_blank',
    prompt: `أكمل الفراغ مما درسته في «${blankSource.heading}»: ${blankedPrompt}`,
    options: [],
    correct_answer: targetWord,
    hint: `الكلمة المطلوبة تبدأ بحرف «${targetWord[0]}» وموجودة في سطر «${blankSource.heading}».`,
    explanation: `الكلمة الدقيقة من الدرس هي «${targetWord}» لتكتمل العبارة: ${blankSource.text}`,
    topic_tag: blankSource.heading,
    difficulty: 'medium',
  });

  // Q4: Equation or second MCQ if multiple sections exist
  const eqItem = sections.flatMap((s) =>
    s.equations.map((eq) => ({ heading: s.heading, eq }))
  )[0];

  if (eqItem) {
    questions.push({
      question_type: 'mcq',
      prompt: `أي صيغة أو معادلة من الآتي وردت في محور «${eqItem.heading}»؟`,
      options: [
        eqItem.eq,
        'س + 0 = 999 (صيغة غير واردة)',
        'لا توجد أي علاقة رياضية في الدرس',
        'الجمع يساوي القسمة دائمًا',
      ],
      correct_answer: eqItem.eq,
      hint: `ابحث عن الصندوق المميز للمعادلات في قسم «${eqItem.heading}».`,
      explanation: `المعادلة الأصلية المحفوظة من شرح المدرس هي: ${eqItem.eq}`,
      topic_tag: eqItem.heading,
      difficulty: 'medium',
    });
  } else {
    const lastSec = sections[sections.length - 1];
    questions.push({
      question_type: 'short_answer',
      prompt: `لخّص بأسلوبك أهم فكرة تعلمتها من محور «${lastSec.heading}» (اذكر كلمة مفتاحية واحدة على الأقل من المحور).`,
      options: [],
      correct_answer: pickKeyTerm(lastSec.items[0] || lastSec.heading) || lastSec.heading,
      hint: `تذكّر النقطة الأساسية: ${(lastSec.items[0] || lastSec.heading).slice(0, 60)}...`,
      explanation: `ممتاز! الفكرة المرجعية من الدرس: ${lastSec.items[0] || lastSec.heading}`,
      topic_tag: lastSec.heading,
      difficulty: 'medium',
    });
  }

  return {
    ai_mode: 'development_mock',
    provider: 'mock',
    summary_short: summaryShort,
    summary_detailed: summaryDetailed,
    faithful_pages: faithfulPages,
    personalized_pages: personalizedPages,
    flashcards,
    questions,
  };
}
