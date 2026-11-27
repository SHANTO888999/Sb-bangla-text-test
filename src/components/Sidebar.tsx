import {
  Award,
  BookOpen,
  CheckSquare,
  FileEdit,
  Home,
  Keyboard,
  Languages,
  Settings,
  Sparkles,
  TrendingUp,
  X,
} from 'lucide-react';
import type { NavSection } from '../types';

interface NavItem {
  id: NavSection;
  label: string;
  icon: typeof Home;
  group: 'main' | 'tests' | 'writing' | 'account';
}

export const NAV_ITEMS: NavItem[] = [
  { id: 'home', label: 'Home', icon: Home, group: 'main' },
  { id: 'typing', label: 'Typing Test', icon: Keyboard, group: 'tests' },
  { id: 'spelling', label: 'বানান পরীক্ষা', icon: CheckSquare, group: 'tests' },
  { id: 'grammar', label: 'ব্যাকরণ', icon: Languages, group: 'tests' },
  { id: 'vocabulary', label: 'শব্দভান্ডার', icon: BookOpen, group: 'tests' },
  { id: 'literature', label: 'সাহিত্য ও ভাষাজ্ঞান', icon: Award, group: 'tests' },
  { id: 'writing-test', label: 'Writing Test', icon: FileEdit, group: 'writing' },
  { id: 'writing-analysis', label: 'Writing Analysis', icon: Sparkles, group: 'writing' },
  { id: 'progress', label: 'My Progress', icon: TrendingUp, group: 'account' },
  { id: 'settings', label: 'Settings', icon: Settings, group: 'account' },
];

interface SidebarProps {
  activeSection: NavSection;
  onNavigate: (section: NavSection) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activeSection,
  onNavigate,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const groups: NavItem['group'][] = ['main', 'tests', 'writing', 'account'];

  const handleSelect = (id: NavSection) => {
    onNavigate(id);
    onCloseMobile();
  };

  const navContent = (
    <div className="flex h-full flex-col bg-white dark:bg-slate-900 border-r border-slate-200 dark:border-slate-800">
      <div className="flex items-center justify-between px-5 h-14 border-b border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => handleSelect('home')}
          className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 rounded"
        >
          <span className="text-lg font-bold tracking-tight text-slate-900 dark:text-slate-100 whitespace-nowrap">
            BanglaSkill
          </span>
        </button>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden p-1.5 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <nav className="flex-1 overflow-y-auto px-3 py-3 space-y-2" aria-label="Primary navigation">
        {groups.map((groupKey, gIdx) => {
          const items = NAV_ITEMS.filter((i) => i.group === groupKey);
          return (
            <div
              key={groupKey}
              className={
                gIdx > 0 ? 'pt-2 border-t border-slate-100 dark:border-slate-800/80' : ''
              }
            >
              <ul className="space-y-0.5">
                {items.map((item) => {
                  const Icon = item.icon;
                  const active = activeSection === item.id;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => handleSelect(item.id)}
                        className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
                          active
                            ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/70 dark:hover:text-slate-100'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            active
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-slate-400 dark:text-slate-500'
                          }`}
                        />
                        <span className="font-bengali truncate">{item.label}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </nav>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block lg:w-60 lg:shrink-0 lg:sticky lg:top-0 lg:h-screen">
        {navContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/40"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 w-68 max-w-[82vw] h-full">{navContent}</div>
        </div>
      )}
    </>
  );
}
