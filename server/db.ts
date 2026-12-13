import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AppNotification,
  GameCategory,
  GameItem,
  NotificationPrefs,
  PrivacySettings,
  UserProfile,
} from '../src/types/gameverse.ts';

export interface StoredUser extends UserProfile {
  passwordHash: string;
  resetCodeHash?: string;
  resetCodeExpiresAt?: number;
}

export interface DatabaseState {
  games: GameItem[];
  categories: GameCategory[];
  users: StoredUser[];
  notifications: AppNotification[];
  authorizedAdminEmail: string | null;
  wixVeloUrl: string;
  lastWixSyncAt: string | null;
  lastWixSyncSummary: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'gameverse-db.json');

const SEED_CATEGORIES: GameCategory[] = [
  { id: 'cat-racing', name: 'Racing', slug: 'racing', description: 'High-speed street, drift, and off-road circuits.', accent: '#00D4FF' },
  { id: 'cat-open-world', name: 'Open-World', slug: 'open-world', description: 'Expansive sandboxes, frontiers, and seamless realms.', accent: '#A855F7' },
  { id: 'cat-action-rpg', name: 'Action RPG', slug: 'action-rpg', description: 'Story-driven combat, progression, and boss encounters.', accent: '#6366F1' },
  { id: 'cat-multiplayer', name: 'Multiplayer', slug: 'multiplayer', description: 'Competitive squads, arenas, and co-op raids.', accent: '#38BDF8' },
  { id: 'cat-offline', name: 'Offline', slug: 'offline', description: 'Full campaigns and survival runs playable without Wi-Fi.', accent: '#818CF8' },
  { id: 'cat-esports', name: 'Esports', slug: 'esports', description: 'Ranked competitive shooters and tactical arenas.', accent: '#C084FC' },
  { id: 'cat-strategy', name: 'Strategy', slug: 'strategy', description: 'Fleet command, base defense, and grand tactics.', accent: '#22D3EE' },
  { id: 'cat-indie', name: 'Indie', slug: 'indie', description: 'Hand-crafted experimental and arcade experiences.', accent: '#E879F9' },
];

const nowIso = () => new Date().toISOString();

