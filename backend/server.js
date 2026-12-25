import express from 'express';
import cors from 'cors';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import { generateColoringPage, MODEL_ID } from './genai.js';
import {
  STYLE_CATALOG,
  PAGE_FORMATS,
  COMPLEXITY_DIRECTIVES,
  buildColoringPagePrompt,
} from './styles.js';

const PROJECT_ID = process.env.GOOGLE_CLOUD_PROJECT || 'gen-lang-client-0643789999';
const FIRESTORE_DATABASE_ID = process.env.FIRESTORE_DATABASE_ID || 'line-art-generator-db';

const adminApp = getApps().length ? getApps()[0] : initializeApp({ projectId: PROJECT_ID });
const adminAuth = getAuth(adminApp);
const db = getFirestore(adminApp, FIRESTORE_DATABASE_ID);

function parseEmailList(raw, fallback = []) {
  const source = raw ? raw.split(',') : fallback;
  return new Set(
    source
      .map((entry) => entry.trim().toLowerCase())
      .filter((entry) => entry.includes('@'))
  );
}

const ADMIN_EMAILS = parseEmailList(process.env.ADMIN_EMAILS, ['mike.linnen@gmail.com']);
const ENV_ALLOWED_EMAILS = parseEmailList(process.env.ALLOWED_EMAILS, []);

const DEFAULT_ORIGINS = [
  'https://mlinnen.github.io',
  'http://localhost:5173',
  'http://localhost:4173',
  'http://localhost:8080',
];
const EXTRA_ORIGINS = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const ALLOWED_ORIGINS = new Set([...DEFAULT_ORIGINS, ...EXTRA_ORIGINS]);

const ALLOWED_IMAGE_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp']);
const MAX_PROMPT_LENGTH = 1000;
const MAX_REFERENCE_IMAGE_BYTES = 10 * 1024 * 1024; // 10 MiB decoded
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000; // 1 hour
const RATE_LIMIT_MAX_REQUESTS = 20;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const rateBuckets = new Map();

function checkRateLimit(uid) {
  const now = Date.now();
  const existing = rateBuckets.get(uid) || [];
  const recent = existing.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (recent.length >= RATE_LIMIT_MAX_REQUESTS) {
    const oldest = recent[0];
    const retryAfterSec = Math.max(1, Math.ceil((RATE_LIMIT_WINDOW_MS - (now - oldest)) / 1000));
    return { ok: false, retryAfterSec };
  }
  recent.push(now);
  rateBuckets.set(uid, recent);
  return { ok: true, remaining: RATE_LIMIT_MAX_REQUESTS - recent.length };
}

async function checkUserAccess(rawEmail) {
  const email = String(rawEmail || '').trim().toLowerCase();
  if (!email) return { email: '', allowed: false, isAdmin: false };
  if (ADMIN_EMAILS.has(email)) return { email, allowed: true, isAdmin: true };
  if (ENV_ALLOWED_EMAILS.has(email)) return { email, allowed: true, isAdmin: false };

  const docSnap = await db.collection('allowlist').doc(email).get();
  const allowed = docSnap.exists && docSnap.data()?.enabled === true;
  return { email, allowed, isAdmin: false };
}

async function requireGoogleAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      return res.status(401).json({ error: 'Authentication required. Please sign in with Google.' });
    }
    const decoded = await adminAuth.verifyIdToken(match[1].trim());
    if (!decoded.email || decoded.email_verified !== true) {
      return res.status(403).json({
        error: 'A verified Google account email is required to use this studio.',
      });
    }
    req.user = {
      uid: decoded.uid,
      email: decoded.email.trim().toLowerCase(),
      displayName: decoded.name || decoded.email.split('@')[0],
      photoURL: decoded.picture || null,
    };
    return next();
  } catch (err) {
    console.warn('Auth verification failed:', err?.code || err?.message);
    return res.status(401).json({ error: 'Your sign-in session has expired. Please sign in again.' });
  }
}

async function requireAllowlisted(req, res, next) {
  try {
    const access = await checkUserAccess(req.user.email);
    req.access = access;
    if (!access.allowed) {
      return res.status(403).json({
        error: `Your Google account (${req.user.email}) is not currently on the approved access list. Ask the studio administrator to add it.`,
        code: 'NOT_ALLOWLISTED',
      });
    }
    return next();
  } catch (err) {
    console.error('Allowlist check failed:', err);
    return res.status(500).json({ error: 'Unable to verify account access right now.' });
  }
}

