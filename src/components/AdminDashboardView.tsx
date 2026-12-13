import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  Edit3,
  Globe,
  Link2,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Send,
  Star,
  Trash2,
} from 'lucide-react';
import type {
  AdminMetrics,
  DownloadSourceType,
  GameCategory,
  GameItem,
  NotificationPrefs,
  PlatformType,
  PublishStatus,
  UserProfile,
  WixSyncStatus,
} from '../types/gameverse';
import { api } from '../lib/api';

interface AdminDashboardViewProps {
  user: UserProfile | null;
  token: string | null;
  categories: GameCategory[];
  onBackToStore: () => void;
  onAdminAuthSuccess: (token: string, user: UserProfile) => void;
  onLogout: () => void;
  onCatalogChanged: () => void;
}

const VELO_HTTP_FUNCTIONS_SNIPPET = `// Paste into Wix Studio / Editor -> Backend -> http-functions.js
import { ok, badRequest } from 'wix-http-functions';
import wixData from 'wix-data';

export async function get_gameverseGames() {
  const results = await wixData.query('Games').eq('publishStatus', 'published').limit(100).find();
  return ok({ headers: { 'Content-Type': 'application/json' }, body: { games: results.items } });
}

export async function post_gameverseSync(request) {
  try {
    const payload = await request.body.json();
    if (!Array.isArray(payload.games)) return badRequest({ body: { error: 'Invalid games payload' } });
    for (const game of payload.games) {
      await wixData.save('Games', { _id: game.id, ...game });
    }
    return ok({ body: { synced: payload.games.length } });
  } catch (err) {
    return badRequest({ body: { error: String(err) } });
  }
}`;

