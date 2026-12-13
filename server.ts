import crypto from 'node:crypto';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import {
  defaultNotificationPrefs,
  defaultPrivacySettings,
  hashPassword,
  loadDatabase,
  sanitizeUser,
  saveDatabase,
  verifyPassword,
  type StoredUser,
} from './server/db.ts';
import {
  isSafeExternalUrl,
  isSafeMediaUrl,
  signSessionToken,
  timingSafeEqualString,
  validatePublicFetchUrl,
  verifySessionToken,
} from './server/security.ts';
import type {
  AppNotification,
  DownloadSourceType,
  GameBadgeTag,
  GameItem,
  PlatformType,
  PublishStatus,
} from './src/types/gameverse.ts';

dotenv.config();

const PORT = Number(process.env.PORT) || 3000;
const app = express();

app.use(express.json({ limit: '1mb' }));

// Real-time SSE clients
interface SseClient {
  id: string;
  res: express.Response;
  userId: string | null;
}

const sseClients = new Set<SseClient>();

function broadcastSyncEvent(event: string, payload: Record<string, unknown>, targetUserId?: string) {
  const data = `event: ${event}\ndata: ${JSON.stringify(payload)}\n\n`;
  for (const client of sseClients) {
    if (targetUserId && client.userId !== targetUserId) continue;
    try {
      client.res.write(data);
    } catch {
      sseClients.delete(client);
    }
  }
}

function getAuthorizedAdminEmail(): string | null {
  const db = loadDatabase();
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_EMAIL.trim()) {
    return process.env.ADMIN_EMAIL.trim().toLowerCase();
  }
  return db.authorizedAdminEmail;
}

function extractBearerToken(req: express.Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim();
}

function authenticateRequest(req: express.Request): StoredUser | null {
  const token = extractBearerToken(req);
  const payload = verifySessionToken(token);
  if (!payload) return null;
  const db = loadDatabase();
  const user = db.users.find((u) => u.id === payload.userId);
  return user || null;
}

function requireAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
  const user = authenticateRequest(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  (req as express.Request & { authUser: StoredUser }).authUser = user;
  next();
}

function requireAdmin(req: express.Request, res: express.Response, next: express.NextFunction) {
  const user = authenticateRequest(req);
  const adminEmail = getAuthorizedAdminEmail();
  if (!user) {
    res.status(401).json({ error: 'Administrator authentication required.' });
    return;
  }
  if (user.role !== 'admin' || !adminEmail || user.email.toLowerCase() !== adminEmail) {
    res.status(403).json({ error: 'Forbidden: authorized administrator access only.' });
    return;
  }
  (req as express.Request & { authUser: StoredUser }).authUser = user;
  next();
}

function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
}

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'gameverse-store-api', timestamp: new Date().toISOString() });
});

// SSE Real-time Cross-Platform Sync Stream
app.get('/api/sync/stream', (req, res) => {
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  const tokenParam = typeof req.query.token === 'string' ? req.query.token : null;
  const payload = verifySessionToken(tokenParam);
  const client: SseClient = {
    id: crypto.randomUUID(),
    res,
    userId: payload?.userId || null,
  };
  sseClients.add(client);

  res.write(`event: connected\ndata: ${JSON.stringify({ ok: true, timestamp: new Date().toISOString() })}\n\n`);

  const heartbeat = setInterval(() => {
    try {
      res.write(': ping\n\n');
    } catch {
      clearInterval(heartbeat);
      sseClients.delete(client);
    }
  }, 25000);

  req.on('close', () => {
    clearInterval(heartbeat);
    sseClients.delete(client);
  });
});

// Public Catalog Routes
app.get('/api/games', (_req, res) => {
  const db = loadDatabase();
  const published = db.games.filter((g) => g.publishStatus === 'published');
  res.json({ games: published });
});

app.get('/api/games/:id', (req, res) => {
  const db = loadDatabase();
  const game = db.games.find((g) => g.id === req.params.id || g.slug === req.params.id);
  if (!game || game.publishStatus !== 'published') {
    const authUser = authenticateRequest(req);
    const adminEmail = getAuthorizedAdminEmail();
    if (!game || !authUser || authUser.role !== 'admin' || authUser.email !== adminEmail) {
      res.status(404).json({ error: 'Game not found.' });
      return;
    }
  }
  res.json({ game });
});

app.post('/api/games/:id/click', (req, res) => {
  const db = loadDatabase();
  const game = db.games.find((g) => g.id === req.params.id);
  if (!game || game.publishStatus !== 'published') {
    res.status(404).json({ error: 'Game not found.' });
    return;
  }
  if (!isSafeExternalUrl(game.downloadUrl)) {
    res.status(400).json({ error: 'Invalid external download URL configured.' });
    return;
  }
  game.downloadClicks += 1;
  saveDatabase(db);
  broadcastSyncEvent('games:updated', { gameId: game.id, downloadClicks: game.downloadClicks });
  res.json({
    ok: true,
    downloadClicks: game.downloadClicks,
    downloadUrl: game.downloadUrl,
    downloadSourceType: game.downloadSourceType,
  });
});

