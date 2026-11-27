import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const MAX_TEXT_LENGTH = 12000;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const writingAnalysisSchema = {
  type: Type.OBJECT,
  properties: {
    correctedText: {
      type: Type.STRING,
      description: 'The full Bengali text corrected for clear spelling, grammar, and punctuation errors while preserving the author voice.',
    },
    overallScore: {
      type: Type.INTEGER,
      description: 'Overall Bengali writing quality score from 0 to 100.',
    },
    skillLevel: {
      type: Type.STRING,
      description: 'Short Bengali skill tier label such as প্রাথমিক, মধ্যম, দক্ষ, উন্নত, or বিশেষজ্ঞ.',
    },
    subScores: {
      type: Type.OBJECT,
      properties: {
        spelling: { type: Type.INTEGER, description: 'Score 0-100 for বানান' },
        grammar: { type: Type.INTEGER, description: 'Score 0-100 for ব্যাকরণ' },
        sentenceStructure: { type: Type.INTEGER, description: 'Score 0-100 for বাক্য গঠন' },
        punctuation: { type: Type.INTEGER, description: 'Score 0-100 for বিরামচিহ্ন' },
        naturalness: { type: Type.INTEGER, description: 'Score 0-100 for বাক্যের স্বাভাবিকতা' },
        clarity: { type: Type.INTEGER, description: 'Score 0-100 for লেখার স্পষ্টতা' },
        vocabulary: { type: Type.INTEGER, description: 'Score 0-100 for শব্দভান্ডার' },
      },
      required: [
        'spelling',
        'grammar',
        'sentenceStructure',
        'punctuation',
        'naturalness',
        'clarity',
        'vocabulary',
      ],
    },
    summary: {
      type: Type.STRING,
      description: 'A concise, objective 2-3 sentence summary in Bengali of the writing quality and key areas to improve.',
    },
    issues: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          original: {
            type: Type.STRING,
            description: 'The exact word or short phrase from the original text.',
          },
          suggestion: {
            type: Type.STRING,
            description: 'The recommended replacement or correction.',
          },
          category: {
            type: Type.STRING,
            description:
              'One of: spelling, grammar, structure, repetition, punctuation, naturalness, clarity, vocabulary',
          },
          certainty: {
            type: Type.STRING,
            description:
              'Must be "definite" for clear objective errors, or "contextual_suggestion" when optional, stylistic, or context-dependent.',
          },
          explanation: {
            type: Type.STRING,
            description: 'Brief, accurate explanation in Bengali of why this change is flagged or suggested.',
          },
        },
        required: ['original', 'suggestion', 'category', 'certainty', 'explanation'],
      },
    },
    wordRepetitions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          word: { type: Type.STRING },
          count: { type: Type.INTEGER },
          note: { type: Type.STRING, description: 'Brief note in Bengali about reducing repetition if needed.' },
        },
        required: ['word', 'count', 'note'],
      },
    },
    strengths: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description: '2-3 specific strengths of the Bengali writing in Bengali.',
    },
  },
  required: [
    'correctedText',
    'overallScore',
    'skillLevel',
    'subScores',
    'summary',
    'issues',
    'wordRepetitions',
    'strengths',
  ],
};

