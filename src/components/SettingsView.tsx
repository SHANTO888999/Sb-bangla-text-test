import { useState } from 'react';
import { Download, LogIn, LogOut, Monitor, Moon, Sun, Trash2, User as UserIcon } from 'lucide-react';
import type { User } from 'firebase/auth';
import type {
  DifficultyFilter,
  ProgressHistory,
  ReadingTextSize,
  ThemeMode,
  UserSettings,
} from '../types';
import { DIFFICULTY_LABELS } from '../utils/testHelpers';
import { PWAInstallButton } from './PWAInstallButton';

interface SettingsViewProps {
  settings: UserSettings;
  history: ProgressHistory;
  authUser: User | null;
  authBusy: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  onUpdateSettings: (next: UserSettings) => void;
  onClearHistory: () => void;
}

export function SettingsView({
  settings,
  history,
  authUser,
  authBusy,
  onSignIn,
  onSignOut,
  onUpdateSettings,
  onClearHistory,
}: SettingsViewProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [exportedNote, setExportedNote] = useState(false);

  const handleExport = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      platform: 'BanglaSkill',
      settings,
      history,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `banglaskill-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setExportedNote(true);
    window.setTimeout(() => setExportedNote(false), 2500);
  };

  return (
    <div className="space-y-6 max-w-3xl">
      {/* Firebase Account & Sync */}
      <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            {authUser?.photoURL ? (
              <img
                src={authUser.photoURL}
                alt={authUser.displayName || 'User'}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
            ) : (
              <div className="w-10 h-10 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center shrink-0">
                <UserIcon className="w-5 h-5 text-slate-500" />
              </div>
            )}
            <div className="min-w-0">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-bengali truncate">
                {authUser ? authUser.displayName || 'Google অ্যাকাউন্ট' : 'ক্লাউড সিঙ্ক ও অ্যাকাউন্ট'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 font-bengali truncate">
                {authUser
                  ? authUser.email
                  : 'যেকোনো ডিভাইসে অগ্রগতি সংরক্ষণে Google দিয়ে সাইন ইন করুন'}
              </p>
            </div>
          </div>

          {!authUser ? (
            <button
              type="button"
              onClick={onSignIn}
              disabled={authBusy}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-emerald-700 dark:hover:bg-emerald-400 text-xs font-medium transition-colors whitespace-nowrap font-bengali self-start sm:self-auto disabled:opacity-60"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Google দিয়ে সাইন ইন করুন</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignOut}
              disabled={authBusy}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap font-bengali self-start sm:self-auto disabled:opacity-60"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>সাইন আউট</span>
            </button>
          )}
        </div>
      </section>

      <PWAInstallButton variant="settings" />

      <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5">
        <div className="border-b border-slate-200 dark:border-slate-800 pb-4">
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-slate-100 font-bengali">
            সেটিংস
          </h1>
        </div>

        {/* Theme Mode */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 font-bengali">
            থিম (Theme)
          </p>
          <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800 self-start">
            {(
              [
                { id: 'light', label: 'Light', icon: Sun },
                { id: 'dark', label: 'Dark', icon: Moon },
                { id: 'system', label: 'System', icon: Monitor },
              ] as Array<{ id: ThemeMode; label: string; icon: typeof Sun }>
            ).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onUpdateSettings({ ...settings, theme: t.id })}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                    settings.theme === t.id
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{t.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Default Difficulty */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 font-bengali">
            ডিফল্ট কঠিন্য
          </p>
          <select
            value={settings.defaultDifficulty}
            onChange={(e) =>
              onUpdateSettings({
                ...settings,
                defaultDifficulty: e.target.value as DifficultyFilter,
              })
            }
            className="px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-slate-100 font-bengali focus:outline-none focus:ring-2 focus:ring-emerald-600"
          >
            {(['easy', 'medium', 'hard', 'expert', 'mixed'] as const).map((lvl) => (
              <option key={lvl} value={lvl}>
                {DIFFICULTY_LABELS[lvl].bn} ({DIFFICULTY_LABELS[lvl].en})
              </option>
            ))}
          </select>
        </div>

        {/* Default Typing Duration */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 font-bengali">
            ডিফল্ট টাইপিং সময়
          </p>
          <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800 self-start">
            {([1, 2, 5, 10] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => onUpdateSettings({ ...settings, defaultTypingDuration: m })}
                className={`px-3 py-1.5 rounded-md text-xs font-medium font-bengali whitespace-nowrap ${
                  settings.defaultTypingDuration === m
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {m} মিনিট
              </button>
            ))}
          </div>
        </div>

        {/* Reading Font Size */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-sm font-medium text-slate-900 dark:text-slate-100 font-bengali">
            ফন্টের আকার
          </p>
          <div className="inline-flex p-1 rounded-lg bg-slate-100 dark:bg-slate-800 self-start">
            {(
              [
                { id: 'base', label: 'স্বাভাবিক' },
                { id: 'lg', label: 'বড়' },
                { id: 'xl', label: 'অধিক বড়' },
              ] as Array<{ id: ReadingTextSize; label: string }>
            ).map((sz) => (
              <button
                key={sz.id}
                type="button"
                onClick={() => onUpdateSettings({ ...settings, readingTextSize: sz.id })}
                className={`px-3 py-1.5 rounded-md text-xs font-medium font-bengali whitespace-nowrap ${
                  settings.readingTextSize === sz.id
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400'
                }`}
              >
                {sz.label}
              </button>
            ))}
          </div>
        </div>

        {/* Toggles */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-3.5">
          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <span className="text-sm font-medium text-slate-900 dark:text-slate-100 font-bengali">
              MCQ উত্তর দেওয়ার পর স্বয়ংক্রিয় পরবর্তী প্রশ্ন
            </span>
            <input
              type="checkbox"
              checked={settings.autoAdvanceMcq}
              onChange={(e) =>
                onUpdateSettings({ ...settings, autoAdvanceMcq: e.target.checked })
              }
              className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
            />
          </label>

          <label className="flex items-center justify-between gap-4 cursor-pointer">
            <span className="text-sm font-medium text-slate-900 dark:text-slate-100 font-bengali">
              টাইপিংয়ে লাইভ WPM ও CPM প্রদর্শন
            </span>
            <input
              type="checkbox"
              checked={settings.showLiveWpm}
              onChange={(e) =>
                onUpdateSettings({ ...settings, showLiveWpm: e.target.checked })
              }
              className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
            />
          </label>
        </div>
      </section>

      {/* Data Export & Reset */}
      <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-bengali">
          তথ্য ব্যাকআপ ও রিসেট
        </h2>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors whitespace-nowrap font-bengali"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{exportedNote ? 'ডাউনলোড সম্পন্ন হয়েছে' : 'অগ্রগতি ডাউনলোড করুন (JSON)'}</span>
          </button>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-rose-200 dark:border-rose-900/60 text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors whitespace-nowrap font-bengali"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>সব পরীক্ষার ইতিহাস মুছুন</span>
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onClearHistory();
                  setConfirmReset(false);
                }}
                className="px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium font-bengali whitespace-nowrap"
              >
                নিশ্চিত রিসেট করুন
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-600 dark:text-slate-300 font-bengali"
              >
                বাতিল
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