app.post('/api/games/:id/reviews', requireAuth, (req, res) => {
  const authUser = (req as express.Request & { authUser: StoredUser }).authUser;
  const rating = Number(req.body?.rating);
  const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim().slice(0, 500) : '';

  if (!Number.isFinite(rating) || rating < 1 || rating > 5 || !comment) {
    res.status(400).json({ error: 'Please provide a rating (1-5) and a review comment.' });
    return;
  }

  const db = loadDatabase();
  const game = db.games.find((g) => g.id === req.params.id && g.publishStatus === 'published');
  if (!game) {
    res.status(404).json({ error: 'Game not found.' });
    return;
  }

  const review = {
    id: `rev-${crypto.randomUUID().slice(0, 8)}`,
    userId: authUser.id,
    userName: authUser.displayName,
    rating: Math.round(rating),
    comment,
    createdAt: new Date().toISOString(),
  };

  game.reviews.unshift(review);
  const totalRatings = game.reviews.reduce((sum, r) => sum + r.rating, 0);
  game.reviewCount = Math.max(game.reviewCount + 1, game.reviews.length);
  game.rating = Number((totalRatings / game.reviews.length).toFixed(1));
  game.updatedAt = new Date().toISOString();
  saveDatabase(db);
  broadcastSyncEvent('games:updated', { gameId: game.id });

  res.status(201).json({ game, review });
});

app.get('/api/categories', (_req, res) => {
  const db = loadDatabase();
  res.json({ categories: db.categories });
});

app.get('/api/notifications', (_req, res) => {
  const db = loadDatabase();
  res.json({ notifications: db.notifications });
});

// User Authentication Routes
app.post('/api/auth/register', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const displayName = typeof req.body?.displayName === 'string' ? req.body.displayName.trim().slice(0, 50) : '';

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters.' });
    return;
  }

  const db = loadDatabase();
  const adminEmail = getAuthorizedAdminEmail();
  if (adminEmail && email === adminEmail) {
    res.status(403).json({ error: 'This email is reserved for the private administrator account. Use Admin Sign In.' });
    return;
  }
  if (db.users.some((u) => u.email.toLowerCase() === email)) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const now = new Date().toISOString();
  const newUser: StoredUser = {
    id: `usr-${crypto.randomUUID().slice(0, 10)}`,
    email,
    displayName: displayName || email.split('@')[0],
    avatarUrl: '',
    role: 'user',
    passwordHash: hashPassword(password),
    wishlist: [],
    favorites: [],
    cart: [],
    recentlyViewed: [],
    notificationPrefs: defaultNotificationPrefs(),
    privacySettings: defaultPrivacySettings(),
    darkTheme: true,
    createdAt: now,
    updatedAt: now,
  };

  db.users.push(newUser);
  saveDatabase(db);

  const token = signSessionToken({ userId: newUser.id, email: newUser.email, role: 'user' });
  res.status(201).json({ token, user: sanitizeUser(newUser) });
});

app.post('/api/auth/login', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!email || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const db = loadDatabase();
  const adminEmail = getAuthorizedAdminEmail();
  if (adminEmail && email === adminEmail) {
    res.status(403).json({ error: 'Administrator accounts must sign in through the Private Admin portal.' });
    return;
  }

  const user = db.users.find((u) => u.email.toLowerCase() === email && u.role === 'user');
  if (!user || !verifyPassword(password, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  const token = signSessionToken({ userId: user.id, email: user.email, role: user.role });
  res.json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/forgot-password', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!email) {
    res.status(400).json({ error: 'Email is required.' });
    return;
  }

  const db = loadDatabase();
  const user = db.users.find((u) => u.email.toLowerCase() === email && u.role === 'user');
  if (!user) {
    res.json({
      ok: true,
      message: 'If an account matches that email, a one-time reset code has been generated.',
    });
    return;
  }

  const code = String(crypto.randomInt(100000, 999999));
  user.resetCodeHash = hashPassword(code);
  user.resetCodeExpiresAt = Date.now() + 15 * 60 * 1000;
  saveDatabase(db);

  res.json({
    ok: true,
    message: 'Reset verification code generated (valid for 15 minutes).',
    verificationCode: code,
  });
});