function sanitizeAnalysisPayload(raw: Record<string, unknown>, originalText: string) {
  const clampScore = (val: unknown): number => {
    const num = typeof val === 'number' && Number.isFinite(val) ? Math.round(val) : 0;
    return Math.max(0, Math.min(100, num));
  };

  const validCategories = new Set([
    'spelling',
    'grammar',
    'structure',
    'repetition',
    'punctuation',
    'naturalness',
    'clarity',
    'vocabulary',
  ]);

  const rawSub = (raw.subScores && typeof raw.subScores === 'object' ? raw.subScores : {}) as Record<
    string,
    unknown
  >;

  const issues = Array.isArray(raw.issues)
    ? raw.issues
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map((item) => ({
          original: String(item.original ?? '').trim(),
          suggestion: String(item.suggestion ?? '').trim(),
          category: validCategories.has(String(item.category))
            ? String(item.category)
            : 'grammar',
          certainty:
            item.certainty === 'definite' ? 'definite' : 'contextual_suggestion',
          explanation: String(item.explanation ?? '').trim(),
        }))
        .filter((item) => item.original.length > 0 && item.explanation.length > 0)
    : [];

  const wordRepetitions = Array.isArray(raw.wordRepetitions)
    ? raw.wordRepetitions
        .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
        .map((item) => ({
          word: String(item.word ?? '').trim(),
          count: typeof item.count === 'number' && Number.isFinite(item.count) ? Math.max(1, Math.round(item.count)) : 2,
          note: String(item.note ?? '').trim(),
        }))
        .filter((item) => item.word.length > 0)
    : [];

  const strengths = Array.isArray(raw.strengths)
    ? raw.strengths.map((s) => String(s).trim()).filter(Boolean).slice(0, 5)
    : [];

  return {
    originalText,
    correctedText:
      typeof raw.correctedText === 'string' && raw.correctedText.trim().length > 0
        ? raw.correctedText.trim()
        : originalText,
    overallScore: clampScore(raw.overallScore),
    skillLevel:
      typeof raw.skillLevel === 'string' && raw.skillLevel.trim().length > 0
        ? raw.skillLevel.trim()
        : 'মূল্যায়িত',
    subScores: {
      spelling: clampScore(rawSub.spelling),
      grammar: clampScore(rawSub.grammar),
      sentenceStructure: clampScore(rawSub.sentenceStructure),
      punctuation: clampScore(rawSub.punctuation),
      naturalness: clampScore(rawSub.naturalness),
      clarity: clampScore(rawSub.clarity),
      vocabulary: clampScore(rawSub.vocabulary),
    },
    summary: typeof raw.summary === 'string' ? raw.summary.trim() : '',
    issues,
    wordRepetitions,
    strengths,
  };
}

