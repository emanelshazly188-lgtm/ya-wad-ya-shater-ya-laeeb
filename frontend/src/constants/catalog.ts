import type { StageId, WorldId } from '../types';

export const LEARNING_WORLDS: Record<
  WorldId,
  {
    id: WorldId;
    stage: StageId;
    name_ar: string;
    name_en: string;
    subtitle_ar: string;
    emoji: string;
    missionLabel_ar: string;
  }
> = {
  buds: {
    id: 'buds',
    stage: 'kindergarten',
    name_ar: 'عالم البراعم',
    name_en: 'Buds World',
    subtitle_ar: 'شخصيات كرتونية لطيفة، أزرار كبيرة وصوت واضح بدون أي ضغط',
    emoji: '🌱',
    missionLabel_ar: 'مغامرة صغيرة',
  },
  explorers: {
    id: 'explorers',
    stage: 'primary',
    name_ar: 'عالم المستكشفين',
    name_en: 'Explorers World',
    subtitle_ar: 'خرائط ومغامرات تعليمية ومهام شيّقة وشارات استكشاف',
    emoji: '🧭',
    missionLabel_ar: 'مهمة استكشاف',
  },
  heroes: {
    id: 'heroes',
    stage: 'preparatory',
    name_ar: 'عالم الأبطال',
    name_en: 'Heroes World',
    subtitle_ar: 'أنمي عصري، كرة قدم، سباقات ومهام بطولية حسب شغفك',
    emoji: '⚡',
    missionLabel_ar: 'مهمة بطل',
  },
  ambition: {
    id: 'ambition',
    stage: 'secondary',
    name_ar: 'عالم الطموح',
    name_en: 'Ambition World',
    subtitle_ar: 'واجهة مركّزة وناضجة للتحصيل والمراجعة والتفوق الدراسي',
    emoji: '🎯',
    missionLabel_ar: 'هدف دراسي',
  },
};

export const STAGE_OPTIONS: Array<{
  id: StageId;
  world: WorldId;
  label_ar: string;
  label_en: string;
  grades: string[];
}> = [
  {
    id: 'kindergarten',
    world: 'buds',
    label_ar: 'رياض الأطفال (KG)',
    label_en: 'Kindergarten',
    grades: ['KG 1', 'KG 2'],
  },
  {
    id: 'primary',
    world: 'explorers',
    label_ar: 'المرحلة الابتدائية',
    label_en: 'Primary School',
    grades: [
      'الصف الأول الابتدائي',
      'الصف الثاني الابتدائي',
      'الصف الثالث الابتدائي',
      'الصف الرابع الابتدائي',
      'الصف الخامس الابتدائي',
      'الصف السادس الابتدائي',
    ],
  },
  {
    id: 'preparatory',
    world: 'heroes',
    label_ar: 'المرحلة الإعدادية',
    label_en: 'Preparatory School',
    grades: ['الصف الأول الإعدادي', 'الصف الثاني الإعدادي', 'الصف الثالث الإعدادي'],
  },
  {
    id: 'secondary',
    world: 'ambition',
    label_ar: 'المرحلة الثانوية',
    label_en: 'Secondary School',
    grades: ['الصف الأول الثانوي', 'الصف الثاني الثانوي', 'الصف الثالث الثانوي'],
  },
];