app.post('/api/auth/reset-password', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
  const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

  if (!email || !code || newPassword.length < 8) {
    res.status(400).json({ error: 'Valid email, 6-digit code, and password (8+ chars) are required.' });
    return;
  }

  const db = loadDatabase();
  const user = db.users.find((u) => u.email.toLowerCase() === email && u.role === 'user');
  if (
    !user ||
    !user.resetCodeHash ||
    !user.resetCodeExpiresAt ||
    user.resetCodeExpiresAt < Date.now() ||
    !verifyPassword(code, user.resetCodeHash)
  ) {
    res.status(400).json({ error: 'Invalid or expired verification code.' });
    return;
  }

  user.passwordHash = hashPassword(newPassword);
  delete user.resetCodeHash;
  delete user.resetCodeExpiresAt;
  user.updatedAt = new Date().toISOString();
  saveDatabase(db);

  res.json({ ok: true, message: 'Password updated. You can now sign in.' });
});

// Private Admin Auth Routes
app.get('/api/auth/admin-status', (_req, res) => {
  const db = loadDatabase();
  const hasClaimedAdmin = db.users.some((u) => u.role === 'admin');
  const envPasscodeConfigured = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim());
  const envEmailConfigured = Boolean(process.env.ADMIN_EMAIL && process.env.ADMIN_EMAIL.trim());
  res.json({
    adminClaimed: hasClaimedAdmin || envPasscodeConfigured,
    envEmailConfigured,
    envPasscodeConfigured,
  });
});

app.post('/api/auth/claim-admin', (req, res) => {
  const db = loadDatabase();
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  const existingAdmin = db.users.find((u) => u.role === 'admin');

  if (existingAdmin || envPasscode) {
    res.status(403).json({ error: 'Administrator account is already configured and locked.' });
    return;
  }

  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const displayName = typeof req.body?.displayName === 'string' ? req.body.displayName.trim().slice(0, 50) : 'Store Admin';

  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    res.status(400).json({ error: 'Please enter a valid authorized administrator email.' });
    return;
  }
  if (process.env.ADMIN_EMAIL && process.env.ADMIN_EMAIL.trim().toLowerCase() !== email) {
    res.status(403).json({ error: 'Email does not match the configured ADMIN_EMAIL environment restriction.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Administrator password must be at least 8 characters.' });
    return;
  }

  const existingStandard = db.users.find((u) => u.email.toLowerCase() === email);
  if (existingStandard) {
    res.status(409).json({ error: 'This email is already registered as a standard account.' });
    return;
  }

  const now = new Date().toISOString();
  const adminUser: StoredUser = {
    id: `adm-${crypto.randomUUID().slice(0, 10)}`,
    email,
    displayName: displayName || 'Store Admin',
    avatarUrl: '',
    role: 'admin',
    passwordHash: hashPassword(password),
    wishlist: [],
    favorites: [],
    cart: [],
    recentlyViewed: [],
    notificationPrefs: defaultNotificationPrefs(),
    privacySettings: defaultPrivacySettings(),
    darkTheme: true,
    createdAt: now,
    updatedAt: now,
  };

  db.authorizedAdminEmail = email;
  db.users.push(adminUser);
  saveDatabase(db);

  const token = signSessionToken({ userId: adminUser.id, email: adminUser.email, role: 'admin' });
  res.status(201).json({ token, user: sanitizeUser(adminUser) });
});

app.post('/api/auth/admin-login', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body?.password === 'string' ? req.body.password : '';
  const db = loadDatabase();
  const adminEmail = getAuthorizedAdminEmail();
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();

  if (!adminEmail) {
    res.status(400).json({ error: 'Administrator account has not been claimed yet.' });
    return;
  }
  if (email !== adminEmail) {
    res.status(403).json({ error: 'Unauthorized: email does not match the private administrator account.' });
    return;
  }

  let adminUser = db.users.find((u) => u.role === 'admin' && u.email.toLowerCase() === adminEmail);

  if (envPasscode) {
    if (!timingSafeEqualString(password, envPasscode)) {
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }
    if (!adminUser) {
      const now = new Date().toISOString();
      adminUser = {
        id: `adm-${crypto.randomUUID().slice(0, 10)}`,
        email: adminEmail,
        displayName: 'Store Admin',
        avatarUrl: '',
        role: 'admin',
        passwordHash: hashPassword(envPasscode),
        wishlist: [],
        favorites: [],
        cart: [],
        recentlyViewed: [],
        notificationPrefs: defaultNotificationPrefs(),
        privacySettings: defaultPrivacySettings(),
        darkTheme: true,
        createdAt: now,
        updatedAt: now,
      };
      db.users.push(adminUser);
      saveDatabase(db);
    }
  } else {
    if (!adminUser || !verifyPassword(password, adminUser.passwordHash)) {
      res.status(401).json({ error: 'Invalid administrator credentials.' });
      return;
    }
  }

  const token = signSessionToken({ userId: adminUser.id, email: adminUser.email, role: 'admin' });
  res.json({ token, user: sanitizeUser(adminUser) });
});

