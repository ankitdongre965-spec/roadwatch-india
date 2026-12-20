import 'dotenv/config';
import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const isProd = process.env.NODE_ENV === 'production';

const INDIA_BOUNDS = {
  south: 6.5,
  north: 37.5,
  west: 68.0,
  east: 97.5,
};

const ALLOWED_IMAGE_MIMES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_BASE64_BYTES = 8 * 1024 * 1024; // ~8 MB raw base64 guard

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const ROAD_DAMAGE_SCHEMA = {
  type: 'object',
  properties: {
    roadVisible: {
      type: 'boolean',
      description: 'True ONLY if an already-built paved/asphalt/concrete road used for daily traffic is clearly visible in the image.',
    },
    roadStatus: {
      type: 'string',
      enum: ['existing_daily_road', 'unbuilt_or_construction', 'no_road'],
      description: 'Classifies whether the frame shows an existing built road used daily, an unbuilt/new construction site, or non-road land.',
    },
    dailyUsePriority: {
      type: 'string',
      enum: ['high', 'medium', 'low'],
      description: 'Estimated daily traffic priority: high for main arterials/highways/market streets, medium for residential commuter roads, low for minor/unclear lanes.',
    },
    surfaceQuality: {
      type: 'string',
      enum: ['good', 'fair', 'damaged', 'unclear'],
      description: 'Overall surface condition assessment for existing built roads only.',
    },
    imageSummary: {
      type: 'string',
      description: 'Concise 1-2 sentence assessment of what is visible and whether an already-built daily-use road is present.',
    },
    resolutionNote: {
      type: 'string',
      description: 'Brief note on satellite zoom/clarity limits (e.g., shadows, trees, low resolution).',
    },
    findings: {
      type: 'array',
      description: 'List of detected visible damages on ALREADY-BUILT roads used daily. MUST be empty if roadStatus is not existing_daily_road.',
      items: {
        type: 'object',
        properties: {
          title: {
            type: 'string',
            description: 'Short title (3-100 chars), e.g., Suspected Pothole Cluster.',
          },
          category: {
            type: 'string',
            enum: ['pothole', 'cracking', 'flooding', 'debris', 'manhole', 'other'],
          },
          severity: {
            type: 'string',
            enum: ['low', 'moderate', 'high', 'critical'],
          },
          confidence: {
            type: 'string',
            enum: ['low', 'medium', 'high'],
          },
          description: {
            type: 'string',
            description: 'Detailed visible evidence (size estimate, lane position, water pooling, surface wear).',
          },
          locationHint: {
            type: 'string',
            description: 'Relative position in the image frame, e.g., Center northbound lane near junction.',
          },
        },
        required: [
          'title',
          'category',
          'severity',
          'confidence',
          'description',
          'locationHint',
        ],
      },
    },
  },
  required: [
    'roadVisible',
    'roadStatus',
    'dailyUsePriority',
    'surfaceQuality',
    'imageSummary',
    'resolutionNote',
    'findings',
  ],
};

const SYSTEM_INSTRUCTION = `You are a civil road-surface inspection analyst specializing in Indian highways, arterials, and city/town streets used on a daily basis.
Inspect the provided aerial/satellite or street-level road image objectively.
Strict Rules:
- ONLY inspect ALREADY-BUILT, existing paved/asphalt/concrete roads used for daily commuter or local traffic.
- IGNORE empty land, farmland, forests, open plots, rooftops, rivers, or unbuilt/new road construction sites. If no existing built road is clearly visible, set roadVisible to false, roadStatus to "no_road" or "unbuilt_or_construction", surfaceQuality to "unclear", and return an EMPTY findings array.
- Only report damage or hazards with visible evidence on the built road surface. Never invent hazards if the surface looks clear, obstructed, or too blurry.
- Prioritize everyday high-use road hazards: large potholes/patches, severe cracking or washouts on active lanes, standing rainwater/flooding across lanes, debris/blockages on active streets, or recessed utility covers.
- Mark confidence honestly ("low", "medium", or "high") and keep descriptions concise and actionable for daily municipal repair crews in India.`;

function isWithinIndia(lat: number, lng: number): boolean {
  return (
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= INDIA_BOUNDS.south &&
    lat <= INDIA_BOUNDS.north &&
    lng >= INDIA_BOUNDS.west &&
    lng <= INDIA_BOUNDS.east
  );
}

