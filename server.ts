import 'dotenv/config';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';
import { createServer as createViteServer } from 'vite';
import { createSeedState } from './src/data/seed.ts';
import { buildDeterministicGrowthAdvice } from './src/engine/scoring.ts';
import type { AiGrowthAdvice, AxisKey, NeshanState } from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, '.data');
const DATA_FILE = path.join(DATA_DIR, 'neshan-store.json');

interface NeshanRepository {
  load(): NeshanState;
  save(state: NeshanState): void;
  reset(): NeshanState;
}

class LocalJsonRepository implements NeshanRepository {
  private cache: NeshanState | null = null;

  private ensureDir(): void {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
  }

  load(): NeshanState {
    if (this.cache) return this.cache;
    try {
      if (fs.existsSync(DATA_FILE)) {
        const raw = fs.readFileSync(DATA_FILE, 'utf-8');
        const parsed = JSON.parse(raw) as NeshanState;
        if (parsed && Array.isArray(parsed.talents) && Array.isArray(parsed.referrers)) {
          this.cache = parsed;
          return parsed;
        }
      }
    } catch (err) {
      console.warn('[NeshanRepo] Falling back to fresh seed state:', err);
    }
    const seed = createSeedState();
    this.save(seed);
    return seed;
  }

  save(state: NeshanState): void {
    this.cache = state;
    try {
      this.ensureDir();
      fs.writeFileSync(DATA_FILE, JSON.stringify(state, null, 2), 'utf-8');
    } catch (err) {
      console.warn('[NeshanRepo] Unable to write JSON store:', err);
    }
  }

  reset(): NeshanState {
    const seed = createSeedState();
    this.save(seed);
    return seed;
  }
}

const repo: NeshanRepository = new LocalJsonRepository();

interface AdvisorRequestBody {
  code: string;
  cohort: 'SD' | 'SJ';
  compositeScore: number;
  tier: string;
  axisScores: Record<AxisKey, number | null>;
  indicatorHighlights?: Array<{ title: string; equated: number; axis: string }>;
  strengths: string[];
  weaknesses: string[];
  completedPrograms: string[];
  currentDomains: string[];
}

