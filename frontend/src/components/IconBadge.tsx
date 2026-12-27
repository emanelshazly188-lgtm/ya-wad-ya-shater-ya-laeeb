import {
  Sprout,
  Compass,
  Zap,
  Target,
  Sparkles,
  Trophy,
  Gauge,
  Bike,
  Bot,
  Rocket,
  Map,
  Palette,
  Leaf,
  Calculator,
  BookText,
  Globe,
  FlaskConical,
  Landmark,
  BookOpen,
  Cpu,
  Star,
  Lightbulb,
  Flame,
  Pin,
  Award,
  Heart,
  HelpCircle,
  CheckCircle2,
  RotateCcw,
  Bookmark,
  ShieldCheck,
  GraduationCap,
  Users,
  FileText,
  Sliders,
} from 'lucide-react';

const ICON_MAP: Record<string, any> = {
  // Worlds
  buds: Sprout,
  explorers: Compass,
  heroes: Zap,
  ambition: Target,
  // Themes
  anime: Sparkles,
  football: Trophy,
  racing: Gauge,
  moto: Bike,
  robots: Bot,
  space: Rocket,
  adventure: Map,
  art: Palette,
  nature: Leaf,
  // Subject Worlds
  math: Calculator,
  arabic: BookText,
  english: Globe,
  science: FlaskConical,
  social: Landmark,
  quran: BookOpen,
  computer: Cpu,
  // Notebook Stickers (pure vector icon keys — zero OS emojis!)
  star: Star,
  trophy: Trophy,
  idea: Lightbulb,
  flame: Flame,
  rocket: Rocket,
  target: Target,
  heart: Heart,
  pin: Pin,
  // General UI
  award: Award,
  help: HelpCircle,
  check: CheckCircle2,
  retry: RotateCcw,
  bookmark: Bookmark,
  shield: ShieldCheck,
  student: GraduationCap,
  parent: Users,
  note: FileText,
  settings: Sliders,
};

export function AppIcon({
  name,
  size = 18,
  color,
  strokeWidth = 2.2,
}: {
  name: string;
  size?: number;
  color?: string;
  strokeWidth?: number;
}) {
  const IconComp = ICON_MAP[name] || Sparkles;
  return <IconComp size={size} color={color} strokeWidth={strokeWidth} aria-hidden="true" />;
}
