import type {
  Difficulty,
  DifficultyFilter,
  KnowledgeCategory,
  Question,
  QuestionFormat,
} from '../types';
import { SPELLING_QUESTIONS } from '../data/spellingQuestions';
import { GRAMMAR_QUESTIONS } from '../data/grammarQuestions';
import { VOCABULARY_QUESTIONS } from '../data/vocabularyQuestions';
import { LITERATURE_QUESTIONS } from '../data/literatureQuestions';

export const DIFFICULTY_LABELS: Record<DifficultyFilter, { bn: string; en: string }> = {
  easy: { bn: 'সহজ', en: 'Easy' },
  medium: { bn: 'মধ্যম', en: 'Medium' },
  hard: { bn: 'কঠিন', en: 'Hard' },
  expert: { bn: 'বিশেষজ্ঞ', en: 'Expert' },
  mixed: { bn: 'মিশ্র', en: 'Mixed' },
};

export const CATEGORY_META: Record<
  KnowledgeCategory,
  {
    titleBn: string;
    titleEn: string;
    descriptionBn: string;
    subTopics: string[];
  }
> = {
  spelling: {
    titleBn: 'বাংলা বানান পরীক্ষা',
    titleEn: 'Bengali Spelling Test',
    descriptionBn:
      'বাংলা একাডেমি প্রমিত বানান রীতি অনুযায়ী শুদ্ধ-অশুদ্ধ শনাক্তকরণ, সঠিক বানান নির্বাচন, শূন্যস্থান পূরণ ও উচ্চতর বানান চ্যালেঞ্জ।',
    subTopics: [
      'সব বিষয়',
      'সঠিক বানান নির্বাচন',
      'শুদ্ধ-অশুদ্ধ শনাক্তকরণ',
      'শূন্যস্থান পূরণ',
      'সাধারণ বানান ভুল',
      'উচ্চতর বানান পরীক্ষা',
      'বিশেষজ্ঞ বানান চ্যালেঞ্জ',
      'ণ-ত্ব ও ষ-ত্ব বিধান',
    ],
  },
  grammar: {
    titleBn: 'বাংলা ব্যাকরণ পরীক্ষা',
    titleEn: 'Bengali Grammar Test',
    descriptionBn:
      'পদ প্রকরণ, কারক ও বিভক্তি, সন্ধি ও সমাস, বচন-লিঙ্গ-পুরুষ, ক্রিয়া ও কাল এবং শুদ্ধ বাক্য গঠন সংক্রান্ত পূর্ণাঙ্গ মূল্যায়ন।',
    subTopics: [
      'সব বিষয়',
      'কারক ও বিভক্তি',
      'সন্ধি ও সমাস',
      'পদ প্রকরণ',
      'বচন, লিঙ্গ ও পুরুষ',
      'ক্রিয়া ও কাল',
      'শুদ্ধ বাক্য নির্বাচন',
      'বাক্য সংশোধন',
    ],
  },
  vocabulary: {
    titleBn: 'বাংলা শব্দভান্ডার',
    titleEn: 'Bengali Vocabulary Test',
    descriptionBn:
      'শব্দের অর্থ, সমার্থক ও বিপরীত শব্দ, এক কথায় প্রকাশ, বাগধারা, প্রবাদ-প্রবচন এবং বাংলা থেকে বাংলা শব্দার্থ পরীক্ষা।',
    subTopics: [
      'সব বিষয়',
      'সমার্থক শব্দ',
      'বিপরীত শব্দ',
      'শব্দের অর্থ',
      'এক কথায় প্রকাশ',
      'বাগধারা',
      'প্রবাদ-প্রবচন',
      'বাংলা থেকে বাংলা শব্দার্থ',
    ],
  },
  literature: {
    titleBn: 'বাংলা সাহিত্য ও ভাষাজ্ঞান',
    titleEn: 'Literature & Language Knowledge',
    descriptionBn:
      'বাংলা সাহিত্যের ইতিহাস, কবি-লেখক পরিচিতি, কালজয়ী রচনা, ১৯৫২-র ভাষা আন্দোলন এবং সাধারণ বাংলা ভাষাতাত্ত্বিক জ্ঞান।',
    subTopics: [
      'সব বিষয়',
      'বাংলা সাহিত্যের ইতিহাস',
      'কবি ও লেখক পরিচিতি',
      'গুরুত্বপূর্ণ রচনা',
      'ভাষা আন্দোলন ও ইতিহাস',
      'সাধারণ বাংলা ভাষাজ্ঞান',
    ],
  },
};