// Authenticated User Sync & Profile Routes
app.get('/api/user/me', requireAuth, (req, res) => {
  const authUser = (req as express.Request & { authUser: StoredUser }).authUser;
  res.json({ user: sanitizeUser(authUser) });
});

app.patch('/api/user/me', requireAuth, (req, res) => {
  const authUser = (req as express.Request & { authUser: StoredUser }).authUser;
  const db = loadDatabase();
  const user = db.users.find((u) => u.id === authUser.id);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  if (typeof req.body?.displayName === 'string' && req.body.displayName.trim()) {
    user.displayName = req.body.displayName.trim().slice(0, 50);
  }
  if (typeof req.body?.avatarUrl === 'string') {
    const trimmed = req.body.avatarUrl.trim();
    if (!trimmed || isSafeMediaUrl(trimmed)) {
      user.avatarUrl = trimmed;
    } else {
      res.status(400).json({ error: 'Invalid avatar URL.' });
      return;
    }
  }
  if (typeof req.body?.darkTheme === 'boolean') {
    user.darkTheme = req.body.darkTheme;
  }
  if (req.body?.notificationPrefs && typeof req.body.notificationPrefs === 'object') {
    user.notificationPrefs = {
      newReleases: Boolean(req.body.notificationPrefs.newReleases),
      newlyAdded: Boolean(req.body.notificationPrefs.newlyAdded),
      featuredGames: Boolean(req.body.notificationPrefs.featuredGames),
      announcements: Boolean(req.body.notificationPrefs.announcements),
    };
  }
  if (req.body?.privacySettings && typeof req.body.privacySettings === 'object') {
    user.privacySettings = {
      showProfilePublicly: Boolean(req.body.privacySettings.showProfilePublicly),
      syncRecentlyViewed: Boolean(req.body.privacySettings.syncRecentlyViewed),
      personalizedRecommendations: Boolean(req.body.privacySettings.personalizedRecommendations),
    };
  }

  user.updatedAt = new Date().toISOString();
  saveDatabase(db);
  const sanitized = sanitizeUser(user);
  broadcastSyncEvent('user:synced', { user: sanitized }, user.id);
  res.json({ user: sanitized });
});

app.put('/api/user/sync', requireAuth, (req, res) => {
  const authUser = (req as express.Request & { authUser: StoredUser }).authUser;
  const db = loadDatabase();
  const user = db.users.find((u) => u.id === authUser.id);
  if (!user) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }

  const validGameIds = new Set(db.games.map((g) => g.id));

  if (Array.isArray(req.body?.wishlist)) {
    user.wishlist = req.body.wishlist.filter((id: unknown): id is string => typeof id === 'string' && validGameIds.has(id)).slice(0, 200);
  }
  if (Array.isArray(req.body?.favorites)) {
    user.favorites = req.body.favorites.filter((id: unknown): id is string => typeof id === 'string' && validGameIds.has(id)).slice(0, 200);
  }
  if (Array.isArray(req.body?.cart)) {
    user.cart = (req.body.cart as unknown[])
      .filter(
        (item: unknown): item is { gameId: string; addedAt?: unknown } =>
          Boolean(item) &&
          typeof item === 'object' &&
          typeof (item as { gameId?: unknown }).gameId === 'string' &&
          validGameIds.has((item as { gameId: string }).gameId)
      )
      .slice(0, 50)
      .map((item) => ({
        gameId: item.gameId,
        addedAt: typeof item.addedAt === 'string' ? item.addedAt : new Date().toISOString(),
      }));
  }
  if (Array.isArray(req.body?.recentlyViewed)) {
    user.recentlyViewed = req.body.recentlyViewed
      .filter((id: unknown): id is string => typeof id === 'string' && validGameIds.has(id))
      .slice(0, 20);
  }

  user.updatedAt = new Date().toISOString();
  saveDatabase(db);
  const sanitized = sanitizeUser(user);
  broadcastSyncEvent('user:synced', { user: sanitized }, user.id);
  res.json({ user: sanitized });
});

// Admin-Only Dashboard & CMS Management Routes
app.get('/api/admin/metrics', requireAdmin, (_req, res) => {
  const db = loadDatabase();
  const totalGames = db.games.length;
  const publishedGames = db.games.filter((g) => g.publishStatus === 'published').length;
  const draftGames = db.games.filter((g) => g.publishStatus === 'draft').length;
  const registeredUsers = db.users.filter((u) => u.role === 'user').length;
  const totalDownloadClicks = db.games.reduce((sum, g) => sum + (g.downloadClicks || 0), 0);

  res.json({
    metrics: {
      totalGames,
      publishedGames,
      draftGames,
      registeredUsers,
      totalDownloadClicks,
    },
  });
});