const ROAD_ANALYSIS_MODELS: ReadonlyArray<{
  id: string;
  thinkingLevel: 'minimal' | 'low';
}> = [
  { id: 'gemini-helium', thinkingLevel: 'low' },
  { id: 'gemini-3.5-flash-lite', thinkingLevel: 'minimal' },
  { id: 'gemini-4-hydrogen', thinkingLevel: 'low' },
];

const DEFAULT_RATE_LIMIT_COOLDOWN_MS = 60 * 1000;
const MAX_RATE_LIMIT_COOLDOWN_MS = 6 * 60 * 60 * 1000;
const modelCooldownUntil = new Map<string, number>();

type ErrorSource = 'maps' | 'gemini' | 'validation' | 'server';

function getApiErrorStatus(err: unknown): number {
  if (err && typeof err === 'object') {
    const status = (err as { status?: unknown }).status;
    if (typeof status === 'number' && status >= 400 && status <= 599) return status;
  }
  const message = getApiErrorMessage(err);
  if (/\b429\b|RESOURCE_EXHAUSTED|Rate limit exceeded/i.test(message)) return 429;
  return 500;
}

function getApiErrorMessage(err: unknown): string {
  if (err instanceof Error && err.message) return err.message;
  return 'Upstream analysis service returned an unexpected error.';
}

function getApiErrorSource(err: unknown): ErrorSource {
  if (err && typeof err === 'object') {
    const source = (err as { errorSource?: unknown }).errorSource;
    if (source === 'maps' || source === 'gemini' || source === 'validation' || source === 'server') {
      return source;
    }
  }
  return 'gemini';
}

function isRateLimitError(err: unknown): boolean {
  const status = getApiErrorStatus(err);
  if (status === 429) return true;
  return /RESOURCE_EXHAUSTED|Rate limit exceeded|quota/i.test(getApiErrorMessage(err));
}

function parseRetryCooldownMs(message: string): number {
  const match = message.match(/retry in\s+(?:(\d+)h)?\s*(?:(\d+)m)?\s*(?:(\d+)s)?/i);
  if (match && (match[1] || match[2] || match[3])) {
    const hours = Number(match[1] || 0);
    const minutes = Number(match[2] || 0);
    const seconds = Number(match[3] || 0);
    const totalMs = (hours * 3600 + minutes * 60 + seconds) * 1000;
    if (totalMs > 0) {
      return Math.min(totalMs, MAX_RATE_LIMIT_COOLDOWN_MS);
    }
  }
  if (/per day|free tier/i.test(message)) {
    return 60 * 60 * 1000;
  }
  return DEFAULT_RATE_LIMIT_COOLDOWN_MS;
}

function getOrderedModels(): ReadonlyArray<{ id: string; thinkingLevel: 'minimal' | 'low' }> {
  const now = Date.now();
  const available = ROAD_ANALYSIS_MODELS.filter(
    (m) => (modelCooldownUntil.get(m.id) ?? 0) <= now
  );
  if (available.length > 0) return available;

  // All models are currently in cooldown; retry the one expiring soonest so
  // tier upgrades or reset windows recover automatically.
  return [...ROAD_ANALYSIS_MODELS].sort(
    (a, b) => (modelCooldownUntil.get(a.id) ?? 0) - (modelCooldownUntil.get(b.id) ?? 0)
  );
}

