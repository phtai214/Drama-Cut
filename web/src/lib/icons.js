// Icon Lucide nét 1.5, cỡ 16 (mặc định) hoặc 20. Chỉ nạp các icon đang dùng để bundle nhỏ.
import {
  createElement,
  ArrowUpDown,
  Check,
  ChevronDown,
  ChevronRight,
  ChartColumn,
  CircleAlert,
  CircleCheck,
  Clapperboard,
  FolderOpen,
  Info,
  Languages,
  Library,
  ListOrdered,
  LoaderCircle,
  Monitor,
  Moon,
  PanelLeft,
  PanelRight,
  Plus,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  SquarePlus,
  Sun,
  TriangleAlert,
  X,
} from 'lucide';

const ICONS = {
  ArrowUpDown, Check, ChevronDown, ChevronRight, ChartColumn, CircleAlert, CircleCheck, Clapperboard,
  FolderOpen, Info, Languages, Library, ListOrdered, LoaderCircle, Monitor, Moon, PanelLeft, PanelRight,
  Plus, Search, Settings, SlidersHorizontal, Sparkles, SquarePlus, Sun, TriangleAlert, X,
};

export function icon(name, { size = 16 } = {}) {
  const node = ICONS[name];
  if (!node) throw new Error(`Icon chưa đăng ký: ${name}`);
  const svg = createElement(node, { class: size === 20 ? 'lucide is-20' : 'lucide', 'aria-hidden': 'true' });
  return svg;
}