app.get('/api/admin/games', requireAdmin, (_req, res) => {
  const db = loadDatabase();
  res.json({ games: db.games });
});

app.post('/api/admin/games', requireAdmin, (req, res) => {
  const body = req.body || {};
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 100) : '';
  const downloadUrl = typeof body.downloadUrl === 'string' ? body.downloadUrl.trim() : '';
  const officialWebsiteUrl = typeof body.officialWebsiteUrl === 'string' ? body.officialWebsiteUrl.trim() : '';
  const description = typeof body.description === 'string' ? body.description.trim().slice(0, 2000) : '';
  const category = typeof body.category === 'string' ? body.category.trim().slice(0, 50) : 'Indie';
  const developer = typeof body.developer === 'string' ? body.developer.trim().slice(0, 80) : 'Independent Studio';
  const size = typeof body.size === 'string' ? body.size.trim().slice(0, 30) : 'Varies';
  const price = Number.isFinite(Number(body.price)) ? Math.max(0, Number(body.price)) : 0;
  const publishStatus: PublishStatus = body.publishStatus === 'draft' ? 'draft' : 'published';
  const isFeatured = Boolean(body.isFeatured);
  const isTrending = Boolean(body.isTrending);
  const isPopular = Boolean(body.isPopular);
  const iconUrl = typeof body.iconUrl === 'string' && body.iconUrl.trim() ? body.iconUrl.trim() : '/src/assets/images/game_starforge_arena_cover_1796302327357.jpg';
  const coverUrl = typeof body.coverUrl === 'string' && body.coverUrl.trim() ? body.coverUrl.trim() : '/src/assets/images/game_aether_odyssey_cover_1796302326743.jpg';

  if (!name || !downloadUrl || !isSafeExternalUrl(downloadUrl)) {
    res.status(400).json({ error: 'Valid game name and http(s) download URL are required.' });
    return;
  }
  if (officialWebsiteUrl && !isSafeExternalUrl(officialWebsiteUrl)) {
    res.status(400).json({ error: 'Official website URL must start with http:// or https://.' });
    return;
  }
  if (!isSafeMediaUrl(iconUrl) || !isSafeMediaUrl(coverUrl)) {
    res.status(400).json({ error: 'Icon and cover URLs must be valid http(s) or asset paths.' });
    return;
  }

  const allowedPlatforms: PlatformType[] = ['Android', 'PC', 'Browser', 'Cross-Platform'];
  const platforms: PlatformType[] = Array.isArray(body.platforms)
    ? body.platforms.filter((p: unknown): p is PlatformType => typeof p === 'string' && allowedPlatforms.includes(p as PlatformType))
    : ['Android'];

  const screenshotUrls: string[] = Array.isArray(body.screenshotUrls)
    ? body.screenshotUrls.filter((u: unknown): u is string => typeof u === 'string' && isSafeMediaUrl(u)).slice(0, 8)
    : [coverUrl];

  const validSourceTypes: DownloadSourceType[] = [
    'Authorized APK',
    'Official Android Store',
    'Official PC Store',
    'Browser Game',
    'Official Website',
  ];
  const downloadSourceType: DownloadSourceType = validSourceTypes.includes(body.downloadSourceType)
    ? body.downloadSourceType
    : 'Official Website';

  const tags: GameBadgeTag[] = [];
  if (isFeatured) tags.push('Featured');
  if (isTrending) tags.push('Trending');
  if (isPopular) tags.push('Popular');
  tags.push('Recently Added');
  if (price === 0) tags.push('Free');
  if (Array.isArray(body.tags)) {
    for (const t of body.tags) {
      if (typeof t === 'string' && !tags.includes(t as GameBadgeTag)) {
        tags.push(t as GameBadgeTag);
      }
    }
  }

  const now = new Date().toISOString();
  const newGame: GameItem = {
    id: `game-${slugify(name) || 'title'}-${crypto.randomUUID().slice(0, 6)}`,
    name,
    slug: slugify(name) || `game-${Date.now()}`,
    description: description || `${name} is now available on GAMEVERSE STORE.`,
    category,
    platforms: platforms.length ? platforms : ['Android'],
    developer,
    size,
    price,
    rating: 4.8,
    reviewCount: 0,
    downloadClicks: 0,
    iconUrl,
    coverUrl,
    screenshotUrls: screenshotUrls.length ? screenshotUrls : [coverUrl],
    downloadUrl,
    downloadSourceType,
    officialWebsiteUrl: officialWebsiteUrl || downloadUrl,
    publishStatus,
    isFeatured,
    isTrending,
    isPopular,
    tags,
    accentColor: typeof body.accentColor === 'string' ? body.accentColor : '#A855F7',
    createdAt: now,
    updatedAt: now,
    reviews: [],
  };

  const db = loadDatabase();
  db.games.unshift(newGame);

  if (publishStatus === 'published') {
    const notif: AppNotification = {
      id: `notif-${crypto.randomUUID().slice(0, 8)}`,
      type: isFeatured ? 'featuredGames' : 'newlyAdded',
      title: `New Game Added: ${newGame.name}`,
      body: `${newGame.name} by ${newGame.developer} is now live in ${newGame.category}.`,
      gameId: newGame.id,
      createdAt: now,
    };
    db.notifications.unshift(notif);
    db.notifications = db.notifications.slice(0, 40);
    broadcastSyncEvent('notifications:updated', { notification: notif });
  }

  saveDatabase(db);
  broadcastSyncEvent('games:updated', { action: 'created', gameId: newGame.id });
  res.status(201).json({ game: newGame });
});

