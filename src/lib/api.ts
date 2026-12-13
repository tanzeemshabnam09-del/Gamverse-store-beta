import type {
  AdminMetrics,
  AppNotification,
  CartItem,
  GameCategory,
  GameItem,
  NotificationPrefs,
  PrivacySettings,
  UserProfile,
  WixSyncStatus,
} from '../types/gameverse';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}, token?: string | null): Promise<T> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...((options.headers as Record<string, string>) || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError(data?.error || `Request failed (${res.status})`, res.status);
  }
  return data as T;
}

export const api = {
  getGames: () => request<{ games: GameItem[] }>('/api/games'),
  getGame: (id: string, token?: string | null) => request<{ game: GameItem }>(`/api/games/${encodeURIComponent(id)}`, {}, token),
  recordDownloadClick: (id: string) =>
    request<{ ok: boolean; downloadClicks: number; downloadUrl: string; downloadSourceType: string }>(
      `/api/games/${encodeURIComponent(id)}/click`,
      { method: 'POST' }
    ),
  postReview: (id: string, rating: number, comment: string, token: string) =>
    request<{ game: GameItem }>(`/api/games/${encodeURIComponent(id)}/reviews`, {
      method: 'POST',
      body: JSON.stringify({ rating, comment }),
    }, token),
  getCategories: () => request<{ categories: GameCategory[] }>('/api/categories'),
  getNotifications: () => request<{ notifications: AppNotification[] }>('/api/notifications'),

  // Auth
  register: (email: string, password: string, displayName: string) =>
    request<{ token: string; user: UserProfile }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, displayName }),
    }),
  login: (email: string, password: string) =>
    request<{ token: string; user: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),
  forgotPassword: (email: string) =>
    request<{ ok: boolean; message: string; verificationCode?: string }>('/api/auth/forgot-password', {
      method: 'POST',
      body: JSON.stringify({ email }),
    }),
  resetPassword: (email: string, code: string, newPassword: string) =>
    request<{ ok: boolean; message: string }>('/api/auth/reset-password', {
      method: 'POST',
      body: JSON.stringify({ email, code, newPassword }),
    }),

  // Admin Auth
  getAdminStatus: () =>
    request<{ adminClaimed: boolean; envEmailConfigured: boolean; envPasscodeConfigured: boolean }>('/api/auth/admin-status'),
  claimAdmin: (email: string, password: string, displayName: string) =>
    request<{ token: string; user: UserProfile }>('/api/auth/claim-admin', {
      method: 'POST',
      body: JSON.stringify({ email, password, displayName }),
    }),
  adminLogin: (email: string, password: string) =>
    request<{ token: string; user: UserProfile }>('/api/auth/admin-login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    }),

  // User Profile & Sync
  getMe: (token: string) => request<{ user: UserProfile }>('/api/user/me', {}, token),
  updateProfile: (
    patch: Partial<{
      displayName: string;
      avatarUrl: string;
      darkTheme: boolean;
      notificationPrefs: NotificationPrefs;
      privacySettings: PrivacySettings;
    }>,
    token: string
  ) =>
    request<{ user: UserProfile }>(
      '/api/user/me',
      { method: 'PATCH', body: JSON.stringify(patch) },
      token
    ),
  syncUserCollections: (
    payload: Partial<{
      wishlist: string[];
      favorites: string[];
      cart: CartItem[];
      recentlyViewed: string[];
    }>,
    token: string
  ) =>
    request<{ user: UserProfile }>(
      '/api/user/sync',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  // Admin Dashboard
  getAdminMetrics: (token: string) => request<{ metrics: AdminMetrics }>('/api/admin/metrics', {}, token),
  getAdminGames: (token: string) => request<{ games: GameItem[] }>('/api/admin/games', {}, token),
  createGame: (payload: Record<string, unknown>, token: string) =>
    request<{ game: GameItem }>('/api/admin/games', { method: 'POST', body: JSON.stringify(payload) }, token),
  updateGame: (id: string, payload: Record<string, unknown>, token: string) =>
    request<{ game: GameItem }>(`/api/admin/games/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(payload) }, token),
  deleteGame: (id: string, token: string) =>
    request<{ ok: boolean; deletedId: string }>(`/api/admin/games/${encodeURIComponent(id)}`, { method: 'DELETE' }, token),
  createCategory: (name: string, description: string, accent: string, token: string) =>
    request<{ category: GameCategory }>('/api/admin/categories', { method: 'POST', body: JSON.stringify({ name, description, accent }) }, token),
  deleteCategory: (id: string, token: string) =>
    request<{ ok: boolean }>(`/api/admin/categories/${encodeURIComponent(id)}`, { method: 'DELETE' }, token),
  broadcastNotification: (title: string, body: string, type: keyof NotificationPrefs, token: string) =>
    request<{ notification: AppNotification }>('/api/admin/notifications', { method: 'POST', body: JSON.stringify({ title, body, type }) }, token),
  fetchUrlMetadata: (url: string, token: string) =>
    request<{
      metadata: {
        name: string;
        description: string;
        coverUrl: string;
        iconUrl: string;
        officialWebsiteUrl: string;
        downloadSourceType: string;
        platform: string;
      };
      notice?: string;
    }>('/api/admin/fetch-metadata', { method: 'POST', body: JSON.stringify({ url }) }, token),

  // Wix Sync
  getWixStatus: (token: string) => request<{ status: WixSyncStatus }>('/api/wix/status', {}, token),
  saveWixConfig: (wixVeloUrl: string, token: string) =>
    request<{ ok: boolean; wixVeloUrl: string }>('/api/wix/config', { method: 'POST', body: JSON.stringify({ wixVeloUrl }) }, token),
  triggerWixSync: (token: string) =>
    request<{ ok: boolean; lastSyncedAt: string; summary: string }>('/api/wix/sync', { method: 'POST' }, token),
};
