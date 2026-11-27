import { X } from 'lucide-react';

export type LegalModalTopic = 'about' | 'privacy' | 'terms';

interface LegalModalProps {
  topic: LegalModalTopic;
  onClose: () => void;
}

export function LegalModal({ topic, onClose }: LegalModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
      <div className="w-full max-w-lg rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-4 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100 font-bengali">
            {topic === 'about' && 'আমাদের সম্পর্কে — BanglaSkill (SB)'}
            {topic === 'privacy' && 'গোপনীয়তা নীতি (Privacy Policy)'}
            {topic === 'terms' && 'ব্যবহারের শর্তাবলি (Terms of Use)'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3 text-sm text-slate-700 dark:text-slate-300 font-bengali leading-relaxed">
          {topic === 'about' && (
            <>
              <p>
                <strong>BanglaSkill</strong> হলো <strong>SB</strong>-এর একটি আধুনিক বাংলা ভাষা দক্ষতা ও
                টাইপিং মূল্যায়ন প্ল্যাটফর্ম। শিক্ষার্থী, চাকরিপ্রার্থী এবং বাংলা লেখকদের জন্য বাংলা
                টাইপিং গতি, বানান শুদ্ধতা, ব্যাকরণ, শব্দভান্ডার ও সাহিত্যজ্ঞান অনুশীলনের জন্য এটি তৈরি
                করা হয়েছে।
              </p>
              <p>
                অ্যাপটি অনলাইন এবং অফলাইন—উভয় অবস্থাতেই ব্যবহারযোগ্য। আপনি চাইলে আপনার ফোনে অ্যাপ
                হিসেবে ইনস্টল করে ইন্টারনেট ছাড়াই নিয়মিত অনুশীলন করতে পারেন।
              </p>
            </>
          )}

          {topic === 'privacy' && (
            <>
              <p>
                BanglaSkill ব্যবহারকারীর ব্যক্তিগত তথ্যের গোপনীয়তাকে সর্বোচ্চ গুরুত্ব দেয়। সাইন ইন না
                করেই আপনি আপনার ব্রাউজারের লোকাল স্টোরেজে সব অনুশীলন ও ফলাফল সংরক্ষণ করতে পারেন।
              </p>
              <p>
                আপনি যদি Google অ্যাকাউন্ট দিয়ে সাইন ইন করেন, তবে কেবল আপনার নাম, ইমেইল, প্রোফাইল ছবি
                এবং আপনার নিজের পরীক্ষার ফলাফল Firebase Firestore-এ আপনার ব্যক্তিগত অ্যাকাউন্টের অধীনে
                সংরক্ষিত থাকে। সেটিংস থেকে যেকোনো সময় আপনি আপনার সব পরীক্ষার ইতিহাস মুছে ফেলতে পারেন।
              </p>
            </>
          )}

          {topic === 'terms' && (
            <>
              <p>
                BanglaSkill-এর সব কুইজ, টাইপিং অনুশীলন এবং লেখা বিশ্লেষণ শিক্ষামূলক ও দক্ষতা উন্নয়নের
                উদ্দেশ্যে প্রদান করা হয়।
              </p>
              <p>
                বানান ও ব্যাকরণগত পরামর্শগুলো বাংলা একাডেমি প্রমিত বানান রীতি অনুসরণে তৈরি, এবং লেখা
                বিশ্লেষণের ফলাফল প্রাসঙ্গিক পরামর্শ হিসেবে বিবেচনা করা উচিত।
              </p>
            </>
          )}
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-xs font-medium font-bengali"
          >
            বন্ধ করুন
          </button>
        </div>
      </div>
    </div>
  );
}
