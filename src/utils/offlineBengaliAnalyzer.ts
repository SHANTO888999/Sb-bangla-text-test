import type { WordRepetition, WritingAnalysisResult, WritingIssue } from '../types';

const COMMON_SPELLING_CORRECTIONS: Array<{
  wrong: string;
  correct: string;
  explanation: string;
}> = [
  { wrong: 'ভূল', correct: 'ভুল', explanation: 'বাংলা একাডেমি প্রমিত বানান অনুযায়ী "ভুল" হ্রস্ব উ-কার দিয়ে লেখা হয়।' },
  { wrong: 'পুরষ্কার', correct: 'পুরস্কার', explanation: 'সঠিক বানান "পুরস্কার" (স-কার), "ষ"-কার নয়।' },
  { wrong: 'আবিস্কার', correct: 'আবিষ্কার', explanation: 'ই-কারের পর "ষ্ক" যুক্ত হয়ে সঠিক বানান হয় "আবিষ্কার"।' },
  { wrong: 'পরিক্ষা', correct: 'পরীক্ষা', explanation: 'সঠিক প্রমিত বানান "পরীক্ষা" (দীর্ঘ ঈ-কার)।' },
  { wrong: 'কারন', correct: 'কারণ', explanation: 'ণ-ত্ব বিধান অনুযায়ী র-এর পরে মূর্ধন্য "ণ" বসে — সঠিক বানান "কারণ"।' },
  { wrong: 'প্রান', correct: 'প্রাণ', explanation: 'ণ-ত্ব বিধান অনুযায়ী প্র-এর পর মূর্ধন্য "ণ" বসে — সঠিক বানান "প্রাণ"।' },
  { wrong: 'ভীড়', correct: 'ভিড়', explanation: 'সঠিক প্রমিত বানান "ভিড়" (হ্রস্ব ই-কার)।' },
  { wrong: 'পুষ্পাঞ্জলী', correct: 'পুষ্পাঞ্জলি', explanation: 'অঞ্জলি-যুক্ত শব্দে হ্রস্ব ই-কার হয় — সঠিক বানান "পুষ্পাঞ্জলি"।' },
  { wrong: 'শহীদ', correct: 'শহিদ', explanation: 'বাংলা একাডেমি প্রমিত রীতি অনুযায়ী বিদেশি শব্দে হ্রস্ব ই-কার ("শহিদ") ব্যবহৃত হয়।' },
  { wrong: 'ফেব্রুয়ারী', correct: 'ফেব্রুয়ারি', explanation: 'মাস ও বিদেশি শব্দের প্রমিত বানানে হ্রস্ব ই-কার ("ফেব্রুয়ারি") হয়।' },
  { wrong: 'জানুয়ারী', correct: 'জানুয়ারি', explanation: 'প্রমিত বাংলা বানানে বিদেশি মাসে হ্রস্ব ই-কার ("জানুয়ারি") ব্যবহার করা হয়।' },
  { wrong: 'ইতিমধ্যে', correct: 'ইতোমধ্যে', explanation: 'প্রমিত বাংলা একাডেমি রীতি অনুযায়ী শুদ্ধ রূপ "ইতোমধ্যে"।' },
  { wrong: 'অধ্যায়ন', correct: 'অধ্যয়ন', explanation: 'সঠিক বানান "অধ্যয়ন", এখানে আ-কার হয় না।' },
  { wrong: 'মুহুর্ত', correct: 'মুহূর্ত', explanation: 'দ্বিতীয় অক্ষরে দীর্ঘ ঊ-কার বসে — সঠিক বানান "মুহূর্ত"।' },
  { wrong: 'মূহুর্ত', correct: 'মুহূর্ত', explanation: 'সঠিক বানান "মুহূর্ত" (প্রথমে হ্রস্ব উ-কার, পরে দীর্ঘ ঊ-কার)।' },
  { wrong: 'কিংবদন্তী', correct: 'কিংবদন্তি', explanation: 'সঠিক প্রমিত বানান "কিংবদন্তি" (হ্রস্ব ই-কার)।' },
  { wrong: 'জ্বালানী', correct: 'জ্বালানি', explanation: 'সঠিক প্রমিত বানান "জ্বালানি" (হ্রস্ব ই-কার)।' },
  { wrong: 'নিরিহ', correct: 'নিরীহ', explanation: 'সঠিক বানান "নিরীহ" (দীর্ঘ ঈ-কার)।' },
  { wrong: 'লজ্জাষ্কর', correct: 'লজ্জাকর', explanation: 'শুদ্ধ প্রমিত রূপ হলো "লজ্জাকর"।' },
  { wrong: 'সাস্থ্য', correct: 'স্বাস্থ্য', explanation: 'স্ব-বর্ণ (স+ব-ফলা) ও স্থ্য-সহ সঠিক বানান "স্বাস্থ্য"।' },
  { wrong: 'বৈশিষ্ট', correct: 'বৈশিষ্ট্য', explanation: 'সঠিক বানান "বৈশিষ্ট্য" (শেষে য-ফলা যুক্ত)।' },
  { wrong: 'উপরোক্ত', correct: 'উপরিউক্ত', explanation: 'শুদ্ধ সন্ধিজাত প্রমিত রূপ "উপরিউক্ত"।' },
  { wrong: 'দরিদ্রতা', correct: 'দারিদ্র্য', explanation: 'সঠিক বিশেষ্য রূপ "দারিদ্র্য" অথবা "দরিদ্র অবস্থা"।' },
  { wrong: 'স্বরস্বতী', correct: 'সরস্বতী', explanation: 'প্রথম বর্ণে ব-ফলা হয় না — সঠিক বানান "সরস্বতী"।' },
  { wrong: 'সমিচীন', correct: 'সমীচীন', explanation: 'উভয় স্বরেই দীর্ঘ ঈ-কার বসে — সঠিক বানান "সমীচীন"।' },
  { wrong: 'কথাটি', correct: 'কথাটি', explanation: '' },
  { wrong: 'সন্মান', correct: 'সম্মান', explanation: 'ম-এ ম-ফলা হবে — সঠিক বানান "সম্মান"।' },
  { wrong: 'সম্বর্ধনা', correct: 'সংবর্ধনা', explanation: 'সঠিক বানান "সংবর্ধনা"।' },
  { wrong: 'বিদ্বান', correct: 'বিদ্বান', explanation: '' },
  { wrong: 'গীতাঞ্জলী', correct: 'গীতাঞ্জলি', explanation: 'অঞ্জলি-যুক্ত শব্দে হ্রস্ব ই-কার হয় — সঠিক বানান "গীতাঞ্জলি"।' },
  { wrong: 'শশুর', correct: 'শ্বশুর', explanation: 'সঠিক বানান "শ্বশুর" (শ-এ ব-ফলা)।' },
  { wrong: 'পৈত্রিক', correct: 'পৈতৃক', explanation: 'সঠিক বানান "পৈতৃক" (ঋ-কার দিয়ে)।' },
  { wrong: 'দুর্বলতা', correct: 'দুর্বলতা', explanation: '' },
  { wrong: 'দূর্ভাগ্য', correct: 'দুর্ভাগ্য', explanation: '"দুঃ/দুর" উপসর্গে হ্রস্ব উ-কার বসে — সঠিক বানান "দুর্ভাগ্য"।' },
  { wrong: 'দূর্ঘটনা', correct: 'দুর্ঘটনা', explanation: '"দুর্" উপসর্গে হ্রস্ব উ-কার বসে — সঠিক বানান "দুর্ঘটনা"।' },
  { wrong: 'নূপুর', correct: 'নূপুর', explanation: '' },
  { wrong: 'নুপুর', correct: 'নূপুর', explanation: 'প্রথমে দীর্ঘ ঊ-কার বসে — সঠিক বানান "নূপুর"।' },
  { wrong: 'ভবিষৎ', correct: 'ভবিষ্যৎ', explanation: 'সঠিক বানান "ভবিষ্যৎ" (য-ফলা ও ৎ)।' },
  { wrong: 'আকাংখা', correct: 'আকাঙ্ক্ষা', explanation: 'সঠিক প্রমিত বানান "আকাঙ্ক্ষা"।' },
  { wrong: 'আকাঙ্খা', correct: 'আকাঙ্ক্ষা', explanation: 'যুক্তাক্ষর "ঙ্ক্ষ" ব্যবহৃত হয় — সঠিক বানান "আকাঙ্ক্ষা"।' },
  { wrong: 'অপরাহ্ন', correct: 'অপরাহ্ণ', explanation: 'সঠিক প্রমিত বানান "অপরাহ্ণ" (হ-এ ণ)।' },
  { wrong: 'সায়াহ্ন', correct: 'সায়াহ্ণ', explanation: 'সঠিক প্রমিত বানান "সায়াহ্ণ" (হ-এ ণ)।' },
  { wrong: 'গৃহস্থ', correct: 'গৃহস্থ', explanation: '' },
  { wrong: 'শান্তনা', correct: 'সান্ত্বনা', explanation: 'সঠিক বানান "সান্ত্বনা" (দন্ত্য স ও ন্ত্ব)।' },
  { wrong: 'পান্থশালা', correct: 'পান্থশালা', explanation: '' },
].filter((item) => item.explanation.length > 0);