app.patch('/api/admin/games/:id', requireAdmin, (req, res) => {
  const db = loadDatabase();
  const game = db.games.find((g) => g.id === req.params.id);
  if (!game) {
    res.status(404).json({ error: 'Game not found.' });
    return;
  }

  const body = req.body || {};
  if (typeof body.name === 'string' && body.name.trim()) {
    game.name = body.name.trim().slice(0, 100);
    game.slug = slugify(game.name) || game.slug;
  }
  if (typeof body.description === 'string') {
    game.description = body.description.trim().slice(0, 2000);
  }
  if (typeof body.category === 'string' && body.category.trim()) {
    game.category = body.category.trim().slice(0, 50);
  }
  if (typeof body.developer === 'string' && body.developer.trim()) {
    game.developer = body.developer.trim().slice(0, 80);
  }
  if (typeof body.size === 'string' && body.size.trim()) {
    game.size = body.size.trim().slice(0, 30);
  }
  if (body.price !== undefined && Number.isFinite(Number(body.price))) {
    game.price = Math.max(0, Number(body.price));
  }
  if (typeof body.downloadUrl === 'string' && isSafeExternalUrl(body.downloadUrl)) {
    game.downloadUrl = body.downloadUrl.trim();
  }
  if (typeof body.officialWebsiteUrl === 'string' && isSafeExternalUrl(body.officialWebsiteUrl)) {
    game.officialWebsiteUrl = body.officialWebsiteUrl.trim();
  }
  if (typeof body.iconUrl === 'string' && isSafeMediaUrl(body.iconUrl)) {
    game.iconUrl = body.iconUrl.trim();
  }
  if (typeof body.coverUrl === 'string' && isSafeMediaUrl(body.coverUrl)) {
    game.coverUrl = body.coverUrl.trim();
  }
  if (Array.isArray(body.screenshotUrls)) {
    game.screenshotUrls = body.screenshotUrls.filter((u: unknown): u is string => typeof u === 'string' && isSafeMediaUrl(u)).slice(0, 8);
  }
  if (Array.isArray(body.platforms) && body.platforms.length) {
    game.platforms = body.platforms;
  }
  if (body.publishStatus === 'published' || body.publishStatus === 'draft') {
    game.publishStatus = body.publishStatus;
  }
  if (typeof body.isFeatured === 'boolean') {
    game.isFeatured = body.isFeatured;
  }
  if (typeof body.isTrending === 'boolean') {
    game.isTrending = body.isTrending;
  }
  if (typeof body.isPopular === 'boolean') {
    game.isPopular = body.isPopular;
  }

  game.updatedAt = new Date().toISOString();
  saveDatabase(db);
  broadcastSyncEvent('games:updated', { action: 'updated', gameId: game.id });
  res.json({ game });
});

app.delete('/api/admin/games/:id', requireAdmin, (req, res) => {
  const db = loadDatabase();
  const idx = db.games.findIndex((g) => g.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Game not found.' });
    return;
  }
  const [removed] = db.games.splice(idx, 1);
  saveDatabase(db);
  broadcastSyncEvent('games:updated', { action: 'deleted', gameId: removed.id });
  res.json({ ok: true, deletedId: removed.id });
});