export const THEME_OPTIONS = [
  { id: 'anime', name_ar: 'عالم الأنمي', name_en: 'Anime Adventures', icon: '✨', motif_ar: 'حلقات ومهمات داخل قصة بطولية' },
  { id: 'football', name_ar: 'عالم كرة القدم', name_en: 'Football Champions', icon: '⚽', motif_ar: 'كل درس مباراة جديدة نحو الكأس' },
  { id: 'racing', name_ar: 'عالم السباقات', name_en: 'Racing World', icon: '🏎️', motif_ar: 'انطلق على مضمار التقدم السريع' },
  { id: 'moto', name_ar: 'الموتوسيكلات الكرتونية', name_en: 'Cartoon Moto', icon: '🏍️', motif_ar: 'مغامرات سرعة وتحديات ذكية' },
  { id: 'robots', name_ar: 'عالم الروبوتات', name_en: 'Robot Universe', icon: '🤖', motif_ar: 'معمل اختراعات ومهام تقنية' },
  { id: 'space', name_ar: 'عالم الفضاء', name_en: 'Space Exploration', icon: '🚀', motif_ar: 'رحلة بين الكواكب والمجرات' },
  { id: 'adventure', name_ar: 'عالم المغامرات', name_en: 'Adventure Quest', icon: '🗺️', motif_ar: 'اكتشف الكنوز المعرفية خطوة بخطوة' },
  { id: 'art', name_ar: 'عالم التصميم والفن', name_en: 'Art & Design', icon: '🎨', motif_ar: 'ألوان وبطاقات وإبداع بصري' },
  { id: 'nature', name_ar: 'عالم الطبيعة والحيوانات', name_en: 'Nature & Animals', icon: '🌿', motif_ar: 'اكتشف أسرار الكائنات والطبيعة' },
];

export const COMPANION_OPTIONS = [
  { id: 'robot', name_ar: 'روبوت صغير متحرك', defaultName: 'زيكو', color: '#2997FF' },
  { id: 'anime_student', name_ar: 'بطل أنمي دراسي', defaultName: 'نور', color: '#F5B82E' },
  { id: 'racecar', name_ar: 'عربية سباق كرتونية', defaultName: 'تيربو', color: '#F97316' },
  { id: 'moto_bot', name_ar: 'روبوت موتوسيكل', defaultName: 'فلاش', color: '#EF4444' },
  { id: 'falcon', name_ar: 'صقر مصري كرتوني', defaultName: 'حورس', color: '#D97706' },
  { id: 'lion', name_ar: 'أسد صغير شجاع', defaultName: 'شبل', color: '#EAB308' },
  { id: 'panda', name_ar: 'باندا ذكي', defaultName: 'بامبو', color: '#10B981' },
  { id: 'astronaut', name_ar: 'مستكشف فضاء', defaultName: 'نجم', color: '#8B5CF6' },
  { id: 'book_bot', name_ar: 'روبوت الكتاب', defaultName: 'فهمان', color: '#06B6D4' },
];

export const SUBJECT_WORLDS: Record<string, { label_ar: string; world_ar: string; icon: string; color: string }> = {
  math: { label_ar: 'الرياضيات', world_ar: 'مدينة الأرقام', icon: '🔢', color: '#2997FF' },
  arabic: { label_ar: 'اللغة العربية', world_ar: 'عالم الحروف واللغة', icon: '📜', color: '#F5B82E' },
  english: { label_ar: 'اللغة الإنجليزية', world_ar: 'Language Adventure', icon: '🌍', color: '#8B5CF6' },
  science: { label_ar: 'العلوم', world_ar: 'مختبر المستكشف', icon: '🔬', color: '#10B981' },
  social: { label_ar: 'الدراسات الاجتماعية', world_ar: 'خريطة الحضارات', icon: '🏛️', color: '#F97316' },
  quran: { label_ar: 'القرآن الكريم', world_ar: 'ركن القرآن والتدبر', icon: '📖', color: '#14B8A6' },
  computer: { label_ar: 'الحاسب الآلي', world_ar: 'عالم الروبوتات والبرمجة', icon: '💻', color: '#06B6D4' },
};

export const SUBJECT_LIST = [
  'الرياضيات',
  'العلوم',
  'اللغة العربية',
  'اللغة الإنجليزية',
  'الدراسات الاجتماعية',
  'الحاسب الآلي',
  'القرآن الكريم',
];

export const INTEREST_LIST = [
  'كرة القدم',
  'الأنمي',
  'السباقات',
  'الروبوتات',
  'الفضاء',
  'الرسم والتصميم',
  'الطبيعة والحيوانات',
  'المغامرات والقصص',
];