function handleGeminiError(err: unknown, res: Response) {
  const message = err instanceof Error ? err.message : 'Unknown error';
  const lower = message.toLowerCase();

  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return res.status(503).json({
      error:
        'AI বিশ্লেষণ সেবাটি এই মুহূর্তে অনুপলব্ধ (API কী যাচাই করা যায়নি)। আপনি অন্য সব পরীক্ষাগুলো স্বাভাবিকভাবে ব্যবহার করতে পারবেন।',
      code: 'AI_UNAVAILABLE',
    });
  }

  if (lower.includes('resource_exhausted') || lower.includes('429')) {
    return res.status(429).json({
      error:
        'AI বিশ্লেষণের অনুরোধ সীমা সাময়িকভাবে পূর্ণ হয়েছে। অনুগ্রহ করে কিছুক্ষণ পর আবার চেষ্টা করুন।',
      code: 'RATE_LIMITED',
    });
  }

  return res.status(502).json({
    error:
      'AI বিশ্লেষণ সম্পন্ন করা যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন অথবা অন্য পরীক্ষা বিভাগে অনুশীলন চালিয়ে যান।',
    code: 'AI_ANALYSIS_FAILED',
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    const aiReady = Boolean(getGeminiClient());
    res.json({ ok: true, aiConfigured: aiReady });
  });

  app.post('/api/analyze-writing', async (req: Request, res: Response) => {
    const body = req.body as { text?: unknown };
    if (typeof body?.text !== 'string') {
      return res.status(400).json({
        error: 'অনুগ্রহ করে বিশ্লেষণের জন্য বৈধ বাংলা লেখা প্রদান করুন।',
        code: 'INVALID_INPUT',
      });
    }

    const text = body.text.trim();
    if (text.length < 5) {
      return res.status(400).json({
        error: 'বিশ্লেষণের জন্য অন্তত ৫ অক্ষরের বাংলা লেখা লিখুন।',
        code: 'TEXT_TOO_SHORT',
      });
    }
    if (text.length > MAX_TEXT_LENGTH) {
      return res.status(400).json({
        error: `লেখার দৈর্ঘ্য সর্বোচ্চ ${MAX_TEXT_LENGTH} অক্ষরের মধ্যে হতে হবে।`,
        code: 'TEXT_TOO_LONG',
      });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error:
          'AI লেখা বিশ্লেষণ সেবাটি বর্তমানে কনফিগার করা নেই। আপনি টাইপিং, বানান, ব্যাকরণ, শব্দভান্ডার ও সাহিত্য পরীক্ষাগুলো সম্পূর্ণভাবে ব্যবহার করতে পারবেন।',
        code: 'AI_NOT_CONFIGURED',
      });
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `নিচের বাংলা লেখাটি নিখুঁতভাবে বিশ্লেষণ করুন এবং JSON আকারে মূল্যায়ন দিন:\n\n"""\n${text}\n"""`,
        config: {
          systemInstruction: `আপনি একজন প্রখ্যাত বাংলা ভাষাতাত্ত্বিক, সম্পাদক ও প্রুফরিডার। আপনার কাজ হলো প্রদত্ত বাংলা লেখাটি পরীক্ষা করা:
১. বানান ভুল (বাংলা একাডেমি প্রমিত বানান রীতি অনুযায়ী)।
২. ব্যাকরণগত ভুল (কারক, বিভক্তি, ক্রিয়ার কাল, বচন, লিঙ্গ, সন্ধি, সাধু-চলিত মিশ্রণ)।
৩. বাক্য গঠনের সমস্যা ও পদক্রম।
৪. শব্দের পুনরাবৃত্তি।
৫. বিরামচিহ্নের ব্যবহার (দাঁড়ি '।' এর বদলে '.' ব্যবহার করলে বা যতিচিহ্নের ত্রুটি থাকলে)।
৬. বাক্যের স্বাভাবিকতা ও লেখার স্পষ্টতা।
৭. শব্দভান্ডারের মান।

অত্যন্ত গুরুত্বপূর্ণ নির্দেশনা:
- অকারণে সঠিক সাধু বা চলিত বাক্যকে ভুল বলবেন না; লেখক কোন রীতি (সাধু না চলিত) ব্যবহার করছেন তা বুঝে সামঞ্জস্য পরীক্ষা করুন।
- যদি কোনো পরিবর্তন নিশ্চিত ব্যাকরণ বা বানান ভুল হয়, তবে certainty অবশ্যই "definite" দিন।
- যদি কোনো পরিবর্তন প্রসঙ্গের ওপর নির্ভর করে, আঞ্চলিক/শৈলীগত পছন্দ হয়, বা বিকল্প আরও ভালো শোনাতে পারে মাত্র, তবে অবশ্যই certainty "contextual_suggestion" দিন এবং ব্যাখ্যায় স্পষ্ট করুন যে এটি একটি পরামর্শ।
- প্রতিটি "original" যেন মূল লেখায় হুবহু পাওয়া যায় এমন শব্দ বা ছোট অংশ হয়।
- লেখাটি ভালো হলে যথাযথ উচ্চ নম্বর দিন, অযথা নম্বর কাটবেন না।`,
          responseMimeType: 'application/json',
          responseSchema: writingAnalysisSchema,
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        return res.status(502).json({
          error: 'AI থেকে বিশ্লেষণের উত্তর পাওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
          code: 'EMPTY_RESPONSE',
        });
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      return res.json(sanitizeAnalysisPayload(parsed, text));
    } catch (err) {
      console.error('Writing analysis error:', err);
      return handleGeminiError(err, res);
    }
  });

  app.post('/api/evaluate-writing-test', async (req: Request, res: Response) => {
    const body = req.body as {
      text?: unknown;
      promptTitle?: unknown;
      promptInstruction?: unknown;
      taskType?: unknown;
      difficulty?: unknown;
      sourceText?: unknown;
    };

    if (typeof body?.text !== 'string' || typeof body?.promptTitle !== 'string') {
      return res.status(400).json({
        error: 'মূল্যায়নের জন্য প্রয়োজনীয় লেখা ও বিষয় পাওয়া যায়নি।',
        code: 'INVALID_INPUT',
      });
    }

    const text = body.text.trim();
    if (text.length < 10) {
      return res.status(400).json({
        error: 'মূল্যায়নের জন্য অন্তত ১০ অক্ষরের উত্তর লিখুন।',
        code: 'TEXT_TOO_SHORT',
      });
    }
    if (text.length > MAX_TEXT_LENGTH) {
      return res.status(400).json({
        error: `লেখার দৈর্ঘ্য সর্বোচ্চ ${MAX_TEXT_LENGTH} অক্ষরের মধ্যে হতে হবে।`,
        code: 'TEXT_TOO_LONG',
      });
    }

    const ai = getGeminiClient();
    if (!ai) {
      return res.status(503).json({
        error:
          'AI রচনা মূল্যায়ন সেবাটি বর্তমানে অনুপলব্ধ। আপনি টাইপিং, বানান, ব্যাকরণ, শব্দভান্ডার ও সাহিত্য পরীক্ষাগুলো স্বাভাবিকভাবে ব্যবহার করতে পারবেন।',
        code: 'AI_NOT_CONFIGURED',
      });
    }

    const promptTitle = String(body.promptTitle).slice(0, 300);
    const promptInstruction = String(body.promptInstruction ?? '').slice(0, 1000);
    const taskType = String(body.taskType ?? 'paragraph').slice(0, 50);
    const difficulty = String(body.difficulty ?? 'medium').slice(0, 20);
    const sourceText =
      typeof body.sourceText === 'string' ? body.sourceText.slice(0, 3000) : '';

    try {
      const evaluationPrompt = [
        `কাজের ধরন: ${taskType}`,
        `কঠিন্যের স্তর: ${difficulty}`,
        `বিষয়: ${promptTitle}`,
        `নির্দেশনা: ${promptInstruction}`,
        sourceText ? `প্রদত্ত মূল/ত্রুটিযুক্ত পাঠ্য:\n${sourceText}` : '',
        `পরীক্ষার্থীর লেখা:\n"""\n${text}\n"""`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: evaluationPrompt,
        config: {
          systemInstruction: `আপনি একজন অভিজ্ঞ বাংলা ভাষা ও সাহিত্য পরীক্ষক। প্রদত্ত নির্দেশনা ও কঠিন্যের স্তর অনুযায়ী পরীক্ষার্থীর বাংলা লেখা মূল্যায়ন করুন।
- বিষয়বস্তুর প্রাসঙ্গিকতা, বানান, ব্যাকরণ, বাক্য গঠন, বিরামচিহ্ন, স্বাভাবিকতা, স্পষ্টতা এবং শব্দভান্ডার আলাদাভাবে যাচাই করুন।
- যদি কাজটি 'text-correction' হয়, তবে পরীক্ষার্থী মূল পাঠ্যের ভুলগুলো কতটা সঠিকভাবে সংশোধন করতে পেরেছেন তা বিবেচনা করে নম্বর দিন।
- যদি কাজটি 'sentence-formation' হয়, তবে প্রদত্ত শব্দগুলো দিয়ে অর্থবহ, শুদ্ধ ও স্বাভাবিক বাংলা বাক্য তৈরি হয়েছে কি না তা যাচাই করুন।
- নিশ্চিত ভুলগুলোর জন্য certainty: "definite" এবং প্রসঙ্গ-নির্ভর বা শৈলীগত পরামর্শের জন্য certainty: "contextual_suggestion" ব্যবহার করুন।
- সকল ব্যাখ্যা ও সারসংক্ষেপ স্পষ্ট, গঠনমূলক বাংলায় লিখুন।`,
          responseMimeType: 'application/json',
          responseSchema: writingAnalysisSchema,
        },
      });

      const rawText = response.text?.trim();
      if (!rawText) {
        return res.status(502).json({
          error: 'AI মূল্যায়ন উত্তর পাওয়া যায়নি। অনুগ্রহ করে আবার চেষ্টা করুন।',
          code: 'EMPTY_RESPONSE',
        });
      }

      const parsed = JSON.parse(rawText) as Record<string, unknown>;
      return res.json(sanitizeAnalysisPayload(parsed, text));
    } catch (err) {
      console.error('Writing evaluation error:', err);
      return handleGeminiError(err, res);
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      const indexPath = path.join(distDir, 'index.html');
      if (fs.existsSync(indexPath)) {
        res.sendFile(indexPath);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`BanglaSkill server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start BanglaSkill server:', err);
  process.exit(1);
});