app.post('/api/admin/categories', requireAdmin, (req, res) => {
  const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 40) : '';
  const description = typeof req.body?.description === 'string' ? req.body.description.trim().slice(0, 140) : '';
  const accent = typeof req.body?.accent === 'string' ? req.body.accent.trim() : '#A855F7';
  if (!name) {
    res.status(400).json({ error: 'Category name is required.' });
    return;
  }
  const db = loadDatabase();
  const slug = slugify(name);
  if (db.categories.some((c) => c.slug === slug)) {
    res.status(409).json({ error: 'Category already exists.' });
    return;
  }
  const cat = {
    id: `cat-${slug}-${crypto.randomUUID().slice(0, 4)}`,
    name,
    slug,
    description: description || `${name} games and curated releases.`,
    accent,
  };
  db.categories.push(cat);
  saveDatabase(db);
  broadcastSyncEvent('categories:updated', { category: cat });
  res.status(201).json({ category: cat });
});

app.delete('/api/admin/categories/:id', requireAdmin, (req, res) => {
  const db = loadDatabase();
  const idx = db.categories.findIndex((c) => c.id === req.params.id);
  if (idx === -1) {
    res.status(404).json({ error: 'Category not found.' });
    return;
  }
  const [removed] = db.categories.splice(idx, 1);
  saveDatabase(db);
  broadcastSyncEvent('categories:updated', { deletedId: removed.id });
  res.json({ ok: true });
});

app.post('/api/admin/notifications', requireAdmin, (req, res) => {
  const title = typeof req.body?.title === 'string' ? req.body.title.trim().slice(0, 100) : '';
  const body = typeof req.body?.body === 'string' ? req.body.body.trim().slice(0, 300) : '';
  const type = ['newReleases', 'newlyAdded', 'featuredGames', 'announcements'].includes(req.body?.type)
    ? req.body.type
    : 'announcements';
  if (!title || !body) {
    res.status(400).json({ error: 'Notification title and message are required.' });
    return;
  }
  const db = loadDatabase();
  const notif: AppNotification = {
    id: `notif-${crypto.randomUUID().slice(0, 8)}`,
    type,
    title,
    body,
    createdAt: new Date().toISOString(),
  };
  db.notifications.unshift(notif);
  db.notifications = db.notifications.slice(0, 40);
  saveDatabase(db);
  broadcastSyncEvent('notifications:updated', { notification: notif });
  res.status(201).json({ notification: notif });
});