async function runGeminiRoadAnalysis(
  base64Data: string,
  mimeType: string,
  contextNote: string
): Promise<{ analysis: Record<string, unknown>; modelUsed: string }> {
  if (!process.env.GEMINI_API_KEY) {
    const err = new Error('GEMINI_API_KEY is not configured in server secrets.') as Error & {
      status?: number;
      errorSource?: ErrorSource;
    };
    err.status = 500;
    err.errorSource = 'server';
    throw err;
  }

  const candidates = getOrderedModels();
  let lastRateLimitError: unknown = null;

  for (const modelConfig of candidates) {
    try {
      const interaction = await ai.interactions.create({
        model: modelConfig.id,
        system_instruction: SYSTEM_INSTRUCTION,
        input: [
          {
            type: 'image',
            mime_type: mimeType,
            data: base64Data,
          },
          {
            type: 'text',
            text: `Analyze this road image for visible surface damage or hazards. ${contextNote}`,
          },
        ],
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema: ROAD_DAMAGE_SCHEMA,
        },
        generation_config: {
          thinking_level: modelConfig.thinkingLevel,
        },
        store: false,
      });

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        throw new Error('Model returned an empty analysis result.');
      }

      modelCooldownUntil.delete(modelConfig.id);
      return {
        analysis: JSON.parse(rawText) as Record<string, unknown>,
        modelUsed: modelConfig.id,
      };
    } catch (err) {
      if (isRateLimitError(err)) {
        const message = getApiErrorMessage(err);
        modelCooldownUntil.set(modelConfig.id, Date.now() + parseRetryCooldownMs(message));
        lastRateLimitError = err;
        console.warn(
          `[Gemini] Rate limit hit on ${modelConfig.id}; trying next fallback model.`
        );
        continue;
      }

      const tagged = (err instanceof Error ? err : new Error(getApiErrorMessage(err))) as Error & {
        status?: number;
        errorSource?: ErrorSource;
      };
      if (!tagged.status) tagged.status = getApiErrorStatus(err);
      tagged.errorSource = 'gemini';
      throw tagged;
    }
  }

  const fallbackMessage = lastRateLimitError
    ? `AI analysis rate limit reached across available models (${ROAD_ANALYSIS_MODELS.map((m) => m.id).join(', ')}). ${getApiErrorMessage(lastRateLimitError)}`
    : 'AI analysis is temporarily unavailable due to rate limits. Please try again later or upgrade your API tier.';
  const rateLimitErr = new Error(fallbackMessage) as Error & {
    status?: number;
    errorSource?: ErrorSource;
  };
  rateLimitErr.status = 429;
  rateLimitErr.errorSource = 'gemini';
  throw rateLimitErr;
}

