export type PlatformType = 'Android' | 'PC' | 'Browser' | 'Cross-Platform';

export type DownloadSourceType =
  | 'Authorized APK'
  | 'Official Android Store'
  | 'Official PC Store'
  | 'Browser Game'
  | 'Official Website';

export type PublishStatus = 'published' | 'draft';

export type GameBadgeTag =
  | 'Featured'
  | 'Trending'
  | 'Popular'
  | 'Recently Added'
  | 'Free'
  | 'Offline'
  | 'Multiplayer'
  | 'Open-World'
  | 'Racing';

export interface GameReview {
  id: string;
  userId: string;
  userName: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface GameItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  platforms: PlatformType[];
  developer: string;
  size: string;
  price: number;
  rating: number;
  reviewCount: number;
  downloadClicks: number;
  iconUrl: string;
  coverUrl: string;
  screenshotUrls: string[];
  downloadUrl: string;
  downloadSourceType: DownloadSourceType;
  officialWebsiteUrl: string;
  publishStatus: PublishStatus;
  isFeatured: boolean;
  isTrending: boolean;
  isPopular: boolean;
  tags: GameBadgeTag[];
  accentColor: string;
  createdAt: string;
  updatedAt: string;
  reviews: GameReview[];
}

export interface GameCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  accent: string;
}

export interface NotificationPrefs {
  newReleases: boolean;
  newlyAdded: boolean;
  featuredGames: boolean;
  announcements: boolean;
}

export interface PrivacySettings {
  showProfilePublicly: boolean;
  syncRecentlyViewed: boolean;
  personalizedRecommendations: boolean;
}

export interface AppNotification {
  id: string;
  type: keyof NotificationPrefs;
  title: string;
  body: string;
  gameId?: string;
  createdAt: string;
}

export interface CartItem {
  gameId: string;
  addedAt: string;
}

export interface UserProfile {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string;
  role: 'user' | 'admin';
  wishlist: string[];
  favorites: string[];
  cart: CartItem[];
  recentlyViewed: string[];
  notificationPrefs: NotificationPrefs;
  privacySettings: PrivacySettings;
  darkTheme: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AdminMetrics {
  totalGames: number;
  publishedGames: number;
  draftGames: number;
  registeredUsers: number;
  totalDownloadClicks: number;
}

export interface WixSyncStatus {
  mode: 'shared-cms' | 'wix-connected';
  wixSiteIdConfigured: boolean;
  wixApiKeyConfigured: boolean;
  wixVeloUrlConfigured: boolean;
  wixVeloUrl: string;
  lastSyncedAt: string | null;
  lastSyncSummary: string;
}

export type NavTab = 'home' | 'explore' | 'categories' | 'wishlist' | 'profile';