// Automatic Metadata Retrieval for Add Games by Link (SSRF-Hardened)
app.post('/api/admin/fetch-metadata', requireAdmin, async (req, res) => {
  const rawUrl = typeof req.body?.url === 'string' ? req.body.url.trim() : '';
  if (!rawUrl) {
    res.status(400).json({ error: 'A game or store URL is required.' });
    return;
  }

  let safeUrl: URL;
  try {
    safeUrl = await validatePublicFetchUrl(rawUrl);
  } catch (err) {
    res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid URL.' });
    return;
  }

  const host = safeUrl.hostname.toLowerCase();
  let detectedSourceType: DownloadSourceType = 'Official Website';
  let detectedPlatform: PlatformType = 'Cross-Platform';
  if (host.includes('play.google.com')) {
    detectedSourceType = 'Official Android Store';
    detectedPlatform = 'Android';
  } else if (host.includes('steampowered.com') || host.includes('epicgames.com') || host.includes('gog.com')) {
    detectedSourceType = 'Official PC Store';
    detectedPlatform = 'PC';
  } else if (host.includes('itch.io') || host.includes('crazygames.com') || host.includes('poki.com')) {
    detectedSourceType = 'Browser Game';
    detectedPlatform = 'Browser';
  } else if (safeUrl.pathname.toLowerCase().endsWith('.apk') || host.includes('f-droid.org')) {
    detectedSourceType = 'Authorized APK';
    detectedPlatform = 'Android';
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const response = await fetch(safeUrl.toString(), {
      signal: controller.signal,
      headers: {
        'User-Agent': 'GameverseStoreMetadataBot/1.0 (+https://gameverse.store)',
        Accept: 'text/html,application/xhtml+xml',
      },
    });
    clearTimeout(timer);

    const html = (await response.text()).slice(0, 250000);
    const extractMeta = (pattern: RegExp) => {
      const match = html.match(pattern);
      return match?.[1]?.replace(/\s+/g, ' ').trim() || '';
    };

    const ogTitle =
      extractMeta(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
      extractMeta(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:title["']/i);
    const htmlTitle = extractMeta(/<title[^>]*>([^<]+)<\/title>/i);
    const ogDesc =
      extractMeta(/<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)["']/i) ||
      extractMeta(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i);
    const ogImage =
      extractMeta(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
      extractMeta(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i);
    const iconHref = extractMeta(/<link[^>]+rel=["'][^"']*icon[^"']*["'][^>]+href=["']([^"']+)["']/i);

    const resolveSafe = (candidate: string) => {
      if (!candidate) return '';
      try {
        const u = new URL(candidate, safeUrl);
        return isSafeExternalUrl(u.toString()) ? u.toString() : '';
      } catch {
        return '';
      }
    };

    res.json({
      metadata: {
        name: (ogTitle || htmlTitle).slice(0, 100),
        description: ogDesc.slice(0, 600),
        coverUrl: resolveSafe(ogImage),
        iconUrl: resolveSafe(iconHref) || resolveSafe(ogImage),
        officialWebsiteUrl: safeUrl.origin,
        downloadSourceType: detectedSourceType,
        platform: detectedPlatform,
      },
    });
  } catch {
    res.json({
      metadata: {
        name: '',
        description: '',
        coverUrl: '',
        iconUrl: '',
        officialWebsiteUrl: safeUrl.origin,
        downloadSourceType: detectedSourceType,
        platform: detectedPlatform,
      },
      notice: 'Host blocked automated scraping; fill remaining details manually.',
    });
  }
});

// Wix CMS & Velo Synchronization Bridge Routes
app.get('/api/wix/status', requireAdmin, (_req, res) => {
  const db = loadDatabase();
  const wixSiteIdConfigured = Boolean(process.env.WIX_SITE_ID && process.env.WIX_SITE_ID.trim());
  const wixApiKeyConfigured = Boolean(process.env.WIX_API_KEY && process.env.WIX_API_KEY.trim());
  const wixVeloUrl = db.wixVeloUrl || process.env.WIX_VELO_SYNC_URL || '';

  res.json({
    status: {
      mode: wixSiteIdConfigured && wixApiKeyConfigured ? 'wix-connected' : 'shared-cms',
      wixSiteIdConfigured,
      wixApiKeyConfigured,
      wixVeloUrlConfigured: Boolean(wixVeloUrl),
      wixVeloUrl,
      lastSyncedAt: db.lastWixSyncAt,
      lastSyncSummary: db.lastWixSyncSummary,
    },
  });
});

app.post('/api/wix/config', requireAdmin, async (req, res) => {
  const veloUrl = typeof req.body?.wixVeloUrl === 'string' ? req.body.wixVeloUrl.trim() : '';
  if (veloUrl) {
    try {
      await validatePublicFetchUrl(veloUrl);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Invalid Wix Velo URL.' });
      return;
    }
  }
  const db = loadDatabase();
  db.wixVeloUrl = veloUrl;
  saveDatabase(db);
  res.json({ ok: true, wixVeloUrl: veloUrl });
});

app.post('/api/wix/sync', requireAdmin, async (_req, res) => {
  const db = loadDatabase();
  const siteId = process.env.WIX_SITE_ID?.trim();
  const apiKey = process.env.WIX_API_KEY?.trim();
  const veloUrl = db.wixVeloUrl || process.env.WIX_VELO_SYNC_URL?.trim();

  let summary = `Shared CMS synchronized (${db.games.length} titles, ${db.categories.length} categories).`;

  if (siteId && apiKey) {
    try {
      const wixRes = await fetch('https://www.wixapis.com/wix-data/v2/items/query', {
        method: 'POST',
        headers: {
          Authorization: apiKey,
          'wix-site-id': siteId,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ dataCollectionId: 'Games', query: { paging: { limit: 100 } } }),
      });
      if (wixRes.ok) {
        const wixJson = (await wixRes.json()) as { dataItems?: Array<{ data?: Partial<GameItem> }> };
        const count = Array.isArray(wixJson.dataItems) ? wixJson.dataItems.length : 0;
        summary = `Connected Wix CMS Data API synced (${count} Wix items inspected, ${db.games.length} active catalog titles).`;
      } else {
        summary = `Wix Data API returned HTTP ${wixRes.status}; local shared CMS remains active.`;
      }
    } catch {
      summary = 'Wix Data API unreachable; local shared CMS remains active.';
    }
  } else if (veloUrl) {
    try {
      const safeVelo = await validatePublicFetchUrl(veloUrl);
      const veloRes = await fetch(safeVelo.toString(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ games: db.games, categories: db.categories }),
      });
      summary = veloRes.ok
        ? `Synchronized ${db.games.length} games with Wix Velo endpoint.`
        : `Wix Velo endpoint responded HTTP ${veloRes.status}; shared CMS remains active.`;
    } catch {
      summary = 'Wix Velo endpoint unreachable; shared CMS remains active.';
    }
  }

  db.lastWixSyncAt = new Date().toISOString();
  db.lastWixSyncSummary = summary;
  saveDatabase(db);
  broadcastSyncEvent('games:updated', { action: 'wix-sync', lastSyncedAt: db.lastWixSyncAt });

  res.json({
    ok: true,
    lastSyncedAt: db.lastWixSyncAt,
    summary,
  });
});

async function startServer() {
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`GAMEVERSE STORE server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start GAMEVERSE STORE server:', err);
  process.exit(1);
});
