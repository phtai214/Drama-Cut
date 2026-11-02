// Icon Lucide nét 1.5, cỡ 16 (mặc định) hoặc 20. Chỉ nạp các icon đang dùng để bundle nhỏ.
import {
  createElement,
  Check,
  ChevronDown,
  ChevronRight,
  ChartColumn,
  CircleAlert,
  CircleCheck,
  Clapperboard,
  Copy,
  ExternalLink,
  FolderOpen,
  Info,
  Library,
  ListOrdered,
  LoaderCircle,
  Monitor,
  Moon,
  PanelLeft,
  PanelRight,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  SquarePlus,
  Sun,
  Trash2,
  TriangleAlert,
  X,
} from 'lucide';

const ICONS = {
  Check, ChevronDown, ChevronRight, ChartColumn, CircleAlert, CircleCheck, Clapperboard, Copy,
  ExternalLink, FolderOpen, Info, Library, ListOrdered, LoaderCircle, Monitor, Moon, PanelLeft, PanelRight,
  Plus, RefreshCw, Search, Settings, Sparkles, SquarePlus, Sun, Trash2, TriangleAlert, X,
};

export function icon(name, { size = 16 } = {}) {
  const node = ICONS[name];
  if (!node) throw new Error(`Icon chưa đăng ký: ${name}`);
  const svg = createElement(node, { class: size === 20 ? 'lucide is-20' : 'lucide', 'aria-hidden': 'true' });
  return svg;
}