export function getQuestionsByCategory(category: KnowledgeCategory): Question[] {
  switch (category) {
    case 'spelling':
      return SPELLING_QUESTIONS;
    case 'grammar':
      return GRAMMAR_QUESTIONS;
    case 'vocabulary':
      return VOCABULARY_QUESTIONS;
    case 'literature':
      return LITERATURE_QUESTIONS;
  }
}

export function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function selectUniqueQuestions(params: {
  category: KnowledgeCategory;
  difficulty: DifficultyFilter;
  subCategory: string;
  formatFilter: 'all' | QuestionFormat;
  count: number;
}): Question[] {
  const all = getQuestionsByCategory(params.category);

  let pool = all.filter((q) => {
    if (params.subCategory !== 'সব বিষয়' && q.subCategory !== params.subCategory) {
      return false;
    }
    if (params.formatFilter !== 'all' && q.format !== params.formatFilter) {
      return false;
    }
    return true;
  });

  if (pool.length === 0) {
    pool = [...all];
  }

  const seenIds = new Set<string>();
  const picked: Question[] = [];

  const addFromList = (list: Question[]) => {
    for (const q of shuffleArray(list)) {
      if (picked.length >= params.count) break;
      if (!seenIds.has(q.id)) {
        seenIds.add(q.id);
        picked.push(q);
      }
    }
  };

  if (params.difficulty === 'mixed') {
    addFromList(pool);
  } else {
    const exact = pool.filter((q) => q.difficulty === params.difficulty);
    addFromList(exact);

    // If requested count exceeds exact difficulty pool, supplement cleanly without duplicates
    if (picked.length < params.count) {
      const remaining = pool.filter((q) => q.difficulty !== params.difficulty);
      addFromList(remaining);
    }

    // If subCategory filter was too narrow, supplement from full category without duplicates
    if (picked.length < params.count) {
      const fullRemaining = all.filter(
        (q) => params.formatFilter === 'all' || q.format === params.formatFilter
      );
      addFromList(fullRemaining);
    }
  }

  // Shuffle MCQ options for each selected question while keeping text intact
  return picked.map((q) =>
    q.format === 'mcq' && q.options ? { ...q, options: shuffleArray(q.options) } : q
  );
}

export function normalizeBengaliAnswer(value: string): string {
  return value
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[।.,!?;:'"“”‘’()]/g, '')
    .trim();
}

export function isWrittenAnswerCorrect(question: Question, userAnswer: string): boolean {
  const normalizedUser = normalizeBengaliAnswer(userAnswer);
  if (!normalizedUser) return false;
  const candidates = [question.correctAnswer, ...(question.acceptedAnswers ?? [])];
  return candidates.some((c) => normalizeBengaliAnswer(c) === normalizedUser);
}

export function getSkillLevel(percentage: number): { bn: string; en: string } {
  if (percentage >= 90) return { bn: 'বিশেষজ্ঞ', en: 'Expert' };
  if (percentage >= 75) return { bn: 'উন্নত', en: 'Advanced' };
  if (percentage >= 60) return { bn: 'দক্ষ', en: 'Proficient' };
  if (percentage >= 40) return { bn: 'মধ্যম', en: 'Intermediate' };
  return { bn: 'প্রাথমিক', en: 'Beginner' };
}

export function getTypingSkillLevel(wpm: number, accuracy: number): { bn: string; en: string } {
  if (wpm >= 45 && accuracy >= 94) return { bn: 'বিশেষজ্ঞ', en: 'Expert' };
  if (wpm >= 32 && accuracy >= 90) return { bn: 'উন্নত', en: 'Advanced' };
  if (wpm >= 22 && accuracy >= 85) return { bn: 'দক্ষ', en: 'Proficient' };
  if (wpm >= 12) return { bn: 'মধ্যম', en: 'Intermediate' };
  return { bn: 'প্রাথমিক', en: 'Beginner' };
}

export function formatDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDateBn(iso: string): string {
  try {
    return new Intl.DateTimeFormat('bn-BD', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso));
  } catch {
    return iso.slice(0, 10);
  }
}

export function getReadingSizeClass(size: 'base' | 'lg' | 'xl'): string {
  switch (size) {
    case 'xl':
      return 'text-xl leading-relaxed';
    case 'lg':
      return 'text-lg leading-relaxed';
    default:
      return 'text-base leading-relaxed';
  }
}

export const DIFFICULTY_ORDER: Difficulty[] = ['easy', 'medium', 'hard', 'expert'];