const SADHU_MARKERS = [
  'গিয়াছিলাম',
  'গিয়াছে',
  'করিয়াছি',
  'করিয়াছেন',
  'করিয়া',
  'দিয়াছেন',
  'দিয়াছে',
  'থাকিয়া',
  'আসিয়া',
  'হইয়াছে',
  'তাহাদের',
  'তাহারা',
  'ইহা',
  'সহিত',
  'আমাদিগকে',
  'সকল বন্ধুগণদের',
];

const CHOLITO_MARKERS = [
  'যাচ্ছিল',
  'করছি',
  'করি',
  'বলেছি',
  'গিয়েছে',
  'দিয়েছে',
  'তাদের',
  'তারা',
  'এটা',
  'সাথে',
  'সঙ্গে',
  'ভুলব',
  'পেলাম',
  'কিনলাম',
  'ছিল',
];

const STOP_WORDS = new Set([
  'এবং',
  'ও',
  'আর',
  'তবে',
  'কিন্তু',
  'যে',
  'এই',
  'সেই',
  'তার',
  'তাদের',
  'আমার',
  'আমাদের',
  'আমি',
  'আমরা',
  'তুমি',
  'হয়',
  'হয়ে',
  'করা',
  'করে',
  'থেকে',
  'জন্য',
  'দিয়ে',
  'নিয়ে',
  'মধ্যে',
  'একটি',
  'কোনো',
  'না',
  'বা',
]);