export const AdminDashboardView: React.FC<AdminDashboardViewProps> = ({
  user,
  token,
  categories,
  onBackToStore,
  onAdminAuthSuccess,
  onLogout,
  onCatalogChanged,
}) => {
  const [adminClaimed, setAdminClaimed] = useState<boolean | null>(null);
  const [authEmail, setAuthEmail] = useState('');
  const [authPassword, setAuthPassword] = useState('');
  const [authName, setAuthName] = useState('Store Admin');
  const [authError, setAuthError] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const [tab, setTab] = useState<'add' | 'games' | 'categories' | 'sync'>('add');
  const [metrics, setMetrics] = useState<AdminMetrics | null>(null);
  const [adminGames, setAdminGames] = useState<GameItem[]>([]);
  const [wixStatus, setWixStatus] = useState<WixSyncStatus | null>(null);
  const [veloInput, setVeloInput] = useState('');
  const [syncLoading, setSyncLoading] = useState(false);
  const [syncMessage, setSyncMessage] = useState('');
  const [copiedVelo, setCopiedVelo] = useState(false);

  // Add / Edit Game Form State
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [downloadUrl, setDownloadUrl] = useState('');
  const [officialWebsiteUrl, setOfficialWebsiteUrl] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState(categories[0]?.name || 'Racing');
  const [platforms, setPlatforms] = useState<PlatformType[]>(['Android']);
  const [downloadSourceType, setDownloadSourceType] = useState<DownloadSourceType>('Official Android Store');
  const [iconUrl, setIconUrl] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [screenshotsRaw, setScreenshotsRaw] = useState('');
  const [size, setSize] = useState('1.2 GB');
  const [developer, setDeveloper] = useState('');
  const [price, setPrice] = useState('0');
  const [publishStatus, setPublishStatus] = useState<PublishStatus>('published');
  const [isFeatured, setIsFeatured] = useState(false);
  const [isTrending, setIsTrending] = useState(true);
  const [isPopular, setIsPopular] = useState(false);
  const [fetchingMeta, setFetchingMeta] = useState(false);
  const [formMessage, setFormMessage] = useState('');
  const [formError, setFormError] = useState('');
  const [savingGame, setSavingGame] = useState(false);

  // Category Form
  const [newCatName, setNewCatName] = useState('');
  const [newCatDesc, setNewCatDesc] = useState('');
  const [newCatAccent, setNewCatAccent] = useState('#A855F7');

  // Notification Broadcast
  const [notifTitle, setNotifTitle] = useState('');
  const [notifBody, setNotifBody] = useState('');
  const [notifType, setNotifType] = useState<keyof NotificationPrefs>('newReleases');
  const [notifMsg, setNotifMsg] = useState('');

  const isAuthorizedAdmin = Boolean(user && token && user.role === 'admin');

  useEffect(() => {
    api.getAdminStatus().then((res) => setAdminClaimed(res.adminClaimed)).catch(() => setAdminClaimed(true));
  }, []);

  const loadAdminData = async (authToken: string) => {
    try {
      const [mRes, gRes, wRes] = await Promise.all([
        api.getAdminMetrics(authToken),
        api.getAdminGames(authToken),
        api.getWixStatus(authToken),
      ]);
      setMetrics(mRes.metrics);
      setAdminGames(gRes.games);
      setWixStatus(wRes.status);
      setVeloInput(wRes.status.wixVeloUrl || '');
    } catch {
      // Handled via UI state
    }
  };

  useEffect(() => {
    if (isAuthorizedAdmin && token) {
      loadAdminData(token);
    }
  }, [isAuthorizedAdmin, token]);

  const handleAdminAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthLoading(true);
    try {
      if (adminClaimed === false) {
        const res = await api.claimAdmin(authEmail, authPassword, authName);
        setAdminClaimed(true);
        onAdminAuthSuccess(res.token, res.user);
      } else {
        const res = await api.adminLogin(authEmail, authPassword);
        onAdminAuthSuccess(res.token, res.user);
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Admin authentication failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleFetchMetadata = async () => {
    if (!token || !downloadUrl.trim()) return;
    setFetchingMeta(true);
    setFormError('');
    setFormMessage('');
    try {
      const res = await api.fetchUrlMetadata(downloadUrl.trim(), token);
      if (res.metadata.name && !name) setName(res.metadata.name);
      if (res.metadata.description && !description) setDescription(res.metadata.description);
      if (res.metadata.coverUrl && !coverUrl) setCoverUrl(res.metadata.coverUrl);
      if (res.metadata.iconUrl && !iconUrl) setIconUrl(res.metadata.iconUrl);
      if (res.metadata.officialWebsiteUrl && !officialWebsiteUrl) {
        setOfficialWebsiteUrl(res.metadata.officialWebsiteUrl);
      }
      if (res.metadata.downloadSourceType) {
        setDownloadSourceType(res.metadata.downloadSourceType as DownloadSourceType);
      }
      if (res.metadata.platform && !platforms.includes(res.metadata.platform as PlatformType)) {
        setPlatforms([res.metadata.platform as PlatformType]);
      }
      setFormMessage(res.notice || 'Metadata retrieved from URL. Review and save.');
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to fetch metadata.');
    } finally {
      setFetchingMeta(false);
    }
  };

  const resetGameForm = () => {
    setEditingId(null);
    setName('');
    setDownloadUrl('');
    setOfficialWebsiteUrl('');
    setDescription('');
    setCategory(categories[0]?.name || 'Racing');
    setPlatforms(['Android']);
    setDownloadSourceType('Official Android Store');
    setIconUrl('');
    setCoverUrl('');
    setScreenshotsRaw('');
    setSize('1.2 GB');
    setDeveloper('');
    setPrice('0');
    setPublishStatus('published');
    setIsFeatured(false);
    setIsTrending(true);
    setIsPopular(false);
  };

  const handleSaveGame = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingGame(true);
    setFormError('');
    setFormMessage('');

    const screenshotUrls = screenshotsRaw
      .split(/[\n,]+/)
      .map((s) => s.trim())
      .filter(Boolean);

    const payload = {
      name,
      downloadUrl,
      officialWebsiteUrl: officialWebsiteUrl || downloadUrl,
      description,
      category,
      platforms,
      downloadSourceType,
      iconUrl,
      coverUrl,
      screenshotUrls,
      size,
      developer,
      price: Number(price) || 0,
      publishStatus,
      isFeatured,
      isTrending,
      isPopular,
    };

    try {
      if (editingId) {
        await api.updateGame(editingId, payload, token);
        setFormMessage('Game updated and synchronized across website and mobile.');
      } else {
        await api.createGame(payload, token);
        setFormMessage('Game added and synchronized across website and mobile.');
      }
      resetGameForm();
      await loadAdminData(token);
      onCatalogChanged();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Could not save game.');
    } finally {
      setSavingGame(false);
    }
  };

  const handleStartEdit = (game: GameItem) => {
    setEditingId(game.id);
    setName(game.name);
    setDownloadUrl(game.downloadUrl);
    setOfficialWebsiteUrl(game.officialWebsiteUrl);
    setDescription(game.description);
    setCategory(game.category);
    setPlatforms(game.platforms);
    setDownloadSourceType(game.downloadSourceType);
    setIconUrl(game.iconUrl);
    setCoverUrl(game.coverUrl);
    setScreenshotsRaw(game.screenshotUrls.join('\n'));
    setSize(game.size);
    setDeveloper(game.developer);
    setPrice(String(game.price));
    setPublishStatus(game.publishStatus);
    setIsFeatured(game.isFeatured);
    setIsTrending(game.isTrending);
    setIsPopular(game.isPopular);
    setTab('add');
  };

  const handleToggleGameField = async (game: GameItem, patch: Record<string, unknown>) => {
    if (!token) return;
    try {
      await api.updateGame(game.id, patch, token);
      await loadAdminData(token);
      onCatalogChanged();
    } catch {
      // Ignore
    }
  };

  const handleDeleteGame = async (id: string) => {
    if (!token) return;
    try {
      await api.deleteGame(id, token);
      await loadAdminData(token);
      onCatalogChanged();
    } catch {
      // Ignore
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !newCatName.trim()) return;
    try {
      await api.createCategory(newCatName.trim(), newCatDesc.trim(), newCatAccent, token);
      setNewCatName('');
      setNewCatDesc('');
      onCatalogChanged();
    } catch {
      // Ignore
    }
  };

  const handleDeleteCategory = async (id: string) => {
    if (!token) return;
    try {
      await api.deleteCategory(id, token);
      onCatalogChanged();
    } catch {
      // Ignore
    }
  };

  const handleBroadcastNotification = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !notifTitle.trim() || !notifBody.trim()) return;
    try {
      await api.broadcastNotification(notifTitle.trim(), notifBody.trim(), notifType, token);
      setNotifTitle('');
      setNotifBody('');
      setNotifMsg('Notification pushed to all synchronized apps.');
      onCatalogChanged();
    } catch {
      setNotifMsg('Failed to broadcast notification.');
    }
  };

  const handleTriggerWixSync = async () => {
    if (!token) return;
    setSyncLoading(true);
    setSyncMessage('');
    try {
      await api.saveWixConfig(veloInput.trim(), token);
      const res = await api.triggerWixSync(token);
      setSyncMessage(res.summary);
      await loadAdminData(token);
      onCatalogChanged();
    } catch (err) {
      setSyncMessage(err instanceof Error ? err.message : 'Sync failed.');
    } finally {
      setSyncLoading(false);
    }
  };

  if (!isAuthorizedAdmin) {
    return (
      <div className="max-w-md mx-auto space-y-6 pb-10">
        <button
          type="button"
          onClick={onBackToStore}
          className="inline-flex items-center gap-2 text-xs font-semibold text-purple-500 dark:text-cyan-400 hover:underline min-h-[40px]"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Storefront
        </button>

        <div className="rounded-3xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 p-6 space-y-5">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-purple-600/15 border border-purple-500/30 flex items-center justify-center text-purple-400">
              <Lock className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
                {adminClaimed === false ? 'Claim Private Admin Account' : 'Private Admin Sign In'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {adminClaimed === false
                  ? 'First-run setup: bind your authorized administrator email and password.'
                  : 'Restricted to the authorized store administrator email.'}
              </p>
            </div>
          </div>

          <form onSubmit={handleAdminAuth} className="space-y-3.5">
            {adminClaimed === false && (
              <input
                type="text"
                value={authName}
                onChange={(e) => setAuthName(e.target.value)}
                placeholder="Administrator name"
                className="w-full min-h-[46px] px-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
              />
            )}
            <input
              type="email"
              value={authEmail}
              onChange={(e) => setAuthEmail(e.target.value)}
              placeholder="Authorized admin email"
              required
              className="w-full min-h-[46px] px-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
            />
            <input
              type="password"
              value={authPassword}
              onChange={(e) => setAuthPassword(e.target.value)}
              placeholder="Administrator password (8+ chars)"
              required
              minLength={8}
              className="w-full min-h-[46px] px-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
            />
            {authError && <p className="text-xs text-rose-400">{authError}</p>}
            <button
              type="submit"
              disabled={authLoading}
              className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-purple-600 to-cyan-500 text-sm font-semibold text-white hover:opacity-95 transition"
            >
              {authLoading
                ? 'Verifying...'
                : adminClaimed === false
                ? 'Claim & Open Admin Dashboard'
                : 'Authenticate Admin'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="font-mono text-xs text-cyan-500 dark:text-cyan-400">
            Authorized Admin · {user?.email}
          </p>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Mobile CMS Admin Dashboard
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBackToStore}
            className="min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-semibold text-slate-700 dark:text-slate-200"
          >
            Storefront
          </button>
          <button
            type="button"
            onClick={onLogout}
            className="min-h-[42px] px-4 rounded-xl bg-rose-500/15 border border-rose-500/30 text-xs font-semibold text-rose-400 inline-flex items-center gap-1.5"
          >
            <LogOut className="w-3.5 h-3.5" />
            Logout
          </button>
        </div>
      </div>

      {/* Metrics Row */}
      {metrics && (
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
          {[
            { label: 'Total Games', val: metrics.totalGames },
            { label: 'Published', val: metrics.publishedGames },
            { label: 'Drafts', val: metrics.draftGames },
            { label: 'Users', val: metrics.registeredUsers },
            { label: 'Download Clicks', val: metrics.totalDownloadClicks },
          ].map((m) => (
            <div
              key={m.label}
              className="rounded-2xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 p-4"
            >
              <p className="text-xs text-slate-500 dark:text-slate-400">{m.label}</p>
              <p className="mt-1 font-mono tabular-nums text-2xl font-bold text-slate-900 dark:text-white">
                {m.val.toLocaleString()}
              </p>
            </div>
          ))}
        </div>
      )}

      {/* Admin Tabs */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10">
        {[
          { id: 'add' as const, label: editingId ? 'Edit Game' : 'Add by Link' },
          { id: 'games' as const, label: 'Games' },
          { id: 'categories' as const, label: 'Categories' },
          { id: 'sync' as const, label: 'Wix & Alerts' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`min-h-[42px] px-2 rounded-xl text-xs font-semibold transition whitespace-nowrap ${
              tab === t.id
                ? 'bg-white dark:bg-purple-600 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Add / Edit Game by Link */}
      {tab === 'add' && (
        <form
          onSubmit={handleSaveGame}
          className="rounded-3xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Link2 className="w-5 h-5 text-cyan-400" />
              {editingId ? 'Edit Game Listing' : 'Add Game Directly by Link'}
            </h2>
            {editingId && (
              <button
                type="button"
                onClick={resetGameForm}
                className="text-xs font-medium text-slate-400 hover:text-white"
              >
                Cancel Edit
              </button>
            )}
          </div>

          {/* URL + Auto-Fetch Metadata */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="url"
              value={downloadUrl}
              onChange={(e) => setDownloadUrl(e.target.value)}
              placeholder="Download / Store URL (Play Store, Steam, APK, itch.io...)"
              required
              className="flex-1 min-h-[46px] px-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
            />
            <button
              type="button"
              onClick={handleFetchMetadata}
              disabled={fetchingMeta || !downloadUrl.trim()}
              className="min-h-[46px] px-4 rounded-2xl bg-cyan-500/15 border border-cyan-400/40 text-xs font-semibold text-cyan-500 dark:text-cyan-300 hover:bg-cyan-500/25 inline-flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <RefreshCw className={`w-4 h-4 ${fetchingMeta ? 'animate-spin' : ''}`} />
              {fetchingMeta ? 'Fetching...' : 'Auto-Fetch Metadata'}
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Game Name"
              required
              className="min-h-[46px] px-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
            />
            <input
              type="url"
              value={officialWebsiteUrl}
              onChange={(e) => setOfficialWebsiteUrl(e.target.value)}
              placeholder="Official Website URL"
              className="min-h-[46px] px-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
            />
            <input
              type="text"
              value={developer}
              onChange={(e) => setDeveloper(e.target.value)}
              placeholder="Developer Studio"
              required
              className="min-h-[46px] px-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
            />
            <div className="grid grid-cols-2 gap-2.5">
              <input
                type="text"
                value={size}
                onChange={(e) => setSize(e.target.value)}
                placeholder="Size (e.g. 1.5 GB)"
                className="min-h-[46px] px-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
              />
              <input
                type="number"
                min="0"
                step="0.01"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="Price ($0 = Free)"
                className="min-h-[46px] px-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm font-mono text-slate-900 dark:text-white"
              />
            </div>

            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="min-h-[46px] px-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>

            <select
              value={downloadSourceType}
              onChange={(e) => setDownloadSourceType(e.target.value as DownloadSourceType)}
              className="min-h-[46px] px-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
            >
              <option value="Official Android Store">Official Android Store</option>
              <option value="Authorized APK">Authorized APK</option>
              <option value="Official PC Store">Official PC Store</option>
              <option value="Browser Game">Browser Game</option>
              <option value="Official Website">Official Website</option>
            </select>

            <input
              type="text"
              value={iconUrl}
              onChange={(e) => setIconUrl(e.target.value)}
              placeholder="Game Icon URL"
              className="min-h-[46px] px-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
            />
            <input
              type="text"
              value={coverUrl}
              onChange={(e) => setCoverUrl(e.target.value)}
              placeholder="Cover Image URL"
              className="min-h-[46px] px-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
            />
          </div>

          {/* Platforms Multi-Select */}
          <div className="space-y-1.5">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Platforms</p>
            <div className="flex flex-wrap gap-2">
              {(['Android', 'PC', 'Browser', 'Cross-Platform'] as const).map((plat) => {
                const active = platforms.includes(plat);
                return (
                  <button
                    key={plat}
                    type="button"
                    onClick={() =>
                      setPlatforms((prev) =>
                        prev.includes(plat)
                          ? prev.length > 1
                            ? prev.filter((p) => p !== plat)
                            : prev
                          : [...prev, plat]
                      )
                    }
                    className={`min-h-[40px] px-3.5 rounded-xl text-xs font-semibold border transition ${
                      active
                        ? 'bg-purple-600 border-purple-500 text-white'
                        : 'border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-300'
                    }`}
                  >
                    {plat}
                  </button>
                );
              })}
            </div>
          </div>

          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Game description..."
            className="w-full p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
          />

          <textarea
            rows={2}
            value={screenshotsRaw}
            onChange={(e) => setScreenshotsRaw(e.target.value)}
            placeholder="Screenshot URLs (one per line or comma-separated)"
            className="w-full p-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
          />

          {/* Flags & Publish Status */}
          <div className="flex flex-wrap items-center gap-4 pt-1 text-xs font-medium text-slate-700 dark:text-slate-300">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={publishStatus === 'published'}
                onChange={(e) => setPublishStatus(e.target.checked ? 'published' : 'draft')}
                className="accent-purple-600 w-4 h-4"
              />
              Publish Immediately
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isFeatured}
                onChange={(e) => setIsFeatured(e.target.checked)}
                className="accent-cyan-500 w-4 h-4"
              />
              Featured Slider
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isTrending}
                onChange={(e) => setIsTrending(e.target.checked)}
                className="accent-purple-600 w-4 h-4"
              />
              Trending
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isPopular}
                onChange={(e) => setIsPopular(e.target.checked)}
                className="accent-purple-600 w-4 h-4"
              />
              Popular
            </label>
          </div>

          {formError && <p className="text-xs text-rose-400">{formError}</p>}
          {formMessage && <p className="text-xs text-cyan-400">{formMessage}</p>}

          <button
            type="submit"
            disabled={savingGame}
            className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-purple-600 to-cyan-500 text-sm font-semibold text-white hover:opacity-95 transition"
          >
            {savingGame
              ? 'Saving & Syncing...'
              : editingId
              ? 'Update & Sync Game'
              : 'Save & Sync Game to Store'}
          </button>
        </form>
      )}

      {/* Manage Games */}
      {tab === 'games' && (
        <div className="space-y-3">
          {adminGames.map((g) => (
            <div
              key={g.id}
              className="rounded-2xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="min-w-0">
                <p className="font-display text-base font-semibold text-slate-900 dark:text-white truncate">
                  {g.name}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {g.publishStatus.toUpperCase()} · {g.category} · {g.downloadClicks} clicks · {g.price === 0 ? 'Free' : `$${g.price}`}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    handleToggleGameField(g, {
                      publishStatus: g.publishStatus === 'published' ? 'draft' : 'published',
                    })
                  }
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold border ${
                    g.publishStatus === 'published'
                      ? 'border-cyan-400/40 text-cyan-400'
                      : 'border-amber-400/40 text-amber-400'
                  }`}
                >
                  {g.publishStatus === 'published' ? 'Published' : 'Draft'}
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleGameField(g, { isFeatured: !g.isFeatured })}
                  aria-label="Toggle featured"
                  className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold border inline-flex items-center gap-1 ${
                    g.isFeatured ? 'border-purple-500 bg-purple-600/20 text-purple-300' : 'border-white/10 text-slate-400'
                  }`}
                >
                  <Star className="w-3.5 h-3.5" />
                  Featured
                </button>
                <button
                  type="button"
                  onClick={() => handleStartEdit(g)}
                  className="min-h-[38px] px-3 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  Edit
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteGame(g.id)}
                  aria-label={`Delete ${g.name}`}
                  className="min-h-[38px] min-w-[38px] rounded-xl border border-rose-500/30 text-rose-400 flex items-center justify-center hover:bg-rose-500/10"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Manage Categories */}
      {tab === 'categories' && (
        <div className="space-y-4">
          <form
            onSubmit={handleAddCategory}
            className="rounded-3xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 p-5 space-y-3"
          >
            <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
              Add Category
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="Category name"
                required
                className="min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
              />
              <input
                type="text"
                value={newCatDesc}
                onChange={(e) => setNewCatDesc(e.target.value)}
                placeholder="Short description"
                className="min-h-[44px] px-3.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
              />
              <button
                type="submit"
                className="min-h-[44px] rounded-xl bg-purple-600 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5"
              >
                <Plus className="w-4 h-4" />
                Add Category
              </button>
            </div>
          </form>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {categories.map((c) => (
              <div
                key={c.id}
                className="rounded-2xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 p-4 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <p className="font-display text-sm font-semibold text-slate-900 dark:text-white">
                    {c.name}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{c.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleDeleteCategory(c.id)}
                  aria-label={`Delete ${c.name}`}
                  className="min-h-[38px] min-w-[38px] rounded-xl text-rose-400 hover:bg-rose-500/10 flex items-center justify-center"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Wix CMS Sync & Notification Broadcast */}
      {tab === 'sync' && (
        <div className="space-y-6">
          <div className="rounded-3xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 p-5 space-y-4">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <Globe className="w-5 h-5 text-cyan-400" />
                <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                  Wix CMS & Velo Synchronization
                </h2>
              </div>
              <span className="font-mono text-xs text-cyan-400">
                {wixStatus?.mode === 'wix-connected' ? 'Wix Data API Active' : 'Shared CMS Active'}
              </span>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
              Connect your Wix website via server secrets (WIX_SITE_ID and WIX_API_KEY) or enter your Wix Velo HTTP Functions endpoint below so website and mobile app share the exact same Games collection.
            </p>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <input
                type="url"
                value={veloInput}
                onChange={(e) => setVeloInput(e.target.value)}
                placeholder="https://yoursite.com/_functions/gameverseSync"
                className="flex-1 min-h-[46px] px-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
              />
              <button
                type="button"
                onClick={handleTriggerWixSync}
                disabled={syncLoading}
                className="min-h-[46px] px-5 rounded-2xl bg-gradient-to-r from-purple-600 to-cyan-500 text-xs font-semibold text-white inline-flex items-center justify-center gap-2 whitespace-nowrap"
              >
                <RefreshCw className={`w-4 h-4 ${syncLoading ? 'animate-spin' : ''}`} />
                {syncLoading ? 'Syncing...' : 'Sync Now'}
              </button>
            </div>

            {syncMessage && <p className="text-xs text-cyan-400">{syncMessage}</p>}
            {wixStatus?.lastSyncedAt && (
              <p className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                Last sync: {new Date(wixStatus.lastSyncedAt).toLocaleString()} · {wixStatus.lastSyncSummary}
              </p>
            )}

            <div className="pt-2 space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Wix Velo Companion Script (backend/http-functions.js)
                </p>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(VELO_HTTP_FUNCTIONS_SNIPPET);
                    setCopiedVelo(true);
                    setTimeout(() => setCopiedVelo(false), 2000);
                  }}
                  className="text-xs font-semibold text-cyan-400 inline-flex items-center gap-1"
                >
                  {copiedVelo ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copiedVelo ? 'Copied' : 'Copy Code'}
                </button>
              </div>
              <pre className="p-3.5 rounded-2xl bg-black/70 border border-white/10 text-[11px] font-mono text-slate-300 overflow-x-auto">
                {VELO_HTTP_FUNCTIONS_SNIPPET}
              </pre>
            </div>
          </div>

          <form
            onSubmit={handleBroadcastNotification}
            className="rounded-3xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 p-5 space-y-3.5"
          >
            <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              Send Push / In-App Notification
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={notifTitle}
                onChange={(e) => setNotifTitle(e.target.value)}
                placeholder="Notification headline"
                required
                className="min-h-[44px] px-4 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
              />
              <select
                value={notifType}
                onChange={(e) => setNotifType(e.target.value as keyof NotificationPrefs)}
                className="min-h-[44px] px-4 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
              >
                <option value="newReleases">New Game Releases</option>
                <option value="newlyAdded">Newly Added Games</option>
                <option value="featuredGames">Featured Games</option>
                <option value="announcements">Important Announcements</option>
              </select>
            </div>
            <textarea
              rows={2}
              value={notifBody}
              onChange={(e) => setNotifBody(e.target.value)}
              placeholder="Announcement message..."
              required
              className="w-full p-3.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
            />
            {notifMsg && <p className="text-xs text-cyan-400">{notifMsg}</p>}
            <button
              type="submit"
              className="min-h-[44px] px-5 rounded-xl bg-purple-600 text-xs font-semibold text-white inline-flex items-center gap-2"
            >
              <Send className="w-4 h-4" />
              Broadcast Notification
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
