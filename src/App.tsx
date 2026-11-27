import { useEffect, useRef, useState } from 'react';
import { LogIn, LogOut, Menu, Moon, Sun, User as UserIcon } from 'lucide-react';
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
import {
  auth,
  onAuthStateChanged,
  signInWithGoogle,
  signOutUser,
  type User,
} from './firebase';
import {
  clearHistoryInFirestore,
  ensureUserProfile,
  recordAnalysisInFirestore,
  saveQuizResultToFirestore,
  saveSettingsToFirestore,
  saveTypingResultToFirestore,
  saveWritingResultToFirestore,
  subscribeToUserData,
} from './utils/firestoreSync';
import { NAV_ITEMS, Sidebar } from './components/Sidebar';
import { HomeView } from './components/HomeView';
import { TypingTestView } from './components/TypingTestView';
import { QuizSectionView } from './components/QuizSectionView';
import { WritingTestView } from './components/WritingTestView';
import { WritingAnalysisView } from './components/WritingAnalysisView';
import { ProgressDashboardView } from './components/ProgressDashboardView';
import { SettingsView } from './components/SettingsView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';
import { LegalModal, type LegalModalTopic } from './components/LegalModal';

export default function App() {
  const [activeSection, setActiveSection] = useState<NavSection>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [settings, setSettings] = useState<UserSettings>(() => loadSettings());
  const [history, setHistory] = useState<ProgressHistory>(() => loadHistory());

  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [legalTopic, setLegalTopic] = useState<LegalModalTopic | null>(null);
  const profileReadyUidRef = useRef<string | null>(null);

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

  useEffect(() => {
    let active = true;
    let unsubFirestore: (() => void) | null = null;

    const unsubAuth = onAuthStateChanged(auth, async (user) => {
      if (!active) return;

      if (unsubFirestore) {
        unsubFirestore();
        unsubFirestore = null;
      }

      setAuthUser(user);
      setAuthReady(true);

      if (!user) {
        profileReadyUidRef.current = null;
        return;
      }

      try {
        await ensureUserProfile(user, loadHistory(), loadSettings());
        if (!active) return;
        profileReadyUidRef.current = user.uid;

        unsubFirestore = subscribeToUserData(user.uid, {
          onSettings: (remoteSettings) => {
            if (!active) return;
            setSettings(remoteSettings);
          },
          onHistory: (remoteHistory) => {
            if (!active) return;
            setHistory(remoteHistory);
            try {
              localStorage.setItem('banglaskill_history_v1', JSON.stringify(remoteHistory));
            } catch {
              // Ignore local storage quota errors
            }
          },
          onError: (err) => {
            console.error('Firestore sync error:', err.message);
          },
        });
      } catch (err) {
        console.error('Firebase initialization failed:', err);
      }
    });

    return () => {
      active = false;
      unsubAuth();
      if (unsubFirestore) {
        unsubFirestore();
      }
    };
  }, []);

  const handleSignIn = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      await signInWithGoogle();
    } catch (err: unknown) {
      const code = (err as { code?: string })?.code;
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        // User closed popup; ignore quietly
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError('এই ডোমেইনটি Firebase Console-এর Authorized Domains-এ যোগ করা প্রয়োজন।');
      } else {
        setAuthError('সাইন ইন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    setAuthBusy(true);
    try {
      await signOutUser();
    } finally {
      setAuthBusy(false);
    }
  };

  const handleUpdateSettings = (next: UserSettings) => {
    setSettings(next);
    if (authUser && profileReadyUidRef.current === authUser.uid) {
      void saveSettingsToFirestore(authUser.uid, next).catch((err) => {
        console.error(err);
      });
    }
  };

  const handleToggleQuickTheme = () => {
    const isDark = document.documentElement.classList.contains('dark');
    handleUpdateSettings({
      ...settings,
      theme: isDark ? 'light' : 'dark',
    });
  };

  const handleSaveQuiz = (res: QuizResult) => {
    const updated = recordQuizResult(res);
    setHistory(updated);
    if (authUser && profileReadyUidRef.current === authUser.uid) {
      void saveQuizResultToFirestore(authUser.uid, res, updated).catch((err) => {
        console.error(err);
      });
    }
  };

  const handleSaveTyping = (res: TypingResult) => {
    const updated = recordTypingResult(res);
    setHistory(updated);
    if (authUser && profileReadyUidRef.current === authUser.uid) {
      void saveTypingResultToFirestore(authUser.uid, res, updated).catch((err) => {
        console.error(err);
      });
    }
  };

  const handleSaveWritingTest = (res: WritingTestResult) => {
    const updated = recordWritingTestResult(res);
    setHistory(updated);
    if (authUser && profileReadyUidRef.current === authUser.uid) {
      void saveWritingResultToFirestore(authUser.uid, res, updated).catch((err) => {
        console.error(err);
      });
    }
  };

  const handleRecordAnalysis = () => {
    const updated = recordWritingAnalysis();
    setHistory(updated);
    if (authUser && profileReadyUidRef.current === authUser.uid) {
      void recordAnalysisInFirestore(authUser.uid, updated).catch((err) => {
        console.error(err);
      });
    }
  };

  const handleClearHistory = () => {
    setHistory(clearAllProgress());
    if (authUser && profileReadyUidRef.current === authUser.uid) {
      void clearHistoryInFirestore(authUser.uid).catch((err) => {
        console.error(err);
      });
    }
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

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <PWAInstallButton variant="header" />

            {authReady && !authUser && (
              <button
                type="button"
                onClick={handleSignIn}
                disabled={authBusy}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 text-xs font-medium transition-colors whitespace-nowrap font-bengali disabled:opacity-60"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>সাইন ইন</span>
              </button>
            )}

            {authReady && authUser && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleNavigate('settings')}
                  className="inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                  title={authUser.email ?? undefined}
                >
                  {authUser.photoURL ? (
                    <img
                      src={authUser.photoURL}
                      alt={authUser.displayName || 'User'}
                      referrerPolicy="no-referrer"
                      className="w-5 h-5 rounded-full object-cover"
                    />
                  ) : (
                    <UserIcon className="w-4 h-4 text-slate-500" />
                  )}
                  <span className="hidden sm:inline text-xs font-medium text-slate-700 dark:text-slate-200 max-w-28 truncate">
                    {authUser.displayName?.split(' ')[0] || 'Account'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={authBusy}
                  aria-label="Sign out"
                  title="সাইন আউট"
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors disabled:opacity-60"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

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

        {authError && (
          <div className="bg-rose-50 dark:bg-rose-950/40 border-b border-rose-200 dark:border-rose-900 px-4 sm:px-6 py-2 text-xs text-rose-700 dark:text-rose-300 font-bengali flex items-center justify-between gap-3">
            <span>{authError}</span>
            <button
              type="button"
              onClick={() => setAuthError(null)}
              className="font-medium underline"
            >
              বন্ধ করুন
            </button>
          </div>
        )}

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
                  authUser={authUser}
                  authBusy={authBusy}
                  onSignIn={handleSignIn}
                  onSignOut={handleSignOut}
                  onUpdateSettings={handleUpdateSettings}
                  onClearHistory={handleClearHistory}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
        <footer className="border-t border-slate-200 dark:border-slate-800 px-4 sm:px-6 py-4">
          <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 font-bengali">
            <span>© {new Date().getFullYear()} SB · BanglaSkill</span>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={() => setLegalTopic('about')}
                className="hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
              >
                আমাদের সম্পর্কে
              </button>
              <button
                type="button"
                onClick={() => setLegalTopic('privacy')}
                className="hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
              >
                গোপনীয়তা নীতি
              </button>
              <button
                type="button"
                onClick={() => setLegalTopic('terms')}
                className="hover:text-slate-800 dark:hover:text-slate-200 transition-colors"
              >
                শর্তাবলি
              </button>
            </div>
          </div>
        </footer>
      </div>

      <OfflineIndicator />
      {legalTopic && <LegalModal topic={legalTopic} onClose={() => setLegalTopic(null)} />}
    </div>
  );
}