export function analyzeBengaliOffline(rawText: string): WritingAnalysisResult {
  const text = rawText.trim();
  let corrected = text;
  const issues: WritingIssue[] = [];
  const seenIssues = new Set<string>();

  // 1. Check common spelling mistakes
  for (const rule of COMMON_SPELLING_CORRECTIONS) {
    if (text.includes(rule.wrong) && !seenIssues.has(rule.wrong)) {
      seenIssues.add(rule.wrong);
      issues.push({
        original: rule.wrong,
        suggestion: rule.correct,
        category: 'spelling',
        certainty: 'definite',
        explanation: rule.explanation,
      });
      corrected = corrected.split(rule.wrong).join(rule.correct);
    }
  }

  // 2. Check English period used instead of Bengali Dari (।)
  if (/[\u0980-\u09FF]\.(?=\s|$)/.test(text)) {
    const match = text.match(/[\u0980-\u09FF]+\./);
    issues.push({
      original: match ? match[0] : '.',
      suggestion: match ? match[0].replace(/\.$/, '।') : '।',
      category: 'punctuation',
      certainty: 'definite',
      explanation: 'বাংলা বাক্যের শেষে ইংরেজি ফুল-স্টপ (.) এর পরিবর্তে দাঁড়ি (।) ব্যবহার করা উচিত।',
    });
    corrected = corrected.replace(/([\u0980-\u09FF])\.(?=\s|$)/g, '$1।');
  }

  // 3. Check double spaces
  if (/ {2,}/.test(text)) {
    issues.push({
      original: '  ',
      suggestion: ' ',
      category: 'punctuation',
      certainty: 'definite',
      explanation: 'শব্দের মাঝে একাধিক স্পেস না রেখে একটি স্পেস ব্যবহার করুন।',
    });
    corrected = corrected.replace(/ {2,}/g, ' ');
  }

  // 4. Check Sadhu / Cholito mixing
  const foundSadhu = SADHU_MARKERS.filter((w) => text.includes(w));
  const foundCholito = CHOLITO_MARKERS.filter((w) => text.includes(w));
  if (foundSadhu.length > 0 && foundCholito.length > 0) {
    issues.push({
      original: foundSadhu[0],
      suggestion: 'চলিত রীতির রূপ ব্যবহার করুন',
      category: 'grammar',
      certainty: 'contextual_suggestion',
      explanation: `একই লেখায় সাধু ("${foundSadhu[0]}") এবং চলিত ("${foundCholito[0]}") রীতির মিশ্রণ দেখা যাচ্ছে। যেকোনো একটি রীতি বজায় রাখুন।`,
    });
  }

  // 5. Word repetitions
  const tokens = text
    .replace(/[।,.;!?'"()[\]{}—-]/g, ' ')
    .split(/\s+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));

  const counts = new Map<string, number>();
  for (const token of tokens) {
    counts.set(token, (counts.get(token) ?? 0) + 1);
  }

  const wordRepetitions: WordRepetition[] = [];
  for (const [word, count] of counts.entries()) {
    if (count >= 3) {
      wordRepetitions.push({
        word,
        count,
        note: `"${word}" শব্দটি ${count} বার ব্যবহৃত হয়েছে; বৈচিত্র্যের জন্য প্রতিশব্দ বিবেচনা করতে পারেন।`,
      });
    }
  }
  wordRepetitions.sort((a, b) => b.count - a.count);

  const totalWords = Math.max(1, text.split(/\s+/).length);
  const definiteCount = issues.filter((i) => i.certainty === 'definite').length;
  const suggestionCount = issues.filter((i) => i.certainty === 'contextual_suggestion').length;

  const spellingScore = Math.max(
    45,
    100 - issues.filter((i) => i.category === 'spelling').length * 10
  );
  const punctuationScore = Math.max(
    55,
    100 - issues.filter((i) => i.category === 'punctuation').length * 15
  );
  const grammarScore = Math.max(60, 100 - (foundSadhu.length > 0 && foundCholito.length > 0 ? 18 : 0));
  const vocabularyScore = Math.max(60, 92 - wordRepetitions.length * 6);
  const clarityScore = totalWords >= 15 ? 84 : 72;
  const structureScore = text.includes('।') ? 85 : 70;
  const naturalnessScore = Math.max(60, 88 - suggestionCount * 8);

  const overallScore = Math.round(
    (spellingScore +
      grammarScore +
      structureScore +
      punctuationScore +
      naturalnessScore +
      clarityScore +
      vocabularyScore) /
      7
  );

  const skillLevel =
    overallScore >= 90
      ? 'উন্নত (অফলাইন যাচাই)'
      : overallScore >= 75
        ? 'দক্ষ (অফলাইন যাচাই)'
        : overallScore >= 60
          ? 'মধ্যম (অফলাইন যাচাই)'
          : 'অনুশীলন প্রয়োজন';

  const strengths: string[] = [];
  if (issues.filter((i) => i.category === 'spelling').length === 0) {
    strengths.push('সাধারণ প্রমিত বাংলা বানানের ব্যবহার পরিচ্ছন্ন রয়েছে।');
  }
  if (text.includes('।')) {
    strengths.push('বাক্যের শেষে বাংলা দাঁড়ি (।) ব্যবহৃত হয়েছে।');
  }
  if (totalWords >= 20) {
    strengths.push('বিষয়বস্তু উপস্থাপনে পর্যাপ্ত বাক্য ও শব্দের বিস্তার রয়েছে।');
  }
  if (strengths.length === 0) {
    strengths.push('লেখাটি পরিষ্কারভাবে উপস্থাপন করার চেষ্টা করা হয়েছে।');
  }

  const summary =
    definiteCount === 0 && suggestionCount === 0
      ? 'অফলাইন নিয়মভিত্তিক পরীক্ষায় বড় কোনো বানান বা বিরামচিহ্নের ত্রুটি পাওয়া যায়নি। গভীর বাক্য-সংশোধনের জন্য অনলাইনে AI বিশ্লেষণ ব্যবহার করতে পারেন।'
      : `অফলাইন নিয়মভিত্তিক পরীক্ষায় ${definiteCount}টি নিশ্চিত বানান/বিরামচিহ্ন ত্রুটি এবং ${suggestionCount}টি ভাষাগত পরামর্শ শনাক্ত হয়েছে। অনলাইনে যুক্ত হয়ে আরও গভীর বিশ্লেষণ পেতে পারেন।`;

  return {
    originalText: text,
    correctedText: corrected,
    overallScore,
    skillLevel,
    subScores: {
      spelling: spellingScore,
      grammar: grammarScore,
      sentenceStructure: structureScore,
      punctuation: punctuationScore,
      naturalness: naturalnessScore,
      clarity: clarityScore,
      vocabulary: vocabularyScore,
    },
    summary,
    issues,
    wordRepetitions: wordRepetitions.slice(0, 8),
    strengths,
  };
}