async function createApp() {
  const app = express();
  app.use(express.json({ limit: '12mb' }));

  // Analyze uploaded satellite screenshot or street/dashcam road photo
  app.post('/api/analyze-road', async (req, res) => {
    try {
      const { imageBase64, mimeType, lat, lng, sourceLabel } = req.body ?? {};

      if (typeof imageBase64 !== 'string' || imageBase64.length < 100) {
        res.status(400).json({ error: 'Please attach a valid road or satellite image.' });
        return;
      }
      if (imageBase64.length > MAX_BASE64_BYTES) {
        res.status(413).json({ error: 'Image is too large. Please upload an image under 6 MB.' });
        return;
      }
      if (typeof mimeType !== 'string' || !ALLOWED_IMAGE_MIMES.has(mimeType)) {
        res.status(400).json({ error: 'Unsupported image format. Use JPEG, PNG, or WebP.' });
        return;
      }

      const cleanBase64 = imageBase64.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
      const hasCoords =
        typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng);

      if (hasCoords && !isWithinIndia(lat, lng)) {
        res.status(400).json({
          error: 'Coordinates must be inside India (6.5°–37.5° N, 68.0°–97.5° E).',
        });
        return;
      }

      const contextNote = hasCoords
        ? `Image source: ${typeof sourceLabel === 'string' ? sourceLabel.slice(0, 60) : 'uploaded photo'}. Location: ${lat.toFixed(5)}, ${lng.toFixed(5)} (India).`
        : `Image source: ${typeof sourceLabel === 'string' ? sourceLabel.slice(0, 60) : 'uploaded road photo'} (India).`;

      const { analysis, modelUsed } = await runGeminiRoadAnalysis(
        cleanBase64,
        mimeType,
        contextNote
      );
      res.json({
        source: 'upload',
        modelUsed,
        analysis,
      });
    } catch (err) {
      const status = getApiErrorStatus(err);
      const message = getApiErrorMessage(err);
      res.status(status).json({ error: message, errorSource: getApiErrorSource(err) });
    }
  });

  // Fetch live high-zoom satellite frame from Maps Static API (not stored/cached) and inspect via Gemini
  app.post('/api/scan-satellite', async (req, res) => {
    try {
      const { lat, lng, zoom } = req.body ?? {};
      if (typeof lat !== 'number' || typeof lng !== 'number' || !isWithinIndia(lat, lng)) {
        res.status(400).json({
          error: 'Please choose a coordinate inside India (6.5°–37.5° N, 68.0°–97.5° E).',
        });
        return;
      }

      const mapsKey = process.env.VITE_GOOGLE_MAPS_API_KEY;
      if (!mapsKey) {
        res.status(503).json({
          error: 'Maps Static API key is not configured on the server. Upload a satellite screenshot instead.',
        });
        return;
      }

      const safeZoom =
        typeof zoom === 'number' && Number.isFinite(zoom)
          ? Math.max(17, Math.min(20, Math.round(zoom)))
          : 19;

      const staticUrl = new URL('https://maps.googleapis.com/maps/api/staticmap');
      staticUrl.searchParams.set('center', `${lat.toFixed(6)},${lng.toFixed(6)}`);
      staticUrl.searchParams.set('zoom', String(safeZoom));
      staticUrl.searchParams.set('size', '640x640');
      staticUrl.searchParams.set('scale', '2');
      staticUrl.searchParams.set('maptype', 'satellite');
      staticUrl.searchParams.set('key', mapsKey);

      const tileRes = await fetch(staticUrl.toString());
      if (!tileRes.ok) {
        const isQuota = tileRes.status === 429;
        res.status(isQuota ? 429 : 502).json({
          errorSource: 'maps',
          error: isQuota
            ? 'Google Maps Platform quota reached for satellite snapshots. Upload a screenshot to continue scanning.'
            : 'Satellite snapshot could not be fetched (Maps Static API may not be enabled on this key). You can still upload a satellite screenshot or street photo directly.',
        });
        return;
      }

      const contentType = tileRes.headers.get('content-type') || 'image/png';
      if (!contentType.startsWith('image/')) {
        res.status(502).json({
          errorSource: 'maps',
          error: 'Satellite snapshot service did not return an image. Upload a screenshot or street photo to inspect.',
        });
        return;
      }

      const buffer = Buffer.from(await tileRes.arrayBuffer());
      const base64Data = buffer.toString('base64');
      const mimeType = ALLOWED_IMAGE_MIMES.has(contentType.split(';')[0])
        ? contentType.split(';')[0]
        : 'image/png';

      const { analysis, modelUsed } = await runGeminiRoadAnalysis(
        base64Data,
        mimeType,
        `Overhead satellite view centered at ${lat.toFixed(6)}, ${lng.toFixed(6)} (India), zoom level ${safeZoom}. Focus on clearly visible road damage, patching, washouts, waterlogging, or obstructions.`
      );

      res.json({
        source: 'satellite',
        modelUsed,
        lat,
        lng,
        zoom: safeZoom,
        previewDataUrl: `data:${mimeType};base64,${base64Data}`,
        analysis,
      });
    } catch (err) {
      const status = getApiErrorStatus(err);
      const message = getApiErrorMessage(err);
      res.status(status).json({ error: message, errorSource: getApiErrorSource(err) });
    }
  });

  // Automated multi-spot satellite scan across a selected Indian city/town area (no human report needed)
  app.post('/api/auto-scan-area', async (req, res) => {
    try {
      const { lat, lng, zoom, radiusMeters, maxSpots } = req.body ?? {};
      if (typeof lat !== 'number' || typeof lng !== 'number' || !isWithinIndia(lat, lng)) {
        res.status(400).json({
          error: 'Please choose a city, town, or map center inside India.',
        });
        return;
      }

      const mapsKey = process.env.VITE_GOOGLE_MAPS_API_KEY;
      if (!mapsKey) {
        res.status(503).json({
          error: 'Maps Static API key is not configured on the server for automated satellite scans.',
        });
        return;
      }

      const safeZoom =
        typeof zoom === 'number' && Number.isFinite(zoom)
          ? Math.max(17, Math.min(20, Math.round(zoom)))
          : 19;
      const safeRadius =
        typeof radiusMeters === 'number' && Number.isFinite(radiusMeters)
          ? Math.max(120, Math.min(600, radiusMeters))
          : 260;
      const spotLimit =
        typeof maxSpots === 'number' && Number.isFinite(maxSpots)
          ? Math.max(1, Math.min(3, Math.round(maxSpots)))
          : 3;

      const latOffset = safeRadius / 111320;
      const cosLat = Math.max(0.2, Math.cos((lat * Math.PI) / 180));
      const lngOffset = safeRadius / (111320 * cosLat);

      const candidatePoints = [
        { lat, lng, label: 'Center corridor' },
        { lat: lat + latOffset * 0.75, lng: lng + lngOffset * 0.6, label: 'North-east approach' },
        { lat: lat - latOffset * 0.75, lng: lng - lngOffset * 0.6, label: 'South-west approach' },
      ]
        .filter((pt) => isWithinIndia(pt.lat, pt.lng))
        .slice(0, spotLimit);

      const results: Array<{
        lat: number;
        lng: number;
        label: string;
        zoom: number;
        analysis: unknown;
      }> = [];
      let quotaHit = false;
      let quotaSource: 'maps' | 'gemini' | null = null;
      let lastError: string | null = null;
      let lastErrorStatus = 502;

      for (const pt of candidatePoints) {
        const staticUrl = new URL('https://maps.googleapis.com/maps/api/staticmap');
        staticUrl.searchParams.set('center', `${pt.lat.toFixed(6)},${pt.lng.toFixed(6)}`);
        staticUrl.searchParams.set('zoom', String(safeZoom));
        staticUrl.searchParams.set('size', '640x640');
        staticUrl.searchParams.set('scale', '2');
        staticUrl.searchParams.set('maptype', 'satellite');
        staticUrl.searchParams.set('key', mapsKey);

        const tileRes = await fetch(staticUrl.toString());
        if (!tileRes.ok) {
          if (tileRes.status === 429) {
            quotaHit = true;
            quotaSource = 'maps';
            lastErrorStatus = 429;
            lastError =
              'Google Maps Platform quota reached for automated satellite snapshots.';
            break;
          }
          quotaSource = 'maps';
          lastErrorStatus = 502;
          lastError =
            'Satellite snapshot service returned an error (verify Maps Static API is enabled).';
          break;
        }

        const contentType = tileRes.headers.get('content-type') || 'image/png';
        if (!contentType.startsWith('image/')) {
          quotaSource = 'maps';
          lastErrorStatus = 502;
          lastError = 'Satellite snapshot service did not return an image.';
          break;
        }

        const buffer = Buffer.from(await tileRes.arrayBuffer());
        const base64Data = buffer.toString('base64');
        const mimeType = ALLOWED_IMAGE_MIMES.has(contentType.split(';')[0])
          ? contentType.split(';')[0]
          : 'image/png';

        let rawAnalysis: {
          roadVisible?: boolean;
          roadStatus?: string;
          findings?: unknown[];
          [key: string]: unknown;
        };
        try {
          const analysisResp = await runGeminiRoadAnalysis(
            base64Data,
            mimeType,
            `Automated daily-basis overhead satellite scan (${pt.label}) at ${pt.lat.toFixed(6)}, ${pt.lng.toFixed(6)} (India), zoom ${safeZoom}. Inspect ONLY already-built roads used for daily traffic; ignore bare land or new construction.`
          );
          rawAnalysis = analysisResp.analysis as typeof rawAnalysis;
        } catch (analysisErr) {
          const status = getApiErrorStatus(analysisErr);
          const source = getApiErrorSource(analysisErr);
          lastError = getApiErrorMessage(analysisErr);
          lastErrorStatus = status;
          quotaSource = source === 'maps' ? 'maps' : 'gemini';
          if (status === 429) {
            quotaHit = true;
          }
          break;
        }

        // Guardrail: strip any findings if the area is NOT an existing built daily-use road
        const isExistingDailyRoad =
          rawAnalysis.roadVisible === true &&
          (rawAnalysis.roadStatus === 'existing_daily_road' || !rawAnalysis.roadStatus);

        const safeAnalysis = isExistingDailyRoad
          ? rawAnalysis
          : {
              ...rawAnalysis,
              findings: [],
            };

        results.push({
          lat: Number(pt.lat.toFixed(6)),
          lng: Number(pt.lng.toFixed(6)),
          label: pt.label,
          zoom: safeZoom,
          analysis: safeAnalysis,
        });
      }

      if (results.length === 0) {
        res.status(quotaHit ? 429 : lastErrorStatus).json({
          errorSource: quotaSource ?? 'server',
          error:
            lastError ||
            'Automated satellite scan could not retrieve imagery for this area.',
        });
        return;
      }

      const skippedNonRoadCount = results.filter((r) => {
        const a = r.analysis as { roadVisible?: boolean; roadStatus?: string };
        return !a.roadVisible || (a.roadStatus && a.roadStatus !== 'existing_daily_road');
      }).length;

      res.json({
        scannedCount: results.length,
        skippedNonRoadCount,
        quotaHit,
        quotaSource,
        warning: quotaHit ? lastError : null,
        results,
      });
    } catch (err) {
      const status = getApiErrorStatus(err);
      const message = getApiErrorMessage(err);
      res.status(status).json({ error: message, errorSource: getApiErrorSource(err) });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RoadWatch server running on http://localhost:${PORT}`);
  });
}

void createApp();
