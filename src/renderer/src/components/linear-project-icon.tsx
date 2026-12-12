import React from 'react'
import {
  Activity,
  BookOpen,
  Bot,
  Box,
  Brain,
  Briefcase,
  Bug,
  Building2,
  Calendar,
  ChartColumn,
  Cloud,
  Code,
  Compass,
  Cpu,
  CreditCard,
  Database,
  DollarSign,
  FileText,
  Flag,
  Flame,
  Folder,
  Gem,
  Gift,
  Globe,
  GraduationCap,
  Hammer,
  Heart,
  House,
  Image,
  Key,
  Layers,
  Leaf,
  Lightbulb,
  Lock,
  Mail,
  Map,
  Megaphone,
  MessageCircle,
  Monitor,
  Package,
  Palette,
  Pencil,
  Puzzle,
  Rocket,
  Search,
  Server,
  Settings,
  Shield,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Star,
  Tag,
  Target,
  Terminal,
  Trophy,
  Truck,
  User,
  Users,
  Video,
  Wrench,
  Zap,
  type LucideIcon
} from 'lucide-react'
import { searchWorkspaceEmojiShortcodes } from '@/lib/workspace-emoji-shortcodes'
import type { LinearProjectSummary } from '../../../shared/linear/project-types'

// Linear's own icon artwork is not public, so each named icon maps to its closest lucide glyph.
const NAMED_ICONS: Record<string, LucideIcon> = {
  activity: Activity,
  book: BookOpen,
  robot: Bot,
  bot: Bot,
  cube: Box,
  box: Box,
  brain: Brain,
  briefcase: Briefcase,
  bug: Bug,
  building: Building2,
  company: Building2,
  calendar: Calendar,
  chart: ChartColumn,
  barchart: ChartColumn,
  cloud: Cloud,
  code: Code,
  compass: Compass,
  chip: Cpu,
  cpu: Cpu,
  creditcard: CreditCard,
  database: Database,
  money: DollarSign,
  dollar: DollarSign,
  page: FileText,
  document: FileText,
  file: FileText,
  flag: Flag,
  fire: Flame,
  flame: Flame,
  folder: Folder,
  diamond: Gem,
  gem: Gem,
  gift: Gift,
  globe: Globe,
  world: Globe,
  education: GraduationCap,
  hammer: Hammer,
  heart: Heart,
  home: House,
  house: House,
  image: Image,
  key: Key,
  layers: Layers,
  leaf: Leaf,
  lightbulb: Lightbulb,
  idea: Lightbulb,
  lock: Lock,
  mail: Mail,
  email: Mail,
  map: Map,
  megaphone: Megaphone,
  chat: MessageCircle,
  comment: MessageCircle,
  monitor: Monitor,
  desktop: Monitor,
  package: Package,
  palette: Palette,
  design: Palette,
  pencil: Pencil,
  edit: Pencil,
  puzzle: Puzzle,
  rocket: Rocket,
  search: Search,
  server: Server,
  gear: Settings,
  settings: Settings,
  shield: Shield,
  security: Shield,
  cart: ShoppingCart,
  mobile: Smartphone,
  phone: Smartphone,
  sparkle: Sparkles,
  sparkles: Sparkles,
  star: Star,
  tag: Tag,
  label: Tag,
  target: Target,
  terminal: Terminal,
  trophy: Trophy,
  truck: Truck,
  person: User,
  user: User,
  people: Users,
  users: Users,
  team: Users,
  video: Video,
  wrench: Wrench,
  tools: Wrench,
  bolt: Zap,
  lightning: Zap,
  zap: Zap
}

type ResolvedProjectIcon =
  | { kind: 'emoji'; emoji: string }
  | { kind: 'glyph'; name: string; Icon: LucideIcon }

const DEFAULT_ICON: ResolvedProjectIcon = { kind: 'glyph', name: 'default', Icon: Box }

function resolveLinearProjectIcon(icon: string | undefined): ResolvedProjectIcon {
  const trimmed = icon?.trim()
  if (!trimmed) {
    return DEFAULT_ICON
  }
  const shortcode = /^:([\w+-]+):$/.exec(trimmed)?.[1]?.toLowerCase()
  if (shortcode) {
    const [match] = searchWorkspaceEmojiShortcodes(shortcode, 1)
    return match?.shortcode === shortcode ? { kind: 'emoji', emoji: match.emoji } : DEFAULT_ICON
  }
  if (/\p{Extended_Pictographic}/u.test(trimmed)) {
    return { kind: 'emoji', emoji: trimmed }
  }
  const Icon: LucideIcon | undefined = NAMED_ICONS[trimmed.toLowerCase().replace(/[^a-z]/g, '')]
  return Icon ? { kind: 'glyph', name: trimmed, Icon } : DEFAULT_ICON
}

export function LinearProjectIcon({
  project,
  className
}: {
  project: Pick<LinearProjectSummary, 'icon' | 'color'>
  className?: string
}): React.JSX.Element {
  const resolved = resolveLinearProjectIcon(project.icon)
  if (resolved.kind === 'emoji') {
    return (
      <span
        aria-hidden
        className={className}
        data-worktree-card-linear-project-icon="emoji"
        style={{ fontSize: '11px', lineHeight: 1 }}
      >
        {resolved.emoji}
      </span>
    )
  }
  const { Icon } = resolved
  return (
    <span
      aria-hidden
      className={className}
      data-worktree-card-linear-project-icon={resolved.name}
      style={project.color ? { color: project.color } : undefined}
    >
      <Icon className="size-3" strokeWidth={2.25} />
    </span>
  )
}