const SEED_GAMES: GameItem[] = [
  {
    id: 'game-cyber-drift-x',
    name: 'Cyber Drift X',
    slug: 'cyber-drift-x',
    description:
      'Tear through rain-drenched metropolitan expressways in custom electric hypercars. Features dynamic weather physics, cockpit telemetry, asynchronous ghost battles, and full controller support across Android and PC.',
    category: 'Racing',
    platforms: ['Android', 'PC', 'Cross-Platform'],
    developer: 'Apex Velocity Studios',
    size: '1.8 GB',
    price: 0,
    rating: 4.8,
    reviewCount: 2410,
    downloadClicks: 18420,
    iconUrl: '/src/assets/images/game_cyber_drift_hero_1796302325004.jpg',
    coverUrl: '/src/assets/images/game_cyber_drift_hero_1796302325004.jpg',
    screenshotUrls: [
      '/src/assets/images/game_cyber_drift_hero_1796302325004.jpg',
      '/src/assets/images/game_iron_horizon_cover_1796302327814.jpg',
    ],
    downloadUrl: 'https://play.google.com/store/apps',
    downloadSourceType: 'Official Android Store',
    officialWebsiteUrl: 'https://www.android.com/intl/en_us/games/',
    publishStatus: 'published',
    isFeatured: true,
    isTrending: true,
    isPopular: true,
    tags: ['Featured', 'Trending', 'Popular', 'Free', 'Racing', 'Multiplayer'],
    accentColor: '#00D4FF',
    createdAt: '2026-11-28T10:00:00.000Z',
    updatedAt: '2026-12-01T12:00:00.000Z',
    reviews: [
      {
        id: 'rev-1',
        userId: 'seed-user-1',
        userName: 'Kenji T.',
        rating: 5,
        comment: 'Silky 120fps drifting on mobile and zero pay-to-win walls.',
        createdAt: '2026-11-30T09:15:00.000Z',
      },
    ],
  },
  {
    id: 'game-aether-odyssey',
    name: 'Aether Odyssey',
    slug: 'aether-odyssey',
    description:
      'Explore fractured orbital continents and ancient obsidian monoliths in a seamless sci-fi open-world RPG. Craft modular exosuits, glide across bioluminescent canyons, and synchronize your save file between mobile and desktop.',
    category: 'Open-World',
    platforms: ['Android', 'PC', 'Cross-Platform'],
    developer: 'Solstice Interactive',
    size: '4.6 GB',
    price: 0,
    rating: 4.9,
    reviewCount: 4120,
    downloadClicks: 29540,
    iconUrl: '/src/assets/images/game_aether_odyssey_cover_1796302326743.jpg',
    coverUrl: '/src/assets/images/game_aether_odyssey_cover_1796302326743.jpg',
    screenshotUrls: [
      '/src/assets/images/game_aether_odyssey_cover_1796302326743.jpg',
      '/src/assets/images/game_mythic_realm_cover_1796302327832.jpg',
    ],
    downloadUrl: 'https://store.steampowered.com/',
    downloadSourceType: 'Official PC Store',
    officialWebsiteUrl: 'https://store.steampowered.com/',
    publishStatus: 'published',
    isFeatured: true,
    isTrending: true,
    isPopular: true,
    tags: ['Featured', 'Trending', 'Popular', 'Free', 'Open-World'],
    accentColor: '#A855F7',
    createdAt: '2026-11-26T08:30:00.000Z',
    updatedAt: '2026-12-01T14:20:00.000Z',
    reviews: [
      {
        id: 'rev-2',
        userId: 'seed-user-2',
        userName: 'Elena R.',
        rating: 5,
        comment: 'The canyon traversal and cross-save sync feel truly next-gen.',
        createdAt: '2026-11-29T18:40:00.000Z',
      },
    ],
  },
  {
    id: 'game-shadow-protocol',
    name: 'Shadow Protocol: Zero',
    slug: 'shadow-protocol-zero',
    description:
      'Tactical 5v5 stealth extraction built for competitive mobile and PC squads. Master acoustic gadgets, vertical rooftop infiltration, and zero-latency ranked matchmaking.',
    category: 'Multiplayer',
    platforms: ['PC', 'Android'],
    developer: 'Vanguard Works',
    size: '2.9 GB',
    price: 14.99,
    rating: 4.7,
    reviewCount: 1850,
    downloadClicks: 14120,
    iconUrl: '/src/assets/images/game_shadow_protocol_cover_1796302325812.jpg',
    coverUrl: '/src/assets/images/game_shadow_protocol_cover_1796302325812.jpg',
    screenshotUrls: [
      '/src/assets/images/game_shadow_protocol_cover_1796302325812.jpg',
      '/src/assets/images/game_starforge_arena_cover_1796302327357.jpg',
    ],
    downloadUrl: 'https://store.epicgames.com/',
    downloadSourceType: 'Official PC Store',
    officialWebsiteUrl: 'https://store.epicgames.com/',
    publishStatus: 'published',
    isFeatured: true,
    isTrending: true,
    isPopular: false,
    tags: ['Featured', 'Trending', 'Multiplayer', 'Recently Added'],
    accentColor: '#38BDF8',
    createdAt: '2026-12-01T09:00:00.000Z',
    updatedAt: '2026-12-02T09:00:00.000Z',
    reviews: [],
  },
  {
    id: 'game-iron-horizon',
    name: 'Iron Horizon Rally',
    slug: 'iron-horizon-rally',
    description:
      'Full offline campaign across volcanic canyons, salt flats, and storm-swept ridges. Tune suspension, armor plates, and twin-turbo drivetrains without requiring an active internet connection.',
    category: 'Offline',
    platforms: ['Android', 'PC'],
    developer: 'Redline Foundry',
    size: '1.1 GB',
    price: 4.99,
    rating: 4.6,
    reviewCount: 980,
    downloadClicks: 8930,
    iconUrl: '/src/assets/images/game_iron_horizon_cover_1796302327814.jpg',
    coverUrl: '/src/assets/images/game_iron_horizon_cover_1796302327814.jpg',
    screenshotUrls: [
      '/src/assets/images/game_iron_horizon_cover_1796302327814.jpg',
      '/src/assets/images/game_cyber_drift_hero_1796302325004.jpg',
    ],
    downloadUrl: 'https://play.google.com/store/apps',
    downloadSourceType: 'Official Android Store',
    officialWebsiteUrl: 'https://play.google.com/store/apps',
    publishStatus: 'published',
    isFeatured: false,
    isTrending: false,
    isPopular: true,
    tags: ['Popular', 'Offline', 'Racing'],
    accentColor: '#F59E0B',
    createdAt: '2026-11-22T15:00:00.000Z',
    updatedAt: '2026-11-25T10:00:00.000Z',
    reviews: [],
  },
  {
    id: 'game-starforge-arena',
    name: 'Starforge Arena',
    slug: 'starforge-arena',
    description:
      'Zero-gravity mech combat in orbital coliseums. Free-to-play ranked ladders, customizable thruster rigs, and cross-platform tournaments directly from mobile or PC.',
    category: 'Esports',
    platforms: ['PC', 'Browser', 'Android'],
    developer: 'Helios Esports Lab',
    size: '840 MB',
    price: 0,
    rating: 4.8,
    reviewCount: 3190,
    downloadClicks: 22650,
    iconUrl: '/src/assets/images/game_starforge_arena_cover_1796302327357.jpg',
    coverUrl: '/src/assets/images/game_starforge_arena_cover_1796302327357.jpg',
    screenshotUrls: [
      '/src/assets/images/game_starforge_arena_cover_1796302327357.jpg',
      '/src/assets/images/game_aether_odyssey_cover_1796302326743.jpg',
    ],
    downloadUrl: 'https://itch.io/games/html5',
    downloadSourceType: 'Browser Game',
    officialWebsiteUrl: 'https://itch.io/games',
    publishStatus: 'published',
    isFeatured: true,
    isTrending: true,
    isPopular: true,
    tags: ['Featured', 'Trending', 'Popular', 'Free', 'Multiplayer', 'Recently Added'],
    accentColor: '#C084FC',
    createdAt: '2026-12-02T07:00:00.000Z',
    updatedAt: '2026-12-02T11:00:00.000Z',
    reviews: [],
  },
  {
    id: 'game-mythic-realm',
    name: 'Mythic Realm: Runeborn',
    slug: 'mythic-realm-runeborn',
    description:
      'Traverse cursed pine sanctuaries and unlock forgotten rune blades in an atmospheric offline-ready dark fantasy action RPG with handcrafted dungeon encounters.',
    category: 'Action RPG',
    platforms: ['Android', 'PC'],
    developer: 'Obsidian Spire',
    size: '3.2 GB',
    price: 9.99,
    rating: 4.7,
    reviewCount: 1540,
    downloadClicks: 11290,
    iconUrl: '/src/assets/images/game_mythic_realm_cover_1796302327832.jpg',
    coverUrl: '/src/assets/images/game_mythic_realm_cover_1796302327832.jpg',
    screenshotUrls: [
      '/src/assets/images/game_mythic_realm_cover_1796302327832.jpg',
      '/src/assets/images/game_aether_odyssey_cover_1796302326743.jpg',
    ],
    downloadUrl: 'https://f-droid.org/',
    downloadSourceType: 'Authorized APK',
    officialWebsiteUrl: 'https://f-droid.org/',
    publishStatus: 'published',
    isFeatured: false,
    isTrending: false,
    isPopular: true,
    tags: ['Popular', 'Offline', 'Open-World', 'Recently Added'],
    accentColor: '#38BDF8',
    createdAt: '2026-11-30T14:00:00.000Z',
    updatedAt: '2026-12-01T16:00:00.000Z',
    reviews: [],
  },
  {
    id: 'game-velocity-apex',
    name: 'Velocity Apex GP',
    slug: 'velocity-apex-gp',
    description:
      'Formula prototype telemetry racing built for touchscreen tilt and gamepad precision. Compete in weekly time-attack circuits with zero microtransactions.',
    category: 'Racing',
    platforms: ['Android', 'Browser'],
    developer: 'Kinetix Mobile',
    size: '420 MB',
    price: 0,
    rating: 4.5,
    reviewCount: 740,
    downloadClicks: 6540,
    iconUrl: '/src/assets/images/game_cyber_drift_hero_1796302325004.jpg',
    coverUrl: '/src/assets/images/game_cyber_drift_hero_1796302325004.jpg',
    screenshotUrls: ['/src/assets/images/game_cyber_drift_hero_1796302325004.jpg'],
    downloadUrl: 'https://itch.io/games/tag-racing',
    downloadSourceType: 'Browser Game',
    officialWebsiteUrl: 'https://itch.io/',
    publishStatus: 'published',
    isFeatured: false,
    isTrending: false,
    isPopular: false,
    tags: ['Free', 'Racing', 'Offline', 'Recently Added'],
    accentColor: '#00D4FF',
    createdAt: '2026-12-02T03:00:00.000Z',
    updatedAt: '2026-12-02T03:00:00.000Z',
    reviews: [],
  },
  {
    id: 'game-nebula-frontier',
    name: 'Nebula Frontier',
    slug: 'nebula-frontier',
    description:
      'Command orbital colonies, trade across star sectors, and play solo offline or co-op skirmishes across PC and Android tablets.',
    category: 'Strategy',
    platforms: ['PC', 'Android'],
    developer: 'Parallax Collective',
    size: '1.4 GB',
    price: 0,
    rating: 4.6,
    reviewCount: 1120,
    downloadClicks: 7810,
    iconUrl: '/src/assets/images/game_aether_odyssey_cover_1796302326743.jpg',
    coverUrl: '/src/assets/images/game_aether_odyssey_cover_1796302326743.jpg',
    screenshotUrls: ['/src/assets/images/game_aether_odyssey_cover_1796302326743.jpg'],
    downloadUrl: 'https://www.gog.com/',
    downloadSourceType: 'Official PC Store',
    officialWebsiteUrl: 'https://www.gog.com/',
    publishStatus: 'published',
    isFeatured: false,
    isTrending: true,
    isPopular: false,
    tags: ['Free', 'Open-World', 'Offline', 'Trending'],
    accentColor: '#818CF8',
    createdAt: '2026-11-29T11:00:00.000Z',
    updatedAt: '2026-11-29T11:00:00.000Z',
    reviews: [],
  },
];