async function requireAdmin(req, res, next) {
  try {
    const access = await checkUserAccess(req.user.email);
    req.access = access;
    if (!access.isAdmin) {
      return res.status(403).json({ error: 'Administrator access required.' });
    }
    return next();
  } catch (err) {
    console.error('Admin check failed:', err);
    return res.status(500).json({ error: 'Unable to verify administrator access right now.' });
  }
}

function estimateBase64Bytes(base64Str) {
  const cleaned = base64Str.replace(/\s+/g, '');
  const padding = cleaned.endsWith('==') ? 2 : cleaned.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((cleaned.length * 3) / 4) - padding);
}

const app = express();

app.use(
  cors({
    origin(origin, callback) {
      if (!origin || ALLOWED_ORIGINS.has(origin)) {
        return callback(null, true);
      }
      return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
    methods: ['GET', 'POST', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Authorization', 'Content-Type'],
    maxAge: 600,
  })
);

app.use(express.json({ limit: '20mb' }));

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', model: MODEL_ID });
});

app.get('/api/me', requireGoogleAuth, async (req, res) => {
  try {
    const access = await checkUserAccess(req.user.email);
    return res.json({
      uid: req.user.uid,
      email: req.user.email,
      displayName: req.user.displayName,
      photoURL: req.user.photoURL,
      allowed: access.allowed,
      isAdmin: access.isAdmin,
      model: MODEL_ID,
    });
  } catch (err) {
    console.error('/api/me error:', err);
    return res.status(500).json({ error: 'Could not load account status.' });
  }
});

