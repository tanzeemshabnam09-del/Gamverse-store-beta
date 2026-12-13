import React, { useState } from 'react';
import {
  Bell,
  ChevronRight,
  HelpCircle,
  Info,
  Lock,
  LogOut,
  Moon,
  Shield,
  Sun,
  User,
} from 'lucide-react';
import type {
  AppNotification,
  NotificationPrefs,
  PrivacySettings,
  UserProfile,
} from '../types/gameverse';
import { api } from '../lib/api';
import { GameCoverImage, PWAInstallButton } from './BrandAssets';

interface ProfileViewProps {
  user: UserProfile | null;
  token: string | null;
  darkTheme: boolean;
  notifications: AppNotification[];
  onToggleTheme: () => void;
  onAuthSuccess: (token: string, user: UserProfile) => void;
  onUserUpdated: (user: UserProfile) => void;
  onLogout: () => void;
  onOpenAdminPortal: () => void;
}

const PRESET_AVATARS = [
  '/src/assets/images/game_cyber_drift_hero_1796302325004.jpg',
  '/src/assets/images/game_aether_odyssey_cover_1796302326743.jpg',
  '/src/assets/images/game_shadow_protocol_cover_1796302325812.jpg',
  '/src/assets/images/game_starforge_arena_cover_1796302327357.jpg',
];