const SEED_NOTIFICATIONS: AppNotification[] = [
  {
    id: 'notif-1',
    type: 'newReleases',
    title: 'Starforge Arena Season 1 Live',
    body: 'Zero-gravity 5v5 mech ladders and cross-play sync are now live on Android, PC, and Browser.',
    gameId: 'game-starforge-arena',
    createdAt: '2026-12-02T08:00:00.000Z',
  },
  {
    id: 'notif-2',
    type: 'featuredGames',
    title: 'Featured Pick: Cyber Drift X',
    body: 'Experience 120Hz rain-slicked expressway drifting with synchronized ghost leaderboards.',
    gameId: 'game-cyber-drift-x',
    createdAt: '2026-12-01T18:00:00.000Z',
  },
  {
    id: 'notif-3',
    type: 'announcements',
    title: 'Cross-Platform Wishlist & Cart Sync Active',
    body: 'Saved games, favorites, and cart items now sync immediately across the website and mobile app.',
    createdAt: '2026-11-30T12:00:00.000Z',
  },
];

export const defaultNotificationPrefs = (): NotificationPrefs => ({
  newReleases: true,
  newlyAdded: true,
  featuredGames: true,
  announcements: true,
});

export const defaultPrivacySettings = (): PrivacySettings => ({
  showProfilePublicly: true,
  syncRecentlyViewed: true,
  personalizedRecommendations: true,
});