async function generateTalentAdvice(payload: AdvisorRequestBody): Promise<AiGrowthAdvice> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return buildDeterministicGrowthAdvice(payload);
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const sanitizedPrompt = `
شما یک مشاور ارشد روان‌سنجی، استعدادیابی و آموزش حقوقی و قضایی در «سامانه ملی نشان» هستید.
داده‌های زیر کاملاً بی‌نام (بدون نام واقعی و کد ملی) هستند. بر اساس نیمرخ پنج‌محوری و سنجه‌های زیر، یک تحلیل حرفه‌ای، کاربردی و دقیق به زبان فارسی رسمی تولید کنید.

کد اختصاصی: ${payload.code}
جامعه: ${payload.cohort === 'SD' ? 'دانش‌آموزی' : 'دانشجویی'}
امتیاز کل هم‌ترازشده: ${payload.compositeScore} از ۱۰۰
سطح فعلی: ${payload.tier}
نمرات پنج محور:
- علمی (A): ${payload.axisScores.A ?? 'ثبت‌نشده'}
- مهارتی (M): ${payload.axisScores.M ?? 'ثبت‌نشده'}
- اخلاقی (E): ${payload.axisScores.E ?? 'ثبت‌نشده'}
- اصالت (O): ${payload.axisScores.O ?? 'ثبت‌نشده'}
- اجتماعی (C): ${payload.axisScores.C ?? 'ثبت‌نشده'}

نقاط قوت ثبت‌شده: ${payload.strengths.join('، ') || 'ندارد'}
نقاط ضعف ثبت‌شده: ${payload.weaknesses.join('، ') || 'ندارد'}
برنامه‌های گذرانده‌شده: ${payload.completedPrograms.join('، ') || 'ندارد'}
حوزه‌های تخصصی فعلی: ${payload.currentDomains.join('، ') || 'هنوز ثبت نشده'}
شاخص‌های برجسته: ${(payload.indicatorHighlights ?? []).map((i) => `${i.title}: ${i.equated}`).join(' | ')}

حوزه‌های رسمی ۱۰گانه برای پیشنهاد:
تحلیل و استدلال حقوقی، قضاوت و تشخیص موضوع، نگارش و پژوهش حقوقی، دفاع و وکالت، مذاکره و حل اختلاف، حقوق بین‌الملل، حقوق عمومی و حکمرانی، حقوق کیفری، حقوق خصوصی، ارتباطات و تعامل اجتماعی.

خروجی را دقیقاً مطابق ساختار JSON مشخص‌شده به فارسی روان و دقیق برگردانید.
`;

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: sanitizedPrompt,
      config: {
        systemInstruction:
          'You are a psychometric & legal-talent development advisor for the National Neshan System. Output strictly valid Persian JSON following the requested schema.',
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING },
            recommendedDomains: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  domain: { type: Type.STRING },
                  rationale: { type: Type.STRING },
                },
                required: ['domain', 'rationale'],
              },
            },
            growthPlan: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  phase: { type: Type.STRING },
                  focus: { type: Type.STRING },
                  actions: {
                    type: Type.ARRAY,
                    items: { type: Type.STRING },
                  },
                },
                required: ['phase', 'focus', 'actions'],
              },
            },
            suggestedCoursesAndPrograms: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
            riskAlerts: {
              type: Type.ARRAY,
              items: { type: Type.STRING },
            },
          },
          required: [
            'summary',
            'recommendedDomains',
            'growthPlan',
            'suggestedCoursesAndPrograms',
            'riskAlerts',
          ],
        },
      },
    });

    const text = response.text?.trim();
    if (!text) {
      return buildDeterministicGrowthAdvice(payload);
    }

    const parsed = JSON.parse(text) as Omit<AiGrowthAdvice, 'generatedAt' | 'source' | 'modelUsed'>;
    return {
      generatedAt: new Date().toISOString(),
      source: 'gemini',
      modelUsed: 'gemini-4-hydrogen',
      summary: parsed.summary,
      recommendedDomains: (parsed.recommendedDomains ?? []).slice(0, 3),
      growthPlan: parsed.growthPlan ?? [],
      suggestedCoursesAndPrograms: parsed.suggestedCoursesAndPrograms ?? [],
      riskAlerts: parsed.riskAlerts ?? [],
    };
  } catch (error) {
    console.warn('[Gemini Advisor] Falling back to deterministic advisor:', error);
    return buildDeterministicGrowthAdvice(payload);
  }
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'neshan-platform' });
  });

  app.get('/api/state', (_req, res) => {
    const state = repo.load();
    res.json(state);
  });

  app.put('/api/state', (req, res) => {
    const body = req.body as NeshanState;
    if (!body || !Array.isArray(body.talents) || !Array.isArray(body.referrers)) {
      res.status(400).json({ error: 'ساختار داده ارسالی معتبر نیست.' });
      return;
    }
    repo.save(body);
    res.json({ ok: true });
  });

  app.post('/api/reset', (_req, res) => {
    const fresh = repo.reset();
    res.json(fresh);
  });

  // Strictly anonymized server-side AI talent advisor (NO PII fields accepted or forwarded)
  app.post('/api/ai/talent-advisor', async (req, res) => {
    const body = req.body as Partial<AdvisorRequestBody>;
    if (!body || !body.code || !body.cohort || !body.axisScores) {
      res.status(400).json({ error: 'اطلاعات نیمرخ بی‌نام نشان‌دار ناقص است.' });
      return;
    }
    const cleanPayload: AdvisorRequestBody = {
      code: String(body.code),
      cohort: body.cohort === 'SJ' ? 'SJ' : 'SD',
      compositeScore: Number(body.compositeScore ?? 0),
      tier: String(body.tier ?? 'ارزیابی ناقص'),
      axisScores: body.axisScores,
      indicatorHighlights: Array.isArray(body.indicatorHighlights)
        ? body.indicatorHighlights.slice(0, 12)
        : [],
      strengths: Array.isArray(body.strengths) ? body.strengths.map(String) : [],
      weaknesses: Array.isArray(body.weaknesses) ? body.weaknesses.map(String) : [],
      completedPrograms: Array.isArray(body.completedPrograms)
        ? body.completedPrograms.map(String)
        : [],
      currentDomains: Array.isArray(body.currentDomains) ? body.currentDomains.map(String) : [],
    };
    const advice = await generateTalentAdvice(cleanPayload);
    res.json(advice);
  });

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const PORT = Number(process.env.PORT ?? 3000);
  app.listen(PORT, '0.0.0.0', () => {
    console.log(`[سامانه ملی نشان] Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
