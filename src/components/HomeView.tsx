import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Download, Heart, Search, Star } from 'lucide-react';
import type { GameItem } from '../types/gameverse';
import { GameCoverImage } from './BrandAssets';
import { GameCard } from './GameCard';

export interface HomeFilterIntent {
  search?: string;
  platform?: string;
  price?: 'all' | 'free' | 'paid';
  tag?: string;
  category?: string;
}

interface HomeViewProps {
  games: GameItem[];
  wishlist: string[];
  onToggleWishlist: (gameId: string) => void;
  onSelectGame: (game: GameItem) => void;
  onOpenExplore: (intent: HomeFilterIntent) => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  games,
  wishlist,
  onToggleWishlist,
  onSelectGame,
  onOpenExplore,
}) => {
  const [searchInput, setSearchInput] = useState('');
  const [slideIdx, setSlideIdx] = useState(0);

  const featuredGames = useMemo(() => {
    const featured = games.filter((g) => g.isFeatured);
    return featured.length > 0 ? featured : games.slice(0, 4);
  }, [games]);

  useEffect(() => {
    if (featuredGames.length <= 1) return;
    const timer = setInterval(() => {
      setSlideIdx((prev) => (prev + 1) % featuredGames.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [featuredGames.length]);

  const activeSlide = featuredGames[slideIdx % Math.max(1, featuredGames.length)];

  const sections = useMemo(() => {
    const byRecent = [...games].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return [
      {
        id: 'trending',
        title: 'Trending Games',
        items: games.filter((g) => g.isTrending || g.tags.includes('Trending')),
        intent: { tag: 'Trending' } as HomeFilterIntent,
      },
      {
        id: 'popular',
        title: 'Popular Games',
        items: [...games].sort((a, b) => b.downloadClicks - a.downloadClicks),
        intent: {} as HomeFilterIntent,
      },
      {
        id: 'recent',
        title: 'Recently Added',
        items: byRecent,
        intent: { tag: 'Recently Added' } as HomeFilterIntent,
      },
      {
        id: 'free',
        title: 'Free Games',
        items: games.filter((g) => g.price === 0),
        intent: { price: 'free' } as HomeFilterIntent,
      },
      {
        id: 'android',
        title: 'Android Games',
        items: games.filter((g) => g.platforms.includes('Android') || g.platforms.includes('Cross-Platform')),
        intent: { platform: 'Android' } as HomeFilterIntent,
      },
      {
        id: 'pc',
        title: 'PC Games',
        items: games.filter((g) => g.platforms.includes('PC') || g.platforms.includes('Cross-Platform')),
        intent: { platform: 'PC' } as HomeFilterIntent,
      },
      {
        id: 'racing',
        title: 'Racing Games',
        items: games.filter((g) => g.category === 'Racing' || g.tags.includes('Racing')),
        intent: { category: 'Racing' } as HomeFilterIntent,
      },
      {
        id: 'open-world',
        title: 'Open-World Games',
        items: games.filter((g) => g.category === 'Open-World' || g.tags.includes('Open-World')),
        intent: { tag: 'Open-World' } as HomeFilterIntent,
      },
      {
        id: 'offline',
        title: 'Offline Games',
        items: games.filter((g) => g.category === 'Offline' || g.tags.includes('Offline')),
        intent: { tag: 'Offline' } as HomeFilterIntent,
      },
      {
        id: 'multiplayer',
        title: 'Multiplayer Games',
        items: games.filter((g) => g.category === 'Multiplayer' || g.tags.includes('Multiplayer')),
        intent: { tag: 'Multiplayer' } as HomeFilterIntent,
      },
    ].filter((s) => s.items.length > 0);
  }, [games]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onOpenExplore({ search: searchInput.trim() });
  };

  return (
    <div className="space-y-8 pb-6">
      {/* Search & Brand Tagline Strip */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <p className="font-mono text-xs tracking-[0.18em] text-cyan-500 dark:text-cyan-400">
              DISCOVER. DOWNLOAD. PLAY.
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight text-balance">
              Curated Mobile & Cross-Platform Releases
            </h1>
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-1">
            {(['All', 'Android', 'PC', 'Browser', 'Free'] as const).map((pill) => (
              <button
                key={pill}
                type="button"
                onClick={() =>
                  onOpenExplore(
                    pill === 'All'
                      ? {}
                      : pill === 'Free'
                      ? { price: 'free' }
                      : { platform: pill }
                  )
                }
                className="min-h-[40px] px-3.5 rounded-xl text-xs font-medium bg-slate-100 dark:bg-white/5 text-slate-700 dark:text-slate-300 hover:bg-purple-600 hover:text-white transition whitespace-nowrap shrink-0"
              >
                {pill}
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSearchSubmit} className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search games, developers, Android, PC, racing..."
            aria-label="Search games"
            className="w-full min-h-[48px] pl-11 pr-24 rounded-2xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
          <button
            type="submit"
            className="absolute right-1.5 top-1/2 -translate-y-1/2 min-h-[38px] px-4 rounded-xl bg-gradient-to-r from-purple-600 to-cyan-500 text-xs font-semibold text-white hover:opacity-95 transition whitespace-nowrap"
          >
            Search
          </button>
        </form>
      </section>

      {/* Featured Games Slider */}
      {activeSlide && (
        <section aria-label="Featured games">
          <div className="relative rounded-3xl overflow-hidden border border-slate-200 dark:border-white/10 bg-[#0B0B14] aspect-[16/10] sm:aspect-[21/9]">
            <GameCoverImage
              src={activeSlide.coverUrl}
              alt={`${activeSlide.name} featured artwork`}
              title={activeSlide.name}
              accentColor={activeSlide.accentColor}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/45 to-black/15" />

            <div className="absolute inset-x-0 bottom-0 p-5 sm:p-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div className="max-w-xl">
                <div className="flex items-center gap-2 text-xs text-cyan-300 font-medium">
                  <span>Featured Release</span>
                  <span aria-hidden="true">·</span>
                  <span>{activeSlide.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums flex items-center gap-1">
                    <Star className="w-3.5 h-3.5 fill-cyan-400 text-cyan-400" />
                    {activeSlide.rating.toFixed(1)}
                  </span>
                </div>
                <h2 className="mt-1.5 font-display text-2xl sm:text-4xl font-bold text-white tracking-tight text-balance">
                  {activeSlide.name}
                </h2>
                <p className="mt-1.5 text-xs sm:text-sm text-slate-300 line-clamp-2">
                  {activeSlide.description}
                </p>
              </div>

              <div className="flex items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={() => onToggleWishlist(activeSlide.id)}
                  aria-label="Toggle wishlist for featured game"
                  className="min-h-[44px] min-w-[44px] rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 text-white flex items-center justify-center hover:bg-white/20 transition"
                >
                  <Heart
                    className={`w-5 h-5 ${
                      wishlist.includes(activeSlide.id) ? 'fill-purple-400 text-purple-400' : ''
                    }`}
                  />
                </button>
                <button
                  type="button"
                  onClick={() => onSelectGame(activeSlide)}
                  className="min-h-[44px] px-5 rounded-2xl bg-gradient-to-r from-purple-600 to-cyan-500 text-sm font-semibold text-white inline-flex items-center gap-2 hover:opacity-95 active:scale-[0.98] transition whitespace-nowrap"
                >
                  <Download className="w-4 h-4" />
                  {activeSlide.price === 0 ? 'Get Game' : `View · $${activeSlide.price.toFixed(2)}`}
                </button>
              </div>
            </div>

            {featuredGames.length > 1 && (
              <>
                <div className="absolute top-3.5 right-3.5 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSlideIdx((prev) => (prev - 1 + featuredGames.length) % featuredGames.length)}
                    aria-label="Previous featured game"
                    className="min-h-[40px] min-w-[40px] rounded-xl bg-black/55 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/80 transition"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSlideIdx((prev) => (prev + 1) % featuredGames.length)}
                    aria-label="Next featured game"
                    className="min-h-[40px] min-w-[40px] rounded-xl bg-black/55 backdrop-blur-md text-white flex items-center justify-center hover:bg-black/80 transition"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="absolute top-5 left-5 flex items-center gap-1.5">
                  {featuredGames.map((g, idx) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setSlideIdx(idx)}
                      aria-label={`Select slide ${idx + 1}`}
                      className={`h-1.5 rounded-full transition-all ${
                        idx === slideIdx % featuredGames.length
                          ? 'w-6 bg-cyan-400'
                          : 'w-2 bg-white/35 hover:bg-white/60'
                      }`}
                    />
                  ))}
                </div>
              </>
            )}
          </div>
        </section>
      )}

      {/* Curated Storefront Rails */}
      <div className="space-y-8">
        {sections.map((section) => (
          <section key={section.id} className="space-y-3">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight">
                {section.title}
              </h2>
              <button
                type="button"
                onClick={() => onOpenExplore(section.intent)}
                className="min-h-[40px] px-2 text-xs font-semibold text-purple-600 dark:text-cyan-400 hover:underline whitespace-nowrap shrink-0"
              >
                See all
              </button>
            </div>

            <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2 lg:grid lg:grid-cols-4 lg:overflow-visible">
              {section.items.slice(0, 4).map((game) => (
                <GameCard
                  key={`${section.id}-${game.id}`}
                  game={game}
                  isWishlisted={wishlist.includes(game.id)}
                  onToggleWishlist={onToggleWishlist}
                  onSelect={onSelectGame}
                  variant="rail"
                />
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
};