app.post('/api/generate', requireGoogleAuth, requireAllowlisted, async (req, res) => {
  const rate = checkRateLimit(req.user.uid);
  if (!rate.ok) {
    res.set('Retry-After', String(rate.retryAfterSec));
    return res.status(429).json({
      error: `Rate limit reached (${RATE_LIMIT_MAX_REQUESTS} pages per hour). Please wait ${Math.ceil(rate.retryAfterSec / 60)} min and try again.`,
    });
  }

  try {
    const body = req.body || {};
    const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : '';
    const styleId = typeof body.styleId === 'string' ? body.styleId : 'classic-book';
    const pageFormat = typeof body.pageFormat === 'string' ? body.pageFormat : 'letter-portrait';
    const resolution = body.resolution === '1K' ? '1K' : '2K';
    const complexity =
      typeof body.complexity === 'string' && COMPLEXITY_DIRECTIVES[body.complexity]
        ? body.complexity
        : 'medium';

    if (!STYLE_CATALOG[styleId]) {
      return res.status(400).json({ error: 'Selected coloring style is not recognized.' });
    }
    if (!PAGE_FORMATS[pageFormat]) {
      return res.status(400).json({ error: 'Selected page format is not recognized.' });
    }
    if (prompt.length > MAX_PROMPT_LENGTH) {
      return res.status(400).json({
        error: `Description must be ${MAX_PROMPT_LENGTH} characters or fewer.`,
      });
    }

    let referenceImage = null;
    if (body.referenceImage && typeof body.referenceImage === 'object') {
      const mimeType = String(body.referenceImage.mimeType || '').trim().toLowerCase();
      const rawData = String(body.referenceImage.data || '').trim();
      const base64Data = rawData.includes(',') ? rawData.split(',').pop() : rawData;

      if (!ALLOWED_IMAGE_MIME_TYPES.has(mimeType)) {
        return res.status(400).json({
          error: 'Reference image must be a JPEG, PNG, or WebP file.',
        });
      }
      if (!base64Data || !/^[A-Za-z0-9+/=\s]+$/.test(base64Data)) {
        return res.status(400).json({ error: 'Invalid reference image encoding.' });
      }
      const byteSize = estimateBase64Bytes(base64Data);
      if (byteSize === 0 || byteSize > MAX_REFERENCE_IMAGE_BYTES) {
        return res.status(400).json({
          error: 'Reference image must be smaller than 10 MB.',
        });
      }
      referenceImage = { mimeType, data: base64Data.replace(/\s+/g, '') };
    }

    if (!prompt && !referenceImage) {
      return res.status(400).json({
        error: 'Please enter a description, upload a reference image, or both.',
      });
    }

    const format = PAGE_FORMATS[pageFormat];
    const compiledPrompt = buildColoringPagePrompt({
      prompt,
      styleId,
      complexity,
      pageFormat,
      hasReferenceImage: Boolean(referenceImage),
    });

    const generated = await generateColoringPage({
      compiledPrompt,
      aspectRatio: format.aspectRatio,
      imageSize: resolution,
      referenceImage,
    });

    const docRef = db.collection('generations').doc();
    const record = {
      ownerId: req.user.uid,
      ownerEmail: req.user.email,
      prompt: prompt || '(From uploaded image)',
      styleId,
      pageFormat,
      resolution,
      complexity,
      hasReferenceImage: Boolean(referenceImage),
      model: generated.model,
      createdAt: FieldValue.serverTimestamp(),
    };
    await docRef.set(record);

    return res.status(200).json({
      id: docRef.id,
      mimeType: generated.mimeType,
      imageBase64: generated.imageBase64,
      model: generated.model,
      prompt: record.prompt,
      styleId,
      pageFormat,
      resolution,
      complexity,
      hasReferenceImage: record.hasReferenceImage,
      createdAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('/api/generate error:', err);
    const status = Number(err?.statusCode || err?.status || 500);
    const safeStatus = status >= 400 && status < 600 ? status : 500;
    const message =
      safeStatus < 500
        ? err.message
        : err?.message?.includes('PERMISSION_DENIED') || err?.message?.includes('403')
          ? 'The image generator could not access the AI model right now. Please contact the administrator.'
          : 'Failed to generate coloring page. Please try again in a moment.';
    return res.status(safeStatus).json({ error: message });
  }
});

app.get('/api/admin/allowlist', requireGoogleAuth, requireAdmin, async (_req, res) => {
  try {
    const snap = await db.collection('allowlist').orderBy('addedAt', 'desc').limit(200).get();
    const entries = snap.docs.map((doc) => {
      const data = doc.data() || {};
      return {
        email: doc.id,
        enabled: data.enabled !== false,
        note: typeof data.note === 'string' ? data.note : '',
        addedBy: typeof data.addedBy === 'string' ? data.addedBy : '',
        addedAt: data.addedAt?.toDate ? data.addedAt.toDate().toISOString() : null,
      };
    });

    return res.json({
      bootstrapAdmins: Array.from(ADMIN_EMAILS).sort(),
      envAllowedEmails: Array.from(ENV_ALLOWED_EMAILS).sort(),
      entries,
    });
  } catch (err) {
    console.error('GET /api/admin/allowlist error:', err);
    return res.status(500).json({ error: 'Failed to load allowlist.' });
  }
});

app.post('/api/admin/allowlist', requireGoogleAuth, requireAdmin, async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const note = String(req.body?.note || '').trim().slice(0, 200);

    if (!EMAIL_REGEX.test(email) || email.length > 254) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    await db.collection('allowlist').doc(email).set({
      email,
      enabled: true,
      note,
      addedBy: req.user.email,
      addedAt: FieldValue.serverTimestamp(),
    });

    return res.status(201).json({
      email,
      enabled: true,
      note,
      addedBy: req.user.email,
      addedAt: new Date().toISOString(),
    });
  } catch (err) {
    console.error('POST /api/admin/allowlist error:', err);
    return res.status(500).json({ error: 'Failed to add email to allowlist.' });
  }
});

app.delete('/api/admin/allowlist/:email', requireGoogleAuth, requireAdmin, async (req, res) => {
  try {
    const email = decodeURIComponent(String(req.params.email || '')).trim().toLowerCase();
    if (!EMAIL_REGEX.test(email)) {
      return res.status(400).json({ error: 'Invalid email address.' });
    }
    if (ADMIN_EMAILS.has(email)) {
      return res.status(400).json({ error: 'Bootstrap administrator accounts cannot be removed.' });
    }
    await db.collection('allowlist').doc(email).delete();
    return res.json({ deleted: email });
  } catch (err) {
    console.error('DELETE /api/admin/allowlist error:', err);
    return res.status(500).json({ error: 'Failed to remove email from allowlist.' });
  }
});

app.use((err, _req, res, _next) => {
  if (err?.message?.includes('not allowed by CORS')) {
    return res.status(403).json({ error: 'Request origin is not permitted.' });
  }
  if (err?.type === 'entity.too.large') {
    return res.status(413).json({ error: 'Uploaded image payload is too large (max 10 MB).' });
  }
  console.error('Unhandled server error:', err);
  return res.status(500).json({ error: 'Internal server error.' });
});

const port = Number(process.env.PORT || 8080);
const host = process.env.K_SERVICE ? '0.0.0.0' : '127.0.0.1';
app.listen(port, host, () => {
  console.log(`Line Art Studio backend listening at http://localhost:${port}`);
});
