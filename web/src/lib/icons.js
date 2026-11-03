// Icon Lucide nét 1.5, cỡ 16 (mặc định) hoặc 20. Chỉ nạp các icon đang dùng để bundle nhỏ.
import {
  createElement,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChartColumn,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CircleCheck,
  Clapperboard,
  Copy,
  Ellipsis,
  Eraser,
  ExternalLink,
  FileText,
  FolderOpen,
  FolderSearch,
  GitBranch,
  ImageOff,
  Info,
  Library,
  ListOrdered,
  LoaderCircle,
  Minus,
  Monitor,
  Moon,
  PanelLeft,
  Pencil,
  PanelRight,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Square,
  SquarePlus,
  Sun,
  Trash2,
  TriangleAlert,
  X,
} from 'lucide';

const ICONS = {
  ArrowDown, ArrowUp, ArrowUpDown, ChartColumn, Check, ChevronDown, ChevronLeft, ChevronRight, CircleAlert, CircleCheck,
  Clapperboard, Copy, Ellipsis, Eraser, ExternalLink, FileText, FolderOpen, FolderSearch, GitBranch, ImageOff, Info, Library,
  ListOrdered, LoaderCircle, Minus, Monitor, Moon, PanelLeft, PanelRight, Pause, Pencil, Play, Plus, RefreshCw, RotateCcw, Search,
  Settings, SlidersHorizontal, Sparkles, Square, SquarePlus, Sun, Trash2, TriangleAlert, X,
};

export function icon(name, { size = 16 } = {}) {
  const node = ICONS[name];
  if (!node) throw new Error(`Icon chưa đăng ký: ${name}`);
  const svg = createElement(node, { class: size === 20 ? 'lucide is-20' : 'lucide', 'aria-hidden': 'true' });
  return svg;
}
