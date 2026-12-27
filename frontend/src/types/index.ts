export type UserRole = 'student' | 'teacher' | 'parent' | 'admin';
export type StageId = 'kindergarten' | 'primary' | 'preparatory' | 'secondary';
export type WorldId = 'buds' | 'explorers' | 'heroes' | 'ambition';

export interface AccessibilityPrefs {
  reducedMotion?: boolean;
  highContrast?: boolean;
  fontScale?: number;
  audioEnabled?: boolean;
  speechRate?: number;
  companionVisible?: boolean;
  colorMode?: 'dark' | 'light';
}

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  preferred_language: 'ar' | 'en';
  onboarding_completed: boolean;
  is_demo: boolean;
  accessibility: AccessibilityPrefs;
  created_at: string;
}

export interface AvatarConfig {
  style?: string;
  skinTone?: string;
  hairStyle?: string;
  hairColor?: string;
  outfit?: string;
  outfitColor?: string;
  accessory?: string;
  palette?: string;
}

export interface CompanionConfig {
  color?: string;
  accent?: string;
  outfit?: string;
  accessory?: string;
  voiceLang?: string;
  animationIntensity?: 'calm' | 'normal' | 'energetic';
}

export interface StudentProfile {
  stage: StageId;
  grade: string;
  curriculum: string;
  subjects: string[];
  interests: string[];
  learning_world: WorldId;
  theme_id: string;
  companion_type: string;
  companion_name: string;
  companion_config: CompanionConfig;
  avatar_config: AvatarConfig;
  xp: number;
  level: number;
  parent_link_code: string;
}

export interface TeacherProfile {
  primary_subject: string;
  stages: string[];
  grades: string[];
  school_name: string;
  bio: string;
}

export interface ParentProfile {
  notification_frequency: string;
}

export interface Achievement {
  code: string;
  title_ar: string;
  title_en: string;
  description_ar: string;
  icon: string;
  xp_reward: number;
  earned_at?: string;
}

export interface AuthPayload {
  token?: string;
  user: User;
  profile: StudentProfile | TeacherProfile | ParentProfile | null;
  achievements: Achievement[];
  unread_notifications: number;
}

export interface NotebookBlock {
  id: string;
  type: 'point' | 'equation' | 'ai_explanation';
  label?: string;
  text: string;
  origin: 'teacher' | 'ai_addition';
}

export interface NotebookPage {
  id: string;
  pageNumber: number;
  heading: string;
  blocks: NotebookBlock[];
}

export interface StudentNotebookConfig {
  id: string;
  notebook_mode: 'faithful' | 'personalized';
  font_family: string;
  pen_color: string;
  highlight_color: string;
  paper_style: 'lined' | 'grid' | 'blank';
  heading_style: 'ribbon' | 'badge' | 'underline';
  font_size: number;
  stickers: string[];
  personal_notes: Array<{ id: string; text: string; page: number }>;
  highlights: string[];
  page_order: string[];
  updated_at?: string;
}

export interface QuizQuestion {
  id: string;
  order_index: number;
  question_type: 'mcq' | 'true_false' | 'fill_blank' | 'short_answer';
  prompt: string;
  options: string[];
  hint?: string;
  correct_answer?: string;
  explanation?: string;
  topic_tag: string;
  difficulty: string;
}

export type CompanionState =
  | 'welcome'
  | 'idle'
  | 'thinking'
  | 'explaining'
  | 'correct'
  | 'incorrect'
  | 'encouragement'
  | 'celebration'
  | 'hint'
  | 'rest';
