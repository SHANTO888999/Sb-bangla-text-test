import { useEffect, useState } from 'react';
import { Menu, Moon, Sun } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import type {
  NavSection,
  ProgressHistory,
  QuizResult,
  TypingResult,
  UserSettings,
  WritingTestResult,
} from './types';
import {
  applyThemeToDocument,
  clearAllProgress,
  loadHistory,
  loadSettings,
  recordQuizResult,
  recordTypingResult,
  recordWritingAnalysis,
  recordWritingTestResult,
  saveSettings,
} from './utils/storage';
import { NAV_ITEMS, Sidebar } from './components/Sidebar';
import { HomeView } from './components/HomeView';
import { TypingTestView } from './components/TypingTestView';
import { QuizSectionView } from './components/QuizSectionView';
import { WritingTestView } from './components/WritingTestView';
import { WritingAnalysisView } from './components/WritingAnalysisView';
import { ProgressDashboardView } from './components/ProgressDashboardView';
import { SettingsView } from './components/SettingsView';

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [settings, setSettings] = useState<UserSettings>(() => loadSettings());
  const [history, setHistory] = useState<ProgressHistory>(() => loadHistory());

  useEffect(() => {
    applyThemeToDocument(settings.theme);
    saveSettings(settings);

    if (settings.theme === 'system' && window.matchMedia) {
      const mq = window.matchMedia('(prefers-color-scheme: dark)');
      const listener = () => applyThemeToDocument('system');
      mq.addEventListener('change', listener);
      return () => mq.removeEventListener('change', listener);
    }
  }, [settings]);

  const handleToggleQuickTheme = () => {
    const isDark = document.documentElement.classList.contains('dark');
    setSettings((prev) => ({
      ...prev,
      theme: isDark ? 'light' : 'dark',
    }));
  };

  const handleSaveQuiz = (res: QuizResult) => {
    setHistory(recordQuizResult(res));
  };

  const handleSaveTyping = (res: TypingResult) => {
    setHistory(recordTypingResult(res));
  };

  const handleSaveWritingTest = (res: WritingTestResult) => {
    setHistory(recordWritingTestResult(res));
  };

  const handleRecordAnalysis = () => {
    setHistory(recordWritingAnalysis());
  };

  const handleClearHistory = () => {
    setHistory(clearAllProgress());
  };

  const handleNavigate = (section: NavSection) => {
    setActiveSection(section);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const currentNavItem = NAV_ITEMS.find((i) => i.id === activeSection);
  const isDarkActive =
    settings.theme === 'dark' ||
    (settings.theme === 'system' &&
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-color-scheme: dark)').matches);

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      <Sidebar
        activeSection={activeSection}
        onNavigate={handleNavigate}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="lg:hidden font-bold text-slate-900 dark:text-slate-100 whitespace-nowrap">
                BanglaSkill
              </span>
              <span className="lg:hidden text-slate-300 dark:text-slate-700" aria-hidden="true">
                /
              </span>
              <span className="font-medium text-slate-800 dark:text-slate-200 font-bengali truncate">
                {currentNavItem?.label ?? 'Home'}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleToggleQuickTheme}
              aria-label="Toggle light or dark theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              {isDarkActive ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {activeSection !== 'progress' && (
              <button
                type="button"
                onClick={() => handleNavigate('progress')}
                className="px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-emerald-700 dark:hover:bg-emerald-400 text-xs font-medium transition-colors whitespace-nowrap font-bengali"
              >
                My Progress
              </button>
            )}
          </div>
        </header>

        <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-5 sm:py-7">
          <AnimatePresence mode="wait">
            <motion.div
              key={activeSection}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -3 }}
              transition={{ duration: 0.14, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeSection === 'home' && (
                <HomeView history={history} onNavigate={handleNavigate} />
              )}

              {activeSection === 'typing' && (
                <TypingTestView settings={settings} onSaveResult={handleSaveTyping} />
              )}

              {(activeSection === 'spelling' ||
                activeSection === 'grammar' ||
                activeSection === 'vocabulary' ||
                activeSection === 'literature') && (
                <QuizSectionView
                  category={activeSection}
                  settings={settings}
                  onSaveResult={handleSaveQuiz}
                />
              )}

              {activeSection === 'writing-test' && (
                <WritingTestView
                  settings={settings}
                  onSaveResult={handleSaveWritingTest}
                  onNavigate={handleNavigate}
                />
              )}

              {activeSection === 'writing-analysis' && (
                <WritingAnalysisView
                  settings={settings}
                  onRecordAnalysis={handleRecordAnalysis}
                  onNavigate={handleNavigate}
                />
              )}

              {activeSection === 'progress' && (
                <ProgressDashboardView
                  history={history}
                  onClearHistory={handleClearHistory}
                  onNavigate={handleNavigate}
                />
              )}

              {activeSection === 'settings' && (
                <SettingsView
                  settings={settings}
                  history={history}
                  onUpdateSettings={setSettings}
                  onClearHistory={handleClearHistory}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>
    </div>
  );
}