export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  token,
  darkTheme,
  notifications,
  onToggleTheme,
  onAuthSuccess,
  onUserUpdated,
  onLogout,
  onOpenAdminPortal,
}) => {
  const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [resetStage, setResetStage] = useState<'request' | 'verify'>('request');
  const [previewCodeHint, setPreviewCodeHint] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authMessage, setAuthMessage] = useState('');

  const [settingsPanel, setSettingsPanel] = useState<
    'overview' | 'account' | 'notifications' | 'privacy' | 'help' | 'about'
  >('overview');
  const [editName, setEditName] = useState(user?.displayName || '');
  const [editAvatar, setEditAvatar] = useState(user?.avatarUrl || '');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthMessage('');
    setAuthLoading(true);
    try {
      if (authMode === 'login') {
        const res = await api.login(email, password);
        onAuthSuccess(res.token, res.user);
      } else if (authMode === 'register') {
        const res = await api.register(email, password, displayName);
        onAuthSuccess(res.token, res.user);
      } else if (resetStage === 'request') {
        const res = await api.forgotPassword(email);
        setAuthMessage(res.message);
        if (res.verificationCode) {
          setPreviewCodeHint(res.verificationCode);
        }
        setResetStage('verify');
      } else {
        const res = await api.resetPassword(email, resetCode, password);
        setAuthMessage(res.message);
        setAuthMode('login');
        setResetStage('request');
        setPreviewCodeHint('');
      }
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSaveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingProfile(true);
    setProfileMsg('');
    try {
      const res = await api.updateProfile(
        { displayName: editName.trim(), avatarUrl: editAvatar.trim() },
        token
      );
      onUserUpdated(res.user);
      setProfileMsg('Profile saved and synchronized.');
    } catch (err) {
      setProfileMsg(err instanceof Error ? err.message : 'Failed to update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleNotifPrefToggle = async (key: keyof NotificationPrefs) => {
    if (!user || !token) return;
    const nextPrefs = {
      ...user.notificationPrefs,
      [key]: !user.notificationPrefs[key],
    };
    try {
      const res = await api.updateProfile({ notificationPrefs: nextPrefs }, token);
      onUserUpdated(res.user);
    } catch {
      // Ignore transient toggle error
    }
  };

  const handlePrivacyToggle = async (key: keyof PrivacySettings) => {
    if (!user || !token) return;
    const nextPrivacy = {
      ...user.privacySettings,
      [key]: !user.privacySettings[key],
    };
    try {
      const res = await api.updateProfile({ privacySettings: nextPrivacy }, token);
      onUserUpdated(res.user);
    } catch {
      // Ignore transient toggle error
    }
  };

  const activeNotifications = user
    ? notifications.filter((n) => user.notificationPrefs[n.type])
    : notifications;

  if (settingsPanel === 'help') {
    return (
      <div className="max-w-2xl mx-auto space-y-6 pb-8">
        <button
          type="button"
          onClick={() => setSettingsPanel('overview')}
          className="text-xs font-semibold text-purple-600 dark:text-cyan-400 hover:underline"
        >
          ← Back to Settings
        </button>
        <div className="rounded-3xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 p-6 space-y-4">
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Help & Support
          </h1>
          <div className="space-y-3 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            <p>
              <strong>Official Downloads:</strong> GAMEVERSE STORE links strictly to authorized APK repositories, official Android/PC storefronts, and licensed browser portals. Always verify the destination domain on the download confirmation screen.
            </p>
            <p>
              <strong>Cross-Platform Sync:</strong> Sign in with the same email account on desktop or mobile to synchronize wishlist, favorites, cart items, and notification preferences in real time.
            </p>
            <p>
              <strong>Support Contact:</strong> Reach the marketplace operations desk at <span className="font-mono text-cyan-500">support@gameverse.store</span>.
            </p>
          </div>
        </div>
      </div>
    );
  }

  if (settingsPanel === 'about') {
    return (
      <div className="max-w-2xl mx-auto space-y-6 pb-8">
        <button
          type="button"
          onClick={() => setSettingsPanel('overview')}
          className="text-xs font-semibold text-purple-600 dark:text-cyan-400 hover:underline"
        >
          ← Back to Settings
        </button>
        <div className="rounded-3xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 p-6 space-y-4">
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            About GAMEVERSE STORE
          </h1>
          <p className="font-mono text-xs tracking-[0.18em] text-cyan-500 dark:text-cyan-400">
            DISCOVER. DOWNLOAD. PLAY.
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            GAMEVERSE STORE is an installable Progressive Web App (PWA) mobile storefront synchronized with the shared GAMEVERSE CMS and Wix Velo / Wix Data bridge.
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            Note on native mobile publishing: Installing via your mobile browser adds GAMEVERSE STORE to your home screen in standalone mode. Packaging for Google Play or Apple App Store requires a separate native wrapper (such as Capacitor) and store submission.
          </p>
          <PWAInstallButton fullWidth />
        </div>
      </div>
    );
  }

  if (user && settingsPanel === 'account') {
    return (
      <div className="max-w-2xl mx-auto space-y-6 pb-8">
        <button
          type="button"
          onClick={() => setSettingsPanel('overview')}
          className="text-xs font-semibold text-purple-600 dark:text-cyan-400 hover:underline"
        >
          ← Back to Profile
        </button>

        <form
          onSubmit={handleSaveAccount}
          className="rounded-3xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 p-6 space-y-5"
        >
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Account Settings
          </h1>

          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Display Name
            </label>
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              className="w-full min-h-[46px] px-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
              Profile Picture URL
            </label>
            <input
              type="text"
              value={editAvatar}
              onChange={(e) => setEditAvatar(e.target.value)}
              placeholder="https://... or choose a preset below"
              className="w-full min-h-[46px] px-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
            />
            <div className="mt-3 flex items-center gap-2.5 overflow-x-auto pb-1">
              {PRESET_AVATARS.map((url, idx) => (
                <button
                  key={url}
                  type="button"
                  onClick={() => setEditAvatar(url)}
                  className={`w-12 h-12 rounded-xl overflow-hidden border-2 shrink-0 ${
                    editAvatar === url ? 'border-cyan-400' : 'border-transparent opacity-75 hover:opacity-100'
                  }`}
                >
                  <GameCoverImage src={url} alt={`Avatar preset ${idx + 1}`} title="Avatar" />
                </button>
              ))}
            </div>
          </div>

          {profileMsg && <p className="text-xs text-cyan-500 dark:text-cyan-400">{profileMsg}</p>}

          <button
            type="submit"
            disabled={savingProfile}
            className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-purple-600 to-cyan-500 text-sm font-semibold text-white hover:opacity-95 transition"
          >
            {savingProfile ? 'Saving...' : 'Save Account Changes'}
          </button>
        </form>
      </div>
    );
  }

  if (user && settingsPanel === 'notifications') {
    const items: Array<{ key: keyof NotificationPrefs; label: string; desc: string }> = [
      { key: 'newReleases', label: 'New Game Releases', desc: 'Alerts when major new titles launch on the store.' },
      { key: 'newlyAdded', label: 'Newly Added Games', desc: 'Updates whenever new links are published to the CMS.' },
      { key: 'featuredGames', label: 'Featured Games', desc: 'Weekly spotlight picks and featured slider updates.' },
      { key: 'announcements', label: 'Important Announcements', desc: 'Marketplace sync updates and account notices.' },
    ];
    return (
      <div className="max-w-2xl mx-auto space-y-6 pb-8">
        <button
          type="button"
          onClick={() => setSettingsPanel('overview')}
          className="text-xs font-semibold text-purple-600 dark:text-cyan-400 hover:underline"
        >
          ← Back to Profile
        </button>

        <div className="rounded-3xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 p-6 space-y-4">
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Notification Preferences
          </h1>
          <div className="divide-y divide-slate-200 dark:divide-white/10">
            {items.map((item) => {
              const enabled = user.notificationPrefs[item.key];
              return (
                <div key={item.key} className="py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{item.label}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{item.desc}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    onClick={() => handleNotifPrefToggle(item.key)}
                    className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
                      enabled ? 'bg-purple-600' : 'bg-slate-300 dark:bg-white/15'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                        enabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  if (user && settingsPanel === 'privacy') {
    const items: Array<{ key: keyof PrivacySettings; label: string; desc: string }> = [
      { key: 'showProfilePublicly', label: 'Public Reviewer Name', desc: 'Display your chosen display name on game reviews.' },
      { key: 'syncRecentlyViewed', label: 'Sync Recently Viewed', desc: 'Keep recently viewed history synchronized across website and mobile.' },
      { key: 'personalizedRecommendations', label: 'Personalized Discovery', desc: 'Highlight genres matching your wishlist and favorites.' },
    ];
    return (
      <div className="max-w-2xl mx-auto space-y-6 pb-8">
        <button
          type="button"
          onClick={() => setSettingsPanel('overview')}
          className="text-xs font-semibold text-purple-600 dark:text-cyan-400 hover:underline"
        >
          ← Back to Profile
        </button>

        <div className="rounded-3xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 p-6 space-y-4">
          <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white">
            Privacy Settings
          </h1>
          <div className="divide-y divide-slate-200 dark:divide-white/10">
            {items.map((item) => {
              const enabled = user.privacySettings[item.key];
              return (
                <div key={item.key} className="py-3.5 flex items-center justify-between gap-4">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">{item.label}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{item.desc}</p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={enabled}
                    onClick={() => handlePrivacyToggle(item.key)}
                    className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
                      enabled ? 'bg-cyan-500' : 'bg-slate-300 dark:bg-white/15'
                    }`}
                  >
                    <span
                      className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                        enabled ? 'translate-x-5' : 'translate-x-0'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 pb-10">
      {!user ? (
        <div className="rounded-3xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 p-6 space-y-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                {authMode === 'login'
                  ? 'Sign In'
                  : authMode === 'register'
                  ? 'Create Account'
                  : 'Reset Password'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Sync your wishlist, cart, and profile across GAMEVERSE web & mobile.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-white/5">
            {(
              [
                { id: 'login', label: 'Sign In' },
                { id: 'register', label: 'Register' },
                { id: 'forgot', label: 'Forgot' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setAuthMode(tab.id);
                  setAuthError('');
                  setAuthMessage('');
                }}
                className={`min-h-[40px] rounded-xl text-xs font-semibold transition ${
                  authMode === tab.id
                    ? 'bg-white dark:bg-purple-600 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <form onSubmit={handleAuthSubmit} className="space-y-3.5">
            {authMode === 'register' && (
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Player display name"
                required
                className="w-full min-h-[46px] px-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
              />
            )}

            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email address"
              required
              className="w-full min-h-[46px] px-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
            />

            {authMode === 'forgot' && resetStage === 'verify' && (
              <input
                type="text"
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value)}
                placeholder="6-digit verification code"
                required
                className="w-full min-h-[46px] px-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm font-mono text-slate-900 dark:text-white"
              />
            )}

            {(authMode !== 'forgot' || resetStage === 'verify') && (
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={authMode === 'forgot' ? 'New password (8+ chars)' : 'Password (8+ chars)'}
                required
                minLength={8}
                className="w-full min-h-[46px] px-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white"
              />
            )}

            {authError && <p className="text-xs text-rose-400">{authError}</p>}
            {authMessage && <p className="text-xs text-cyan-400">{authMessage}</p>}
            {previewCodeHint && (
              <p className="text-xs font-mono text-purple-400">
                Verification code: {previewCodeHint}
              </p>
            )}

            <button
              type="submit"
              disabled={authLoading}
              className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-purple-600 to-cyan-500 text-sm font-semibold text-white hover:opacity-95 transition"
            >
              {authLoading
                ? 'Please wait...'
                : authMode === 'login'
                ? 'Sign In'
                : authMode === 'register'
                ? 'Create Account'
                : resetStage === 'request'
                ? 'Send Verification Code'
                : 'Update Password'}
            </button>
          </form>
        </div>
      ) : (
        <div className="rounded-3xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-16 h-16 rounded-2xl overflow-hidden border border-purple-500/40 bg-purple-500/10 flex items-center justify-center shrink-0">
              {user.avatarUrl ? (
                <GameCoverImage src={user.avatarUrl} alt={user.displayName} title={user.displayName} />
              ) : (
                <User className="w-7 h-7 text-purple-400" />
              )}
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-xl font-bold text-slate-900 dark:text-white truncate">
                {user.displayName}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {user.email} · {user.role === 'admin' ? 'Administrator' : 'Member'}
              </p>
              <p className="mt-1 text-xs font-mono tabular-nums text-cyan-500 dark:text-cyan-400">
                {user.wishlist.length} wishlist · {user.favorites.length} favorites · {user.cart.length} cart
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditName(user.displayName);
              setEditAvatar(user.avatarUrl);
              setSettingsPanel('account');
            }}
            className="self-start sm:self-auto min-h-[42px] px-4 rounded-xl border border-slate-200 dark:border-white/15 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-purple-500 transition whitespace-nowrap"
          >
            Edit Profile
          </button>
        </div>
      )}

      {/* Recent Notifications Feed */}
      <section className="rounded-3xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 p-5 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Bell className="w-4 h-4 text-cyan-400" />
            Notifications
          </h2>
          {user && (
            <button
              type="button"
              onClick={() => setSettingsPanel('notifications')}
              className="text-xs font-medium text-purple-500 dark:text-cyan-400 hover:underline"
            >
              Preferences
            </button>
          )}
        </div>
        {activeNotifications.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No active alerts match your notification preferences.
          </p>
        ) : (
          <div className="divide-y divide-slate-200 dark:divide-white/10">
            {activeNotifications.slice(0, 4).map((n) => (
              <div key={n.id} className="py-2.5">
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{n.title}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{n.body}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* App Settings List */}
      <section className="rounded-3xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 divide-y divide-slate-200 dark:divide-white/10 overflow-hidden">
        <div className="px-5 py-3.5 flex items-center justify-between">
          <div className="flex items-center gap-3">
            {darkTheme ? <Moon className="w-4 h-4 text-purple-400" /> : <Sun className="w-4 h-4 text-amber-500" />}
            <div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white">Dark Theme</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">Obsidian gaming interface</p>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={darkTheme}
            onClick={onToggleTheme}
            className={`w-12 h-7 rounded-full p-1 transition-colors ${
              darkTheme ? 'bg-purple-600' : 'bg-slate-300'
            }`}
          >
            <span
              className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                darkTheme ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {user && (
          <>
            <SettingsRow
              icon={<Bell className="w-4 h-4 text-cyan-400" />}
              title="Notification Settings"
              subtitle="Releases, featured games, announcements"
              onClick={() => setSettingsPanel('notifications')}
            />
            <SettingsRow
              icon={<User className="w-4 h-4 text-purple-400" />}
              title="Account Settings"
              subtitle="Profile picture and display name"
              onClick={() => {
                setEditName(user.displayName);
                setEditAvatar(user.avatarUrl);
                setSettingsPanel('account');
              }}
            />
            <SettingsRow
              icon={<Shield className="w-4 h-4 text-cyan-400" />}
              title="Privacy Settings"
              subtitle="History sync and visibility"
              onClick={() => setSettingsPanel('privacy')}
            />
          </>
        )}

        <SettingsRow
          icon={<HelpCircle className="w-4 h-4 text-slate-400" />}
          title="Help & Support"
          subtitle="Official downloads and account sync help"
          onClick={() => setSettingsPanel('help')}
        />
        <SettingsRow
          icon={<Info className="w-4 h-4 text-slate-400" />}
          title="About the App"
          subtitle="GAMEVERSE STORE PWA & Wix CMS Sync"
          onClick={() => setSettingsPanel('about')}
        />
        <SettingsRow
          icon={<Lock className="w-4 h-4 text-purple-400" />}
          title={user?.role === 'admin' ? 'Open Admin Dashboard' : 'Private Admin Portal'}
          subtitle="Authorized store administrator access only"
          onClick={onOpenAdminPortal}
        />

        {user && (
          <button
            type="button"
            onClick={onLogout}
            className="w-full px-5 py-4 flex items-center gap-3 text-left text-sm font-semibold text-rose-500 hover:bg-rose-500/5 transition min-h-[56px]"
          >
            <LogOut className="w-4 h-4" />
            <span>Logout</span>
          </button>
        )}
      </section>

      <PWAInstallButton fullWidth />
    </div>
  );
};

const SettingsRow: React.FC<{
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  onClick: () => void;
}> = ({ icon, title, subtitle, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full px-5 py-3.5 flex items-center justify-between gap-4 text-left hover:bg-slate-50 dark:hover:bg-white/[0.03] transition min-h-[58px]"
  >
    <div className="flex items-center gap-3 min-w-0">
      <div className="shrink-0">{icon}</div>
      <div className="min-w-0">
        <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">{title}</p>
        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">{subtitle}</p>
      </div>
    </div>
    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
  </button>
);
