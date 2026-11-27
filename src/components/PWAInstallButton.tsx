import { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'header' | 'settings';
}

export function PWAInstallButton({ variant = 'header' }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  if (variant === 'settings') {
    return (
      <>
        <section className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-full bg-emerald-50 dark:bg-emerald-950/60 flex items-center justify-center shrink-0">
                <Smartphone className="w-5 h-5 text-emerald-700 dark:text-emerald-400" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 font-bengali">
                  ফোনে অ্যাপ হিসেবে ইনস্টল করুন
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-bengali">
                  ইন্টারনেট ছাড়াই অফলাইনে দ্রুত অনুশীলন করতে হোম স্ক্রিনে যোগ করুন
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={handleClick}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium transition-colors whitespace-nowrap font-bengali self-start sm:self-auto min-h-[40px]"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isInstallable ? 'অ্যাপ ইনস্টল করুন' : 'ইনস্টল নির্দেশিকা'}</span>
            </button>
          </div>
        </section>

        {showGuide && <InstallGuideModal isIOS={isIOS} onClose={() => setShowGuide(false)} />}
      </>
    );
  }

  // Header button: render when natively installable or on iOS Safari
  if (!isInstallable && !isIOS) {
    return null;
  }

  return (
    <>
      <button
        type="button"
        onClick={handleClick}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium transition-colors whitespace-nowrap font-bengali"
      >
        <Download className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">অ্যাপ ইনস্টল</span>
        <span className="sm:hidden">ইনস্টল</span>
      </button>

      {showGuide && <InstallGuideModal isIOS={isIOS} onClose={() => setShowGuide(false)} />}
    </>
  );
}

function InstallGuideModal({ isIOS, onClose }: { isIOS: boolean; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
      <div className="w-full max-w-sm rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-bold text-slate-900 dark:text-slate-100 font-bengali">
            ফোনে BanglaSkill ইনস্টল করুন
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isIOS ? (
          <ol className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300 font-bengali">
            <li className="flex items-start gap-2">
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">১.</span>
              <span>
                Safari ব্রাউজারের নিচের <Share className="inline w-4 h-4 mx-0.5 -mt-0.5" />{' '}
                <strong>Share</strong> বাটনে ট্যাপ করুন।
              </span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">২.</span>
              <span>
                নিচে স্ক্রল করে <strong>Add to Home Screen</strong> নির্বাচন করে <strong>Add</strong> চাপুন।
              </span>
            </li>
          </ol>
        ) : (
          <ol className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300 font-bengali">
            <li className="flex items-start gap-2">
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">১.</span>
              <span>Chrome / Edge ব্রাউজারের উপরের মেনু (⋮) আইকনে ট্যাপ করুন।</span>
            </li>
            <li className="flex items-start gap-2">
              <span className="font-semibold text-emerald-700 dark:text-emerald-400">২.</span>
              <span>
                <strong>Install app</strong> বা <strong>Add to Home screen</strong> চাপুন।
              </span>
            </li>
          </ol>
        )}

        <button
          type="button"
          onClick={onClose}
          className="w-full py-2.5 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium font-bengali"
        >
          বুঝেছি
        </button>
      </div>
    </div>
  );
}
