import type { StageId, WorldId } from '../types';

export const LEARNING_WORLDS: Record<
  WorldId,
  {
    id: WorldId;
    stage: StageId;
    name_ar: string;
    name_en: string;
    subtitle_ar: string;
    icon: string;
    missionLabel_ar: string;
  }
> = {
  buds: {
    id: 'buds',
    stage: 'kindergarten',
    name_ar: 'عالم البراعم',
    name_en: 'Buds World',
    subtitle_ar: 'شخصيات كرتونية لطيفة، أزرار كبيرة وصوت واضح بدون أي ضغط',
    icon: 'buds',
    missionLabel_ar: 'مغامرة صغيرة',
  },
  explorers: {
    id: 'explorers',
    stage: 'primary',
    name_ar: 'عالم المستكشفين',
    name_en: 'Explorers World',
    subtitle_ar: 'خرائط ومغامرات تعليمية ومهام شيّقة وشارات استكشاف',
    icon: 'explorers',
    missionLabel_ar: 'مهمة استكشاف',
  },
  heroes: {
    id: 'heroes',
    stage: 'preparatory',
    name_ar: 'عالم الأبطال',
    name_en: 'Heroes World',
    subtitle_ar: 'أنمي عصري، كرة قدم، سباقات ومهام بطولية حسب شغفك',
    icon: 'heroes',
    missionLabel_ar: 'مهمة بطل',
  },
  ambition: {
    id: 'ambition',
    stage: 'secondary',
    name_ar: 'عالم الطموح',
    name_en: 'Ambition World',
    subtitle_ar: 'واجهة مركّزة وناضجة للتحصيل والمراجعة والتفوق الدراسي',
    icon: 'ambition',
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
  { id: 'anime', name_ar: 'عالم الأنمي', name_en: 'Anime Adventures', icon: 'anime', motif_ar: 'حلقات ومهمات داخل قصة بطولية' },
  { id: 'football', name_ar: 'عالم كرة القدم', name_en: 'Football Champions', icon: 'football', motif_ar: 'كل درس مباراة جديدة نحو الكأس' },
  { id: 'racing', name_ar: 'عالم السباقات', name_en: 'Racing World', icon: 'racing', motif_ar: 'انطلق على مضمار التقدم السريع' },
  { id: 'moto', name_ar: 'الموتوسيكلات الكرتونية', name_en: 'Cartoon Moto', icon: 'moto', motif_ar: 'مغامرات سرعة وتحديات ذكية' },
  { id: 'robots', name_ar: 'عالم الروبوتات', name_en: 'Robot Universe', icon: 'robots', motif_ar: 'معمل اختراعات ومهام تقنية' },
  { id: 'space', name_ar: 'عالم الفضاء', name_en: 'Space Exploration', icon: 'space', motif_ar: 'رحلة بين الكواكب والمجرات' },
  { id: 'adventure', name_ar: 'عالم المغامرات', name_en: 'Adventure Quest', icon: 'adventure', motif_ar: 'اكتشف الكنوز المعرفية خطوة بخطوة' },
  { id: 'art', name_ar: 'عالم التصميم والفن', name_en: 'Art & Design', icon: 'art', motif_ar: 'ألوان وبطاقات وإبداع بصري' },
  { id: 'nature', name_ar: 'عالم الطبيعة والحيوانات', name_en: 'Nature & Animals', icon: 'nature', motif_ar: 'اكتشف أسرار الكائنات والطبيعة' },
];

export const COMPANION_OPTIONS = [
  {
    id: 'robot',
    name_ar: 'الروبوت السحابي الطائر',
    defaultName: 'زيكو',
    color: '#2997FF',
    image: '/assets/characters/companion-cloudbot-float.png',
    cardImage: '/assets/characters/companion-cloudbot.jpg',
    isTransparentFloat: true,
  },
  {
    id: 'racecar',
    name_ar: 'العربية الذكية الكرتونية',
    defaultName: 'تيربو',
    color: '#2997FF',
    image: '/assets/characters/companion-racecar.jpg',
    cardImage: '/assets/characters/companion-racecar.jpg',
    isTransparentFloat: false,
  },
  {
    id: 'anime_student',
    name_ar: 'بطل الأنمي الدراسي',
    defaultName: 'نور',
    color: '#F5B82E',
    image: '/assets/characters/student-boy.jpg',
    cardImage: '/assets/characters/student-boy.jpg',
    isTransparentFloat: false,
  },
  {
    id: 'anime_girl',
    name_ar: 'بطلة الأنمي الدراسية',
    defaultName: 'ليلى',
    color: '#F5B82E',
    image: '/assets/characters/student-girl.jpg',
    cardImage: '/assets/characters/student-girl.jpg',
    isTransparentFloat: false,
  },
  {
    id: 'moto_bot',
    name_ar: 'روبوت الموتوسيكل السريع',
    defaultName: 'فلاش',
    color: '#38BDF8',
    image: '/assets/characters/companion-motobot.jpg',
    cardImage: '/assets/characters/companion-motobot.jpg',
    isTransparentFloat: false,
  },
  {
    id: 'falcon',
    name_ar: 'الصقر المصري الكرتوني',
    defaultName: 'حورس',
    color: '#D97706',
    image: '/assets/characters/companion-falcon.jpg',
    cardImage: '/assets/characters/companion-falcon.jpg',
    isTransparentFloat: false,
  },
  {
    id: 'lion',
    name_ar: 'الأسد الصغير الشجاع',
    defaultName: 'شبل',
    color: '#EAB308',
    image: '/assets/characters/companion-lion.jpg',
    cardImage: '/assets/characters/companion-lion.jpg',
    isTransparentFloat: false,
  },
  {
    id: 'panda',
    name_ar: 'الباندا الذكي',
    defaultName: 'بامبو',
    color: '#10B981',
    image: '/assets/characters/companion-panda.jpg',
    cardImage: '/assets/characters/companion-panda.jpg',
    isTransparentFloat: false,
  },
  {
    id: 'astronaut',
    name_ar: 'مستكشف الفضاء',
    defaultName: 'نجم',
    color: '#8B5CF6',
    image: '/assets/characters/companion-astronaut.jpg',
    cardImage: '/assets/characters/companion-astronaut.jpg',
    isTransparentFloat: false,
  },
  {
    id: 'book_bot',
    name_ar: 'روبوت الكتاب الذكي',
    defaultName: 'فهمان',
    color: '#06B6D4',
    image: '/assets/characters/companion-bookbot.jpg',
    cardImage: '/assets/characters/companion-bookbot.jpg',
    isTransparentFloat: false,
  },
];

export const AVATAR_PRESETS = [
  { id: 'boy_anime', label_ar: 'طالب أنمي مصري', image: '/assets/characters/student-boy.jpg' },
  { id: 'girl_hijab', label_ar: 'طالبة أنمي محجبة', image: '/assets/characters/student-girl.jpg' },
  { id: 'cloud_bot', label_ar: 'الروبوت السحابي', image: '/assets/characters/companion-cloudbot.jpg' },
  { id: 'smart_car', label_ar: 'العربية الذكية', image: '/assets/characters/companion-racecar.jpg' },
  { id: 'moto_bot', label_ar: 'روبوت الموتوسيكل', image: '/assets/characters/companion-motobot.jpg' },
  { id: 'falcon', label_ar: 'الصقر المصري', image: '/assets/characters/companion-falcon.jpg' },
  { id: 'lion', label_ar: 'الأسد الشجاع', image: '/assets/characters/companion-lion.jpg' },
  { id: 'panda', label_ar: 'الباندا الذكي', image: '/assets/characters/companion-panda.jpg' },
  { id: 'astronaut', label_ar: 'مستكشف الفضاء', image: '/assets/characters/companion-astronaut.jpg' },
  { id: 'book_bot', label_ar: 'روبوت الكتاب', image: '/assets/characters/companion-bookbot.jpg' },
];

export const NOTEBOOK_STICKERS = [
  { id: 'star', label: 'نجمة تفوق', color: '#F5B82E' },
  { id: 'trophy', label: 'كأس بطل', color: '#EAB308' },
  { id: 'idea', label: 'فكرة مهمة', color: '#2997FF' },
  { id: 'flame', label: 'حماس المذاكرة', color: '#F97316' },
  { id: 'rocket', label: 'انطلاق', color: '#8B5CF6' },
  { id: 'target', label: 'هدف الدرس', color: '#10B981' },
  { id: 'heart', label: 'أحببتها', color: '#EC4899' },
  { id: 'pin', label: 'مهم للامتحان', color: '#EF4444' },
];

export const SUBJECT_WORLDS: Record<string, { label_ar: string; world_ar: string; icon: string; color: string }> = {
  math: { label_ar: 'الرياضيات', world_ar: 'مدينة الأرقام', icon: 'math', color: '#2997FF' },
  arabic: { label_ar: 'اللغة العربية', world_ar: 'عالم الحروف واللغة', icon: 'arabic', color: '#F5B82E' },
  english: { label_ar: 'اللغة الإنجليزية', world_ar: 'Language Adventure', icon: 'english', color: '#8B5CF6' },
  science: { label_ar: 'العلوم', world_ar: 'مختبر المستكشف', icon: 'science', color: '#10B981' },
  social: { label_ar: 'الدراسات الاجتماعية', world_ar: 'خريطة الحضارات', icon: 'social', color: '#F97316' },
  quran: { label_ar: 'القرآن الكريم', world_ar: 'ركن القرآن والتدبر', icon: 'quran', color: '#14B8A6' },
  computer: { label_ar: 'الحاسب الآلي', world_ar: 'عالم الروبوتات والبرمجة', icon: 'computer', color: '#06B6D4' },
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
