import React, { useCallback, useEffect, useState } from 'react';
import {
  Compass,
  Grid,
  Heart,
  Home,
  ShoppingBag,
  User,
} from 'lucide-react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AdminDashboardView } from './components/AdminDashboardView';
import { GameverseLogo, OfflineIndicator, SplashLoader } from './components/BrandAssets';
import { CategoriesView } from './components/CategoriesView';
import { ExploreView } from './components/ExploreView';
import { GameDetailView } from './components/GameDetailView';
import { HomeView, type HomeFilterIntent } from './components/HomeView';
import { ProfileView } from './components/ProfileView';
import { WishlistCartView } from './components/WishlistCartView';
import { api } from './lib/api';
import type {
  AppNotification,
  CartItem,
  GameCategory,
  GameItem,
  NavTab,
  UserProfile,
} from './types/gameverse';

export default function App() {
  const [booting, setBooting] = useState(true);
  const [games, setGames] = useState<GameItem[]>([]);
  const [categories, setCategories] = useState<GameCategory[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);

  // Auth & User State (token kept strictly in React memory)
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserProfile | null>(null);

  // Guest / Synced Collections
  const [wishlist, setWishlist] = useState<string[]>([]);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<string[]>([]);

  // Navigation & Theme
  const [activeTab, setActiveTab] = useState<NavTab>('home');
  const [selectedGame, setSelectedGame] = useState<GameItem | null>(null);
  const [showAdminPortal, setShowAdminPortal] = useState(false);
  const [exploreIntent, setExploreIntent] = useState<HomeFilterIntent>({});
  const [darkTheme, setDarkTheme] = useState(true);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkTheme);
  }, [darkTheme]);

  const fetchCatalog = useCallback(async () => {
    try {
      const [gRes, cRes, nRes] = await Promise.all([
        api.getGames(),
        api.getCategories(),
        api.getNotifications(),
      ]);
      setGames(gRes.games);
      setCategories(cRes.categories);
      setNotifications(nRes.notifications);
      setSelectedGame((prev) => (prev ? gRes.games.find((g) => g.id === prev.id) || prev : null));
    } catch {
      // Offline cache or transient error handled gracefully
    } finally {
      setBooting(false);
    }
  }, []);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  // Real-Time SSE Synchronization (Catalog + User Wishlist/Cart)
  useEffect(() => {
    const streamUrl = token ? `/api/sync/stream?token=${encodeURIComponent(token)}` : '/api/sync/stream';
    const source = new EventSource(streamUrl);

    source.addEventListener('games:updated', () => {
      fetchCatalog();
    });
    source.addEventListener('categories:updated', () => {
      fetchCatalog();
    });
    source.addEventListener('notifications:updated', () => {
      api.getNotifications().then((res) => setNotifications(res.notifications)).catch(() => {});
    });
    source.addEventListener('user:synced', (ev) => {
      try {
        const parsed = JSON.parse((ev as MessageEvent).data) as { user?: UserProfile };
        if (parsed.user) {
          setUser(parsed.user);
          setWishlist(parsed.user.wishlist);
          setFavorites(parsed.user.favorites);
          setCart(parsed.user.cart);
          setRecentlyViewed(parsed.user.recentlyViewed);
        }
      } catch {
        // Ignore malformed SSE payload
      }
    });

    return () => {
      source.close();
    };
  }, [token, fetchCatalog]);

  const syncCollectionsToServer = useCallback(
    async (
      nextWishlist: string[],
      nextFavorites: string[],
      nextCart: CartItem[],
      nextRecent: string[]
    ) => {
      if (!token) return;
      try {
        const res = await api.syncUserCollections(
          {
            wishlist: nextWishlist,
            favorites: nextFavorites,
            cart: nextCart,
            recentlyViewed: nextRecent,
          },
          token
        );
        setUser(res.user);
      } catch {
        // Silent fallback when offline
      }
    },
    [token]
  );

  const handleAuthSuccess = async (newToken: string, authedUser: UserProfile) => {
    setToken(newToken);
    // Merge any guest wishlist/cart items created before signing in
    const mergedWishlist = Array.from(new Set([...authedUser.wishlist, ...wishlist]));
    const mergedFavorites = Array.from(new Set([...authedUser.favorites, ...favorites]));
    const mergedRecent = Array.from(new Set([...recentlyViewed, ...authedUser.recentlyViewed])).slice(0, 20);
    const mergedCartMap = new Map<string, CartItem>();
    for (const item of [...authedUser.cart, ...cart]) {
      mergedCartMap.set(item.gameId, item);
    }
    const mergedCart = Array.from(mergedCartMap.values());

    setUser(authedUser);
    setDarkTheme(authedUser.darkTheme);
    setWishlist(mergedWishlist);
    setFavorites(mergedFavorites);
    setCart(mergedCart);
    setRecentlyViewed(mergedRecent);

    try {
      const synced = await api.syncUserCollections(
        {
          wishlist: mergedWishlist,
          favorites: mergedFavorites,
          cart: mergedCart,
          recentlyViewed: mergedRecent,
        },
        newToken
      );
      setUser(synced.user);
    } catch {
      // Use local merged collections
    }
  };

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    setShowAdminPortal(false);
    setWishlist([]);
    setFavorites([]);
    setCart([]);
    setRecentlyViewed([]);
    setActiveTab('home');
  };

  const handleToggleWishlist = (gameId: string) => {
    const next = wishlist.includes(gameId) ? wishlist.filter((id) => id !== gameId) : [gameId, ...wishlist];
    setWishlist(next);
    syncCollectionsToServer(next, favorites, cart, recentlyViewed);
  };

  const handleToggleFavorite = (gameId: string) => {
    const next = favorites.includes(gameId) ? favorites.filter((id) => id !== gameId) : [gameId, ...favorites];
    setFavorites(next);
    syncCollectionsToServer(wishlist, next, cart, recentlyViewed);
  };

  const handleAddToCart = (gameId: string) => {
    const exists = cart.some((c) => c.gameId === gameId);
    const next = exists
      ? cart.filter((c) => c.gameId !== gameId)
      : [{ gameId, addedAt: new Date().toISOString() }, ...cart];
    setCart(next);
    syncCollectionsToServer(wishlist, favorites, next, recentlyViewed);
  };

  const handleClearCart = () => {
    setCart([]);
    syncCollectionsToServer(wishlist, favorites, [], recentlyViewed);
  };

  const handleSelectGame = (game: GameItem) => {
    setSelectedGame(game);
    setShowAdminPortal(false);
    const nextRecent = [game.id, ...recentlyViewed.filter((id) => id !== game.id)].slice(0, 15);
    setRecentlyViewed(nextRecent);
    syncCollectionsToServer(wishlist, favorites, cart, nextRecent);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleToggleTheme = async () => {
    const nextTheme = !darkTheme;
    setDarkTheme(nextTheme);
    if (token && user) {
      try {
        const res = await api.updateProfile({ darkTheme: nextTheme }, token);
        setUser(res.user);
      } catch {
        // Local theme applied
      }
    }
  };

  const handleNavClick = (tab: NavTab) => {
    setSelectedGame(null);
    setShowAdminPortal(false);
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (booting) {
    return <SplashLoader />;
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="min-h-screen bg-slate-50 dark:bg-[#05050A] text-slate-900 dark:text-slate-100 transition-colors">
        {/* Top Navigation Bar (3-Zone Contract) */}
        <header className="sticky top-0 z-30 h-[52px] sm:h-[60px] bg-white/90 dark:bg-[#05050A]/90 backdrop-blur-md border-b border-slate-200 dark:border-white/10">
          <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
            <button
              type="button"
              onClick={() => handleNavClick('home')}
              className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500 rounded-xl"
            >
              <GameverseLogo />
            </button>

            <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600 dark:text-slate-300">
              {(
                [
                  { id: 'home', label: 'Home' },
                  { id: 'explore', label: 'Explore' },
                  { id: 'categories', label: 'Categories' },
                  { id: 'wishlist', label: 'Wishlist' },
                  { id: 'profile', label: user ? user.displayName : 'Profile' },
                ] as const
              ).map((item) => {
                const isActive = !selectedGame && !showAdminPortal && activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`py-1 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                      isActive
                        ? 'text-slate-900 dark:text-white border-cyan-400'
                        : 'border-transparent hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>

            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => handleNavClick('wishlist')}
                className="min-h-[40px] px-3.5 rounded-xl bg-slate-900 dark:bg-white/10 text-white text-xs font-semibold inline-flex items-center gap-2 hover:bg-purple-600 transition whitespace-nowrap shrink-0"
              >
                <ShoppingBag className="w-4 h-4 text-cyan-400" />
                <span>Cart</span>
                <span className="font-mono tabular-nums">({cart.length})</span>
              </button>
            </div>
          </div>
        </header>

        {/* Main Content Viewport */}
        <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-24 lg:pb-12">
          <AnimatePresence mode="wait">
            {showAdminPortal ? (
              <motion.div
                key="admin"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.16 }}
              >
                <AdminDashboardView
                  user={user}
                  token={token}
                  categories={categories}
                  onBackToStore={() => setShowAdminPortal(false)}
                  onAdminAuthSuccess={handleAuthSuccess}
                  onLogout={handleLogout}
                  onCatalogChanged={fetchCatalog}
                />
              </motion.div>
            ) : selectedGame ? (
              <motion.div
                key={`detail-${selectedGame.id}`}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: 0.16 }}
              >
                <GameDetailView
                  game={selectedGame}
                  allGames={games}
                  wishlist={wishlist}
                  favorites={favorites}
                  inCart={cart.some((c) => c.gameId === selectedGame.id)}
                  user={user}
                  token={token}
                  onBack={() => setSelectedGame(null)}
                  onToggleWishlist={handleToggleWishlist}
                  onToggleFavorite={handleToggleFavorite}
                  onAddToCart={handleAddToCart}
                  onSelectGame={handleSelectGame}
                  onGameUpdated={(updated) => {
                    setGames((prev) => prev.map((g) => (g.id === updated.id ? updated : g)));
                    setSelectedGame(updated);
                  }}
                  onRequireAuth={() => {
                    setSelectedGame(null);
                    setActiveTab('profile');
                  }}
                />
              </motion.div>
            ) : (
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.15 }}
              >
                {activeTab === 'home' && (
                  <HomeView
                    games={games}
                    wishlist={wishlist}
                    onToggleWishlist={handleToggleWishlist}
                    onSelectGame={handleSelectGame}
                    onOpenExplore={(intent) => {
                      setExploreIntent(intent);
                      setActiveTab('explore');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  />
                )}

                {activeTab === 'explore' && (
                  <ExploreView
                    games={games}
                    categories={categories}
                    wishlist={wishlist}
                    initialIntent={exploreIntent}
                    onToggleWishlist={handleToggleWishlist}
                    onSelectGame={handleSelectGame}
                  />
                )}

                {activeTab === 'categories' && (
                  <CategoriesView
                    games={games}
                    categories={categories}
                    wishlist={wishlist}
                    onToggleWishlist={handleToggleWishlist}
                    onSelectGame={handleSelectGame}
                  />
                )}

                {activeTab === 'wishlist' && (
                  <WishlistCartView
                    games={games}
                    wishlist={wishlist}
                    favorites={favorites}
                    cart={cart}
                    recentlyViewed={recentlyViewed}
                    user={user}
                    onToggleWishlist={handleToggleWishlist}
                    onRemoveFromCart={handleAddToCart}
                    onClearCart={handleClearCart}
                    onSelectGame={handleSelectGame}
                    onGoToProfile={() => setActiveTab('profile')}
                  />
                )}

                {activeTab === 'profile' && (
                  <ProfileView
                    user={user}
                    token={token}
                    darkTheme={darkTheme}
                    notifications={notifications}
                    onToggleTheme={handleToggleTheme}
                    onAuthSuccess={handleAuthSuccess}
                    onUserUpdated={(updated) => setUser(updated)}
                    onLogout={handleLogout}
                    onOpenAdminPortal={() => setShowAdminPortal(true)}
                  />
                )}
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* Fixed Mobile Bottom Navigation Bar (5 Functional Destinations) */}
        <nav
          aria-label="Mobile bottom navigation"
          className="lg:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 dark:bg-[#07070E]/95 backdrop-blur-md border-t border-slate-200 dark:border-white/10 pb-safe"
        >
          <div className="grid grid-cols-5 items-center h-[60px]">
            {(
              [
                { id: 'home', label: 'Home', icon: Home },
                { id: 'explore', label: 'Explore', icon: Compass },
                { id: 'categories', label: 'Categories', icon: Grid },
                { id: 'wishlist', label: 'Wishlist', icon: Heart },
                { id: 'profile', label: 'Profile', icon: User },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              const isActive = !selectedGame && !showAdminPortal && activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors ${
                    isActive
                      ? 'text-purple-600 dark:text-cyan-400'
                      : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-5 h-5" />
                  <span className="text-[10px] font-medium tracking-tight">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        <OfflineIndicator />
      </div>
    </MotionConfig>
  );
}