function createInitialState(): DatabaseState {
  return {
    games: SEED_GAMES,
    categories: SEED_CATEGORIES,
    users: [],
    notifications: SEED_NOTIFICATIONS,
    authorizedAdminEmail: process.env.ADMIN_EMAIL ? process.env.ADMIN_EMAIL.trim().toLowerCase() : null,
    wixVeloUrl: process.env.WIX_VELO_SYNC_URL ? process.env.WIX_VELO_SYNC_URL.trim() : '',
    lastWixSyncAt: null,
    lastWixSyncSummary: 'Shared Gameverse CMS active',
  };
}

let dbCache: DatabaseState | null = null;

export function loadDatabase(): DatabaseState {
  if (dbCache) return dbCache;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as DatabaseState;
      if (Array.isArray(parsed.games) && Array.isArray(parsed.categories) && Array.isArray(parsed.users)) {
        if (process.env.ADMIN_EMAIL) {
          parsed.authorizedAdminEmail = process.env.ADMIN_EMAIL.trim().toLowerCase();
        }
        dbCache = parsed;
        return dbCache;
      }
    }
  } catch (err) {
    console.error('Failed to read database, initializing seed state:', err);
  }
  dbCache = createInitialState();
  saveDatabase(dbCache);
  return dbCache;
}

export function saveDatabase(state: DatabaseState): void {
  dbCache = state;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${DB_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf-8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const keyBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== keyBuf.length) return false;
    return crypto.timingSafeEqual(derived, keyBuf);
  } catch {
    return false;
  }
}

export function sanitizeUser(user: StoredUser): UserProfile {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    role: user.role,
    wishlist: user.wishlist || [],
    favorites: user.favorites || [],
    cart: user.cart || [],
    recentlyViewed: user.recentlyViewed || [],
    notificationPrefs: user.notificationPrefs || defaultNotificationPrefs(),
    privacySettings: user.privacySettings || defaultPrivacySettings(),
    darkTheme: user.darkTheme !== false,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt || nowIso(),
  };
}
