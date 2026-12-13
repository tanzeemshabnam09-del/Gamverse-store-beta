import React, { useMemo, useState } from 'react';
import { Search, SlidersHorizontal, X } from 'lucide-react';
import type { GameCategory, GameItem } from '../types/gameverse';
import { GameCard } from './GameCard';
import type { HomeFilterIntent } from './HomeView';

interface ExploreViewProps {
  games: GameItem[];
  categories: GameCategory[];
  wishlist: string[];
  initialIntent: HomeFilterIntent;
  onToggleWishlist: (gameId: string) => void;
  onSelectGame: (game: GameItem) => void;
}

export const ExploreView: React.FC<ExploreViewProps> = ({
  games,
  categories,
  wishlist,
  initialIntent,
  onToggleWishlist,
  onSelectGame,
}) => {
  const [search, setSearch] = useState(initialIntent.search || '');
  const [platform, setPlatform] = useState(initialIntent.platform || 'All');
  const [price, setPrice] = useState<'all' | 'free' | 'paid'>(initialIntent.price || 'all');
  const [category, setCategory] = useState(initialIntent.category || 'All');
  const [tag, setTag] = useState(initialIntent.tag || 'All');
  const [sortBy, setSortBy] = useState<'popular' | 'rating' | 'newest' | 'free'>('popular');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = games.filter((g) => {
      if (q) {
        const hay = `${g.name} ${g.developer} ${g.category} ${g.description} ${g.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (platform !== 'All') {
        if (!g.platforms.includes(platform as GameItem['platforms'][number]) && !g.platforms.includes('Cross-Platform')) {
          return false;
        }
      }
      if (price === 'free' && g.price > 0) return false;
      if (price === 'paid' && g.price === 0) return false;
      if (category !== 'All' && g.category !== category) return false;
      if (tag !== 'All' && !g.tags.includes(tag as GameItem['tags'][number]) && g.category !== tag) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'rating') return b.rating - a.rating;
      if (sortBy === 'newest') return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      if (sortBy === 'free') return a.price - b.price;
      return b.downloadClicks - a.downloadClicks;
    });
  }, [games, search, platform, price, category, tag, sortBy]);

  const resetFilters = () => {
    setSearch('');
    setPlatform('All');
    setPrice('all');
    setCategory('All');
    setTag('All');
    setSortBy('popular');
  };

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Explore Catalog
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {filtered.length} {filtered.length === 1 ? 'title' : 'titles'} available
          </p>
        </div>
        <button
          type="button"
          onClick={resetFilters}
          className="self-start sm:self-auto min-h-[40px] px-3.5 rounded-xl border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-white/5 inline-flex items-center gap-1.5"
        >
          <X className="w-3.5 h-3.5" />
          Reset filters
        </button>
      </div>

      {/* Search and Sort Bar */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="relative md:col-span-8">
          <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by title, genre, developer..."
            aria-label="Filter catalog"
            className="w-full min-h-[46px] pl-11 pr-4 rounded-2xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
          />
        </div>
        <div className="md:col-span-4 flex items-center gap-2">
          <SlidersHorizontal className="w-4 h-4 text-slate-400 shrink-0" />
          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
            aria-label="Sort games"
            className="w-full min-h-[46px] px-3.5 rounded-2xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-cyan-400"
          >
            <option value="popular">Most Popular</option>
            <option value="rating">Highest Rated</option>
            <option value="newest">Recently Added</option>
            <option value="free">Lowest Price / Free</option>
          </select>
        </div>
      </div>

      {/* Filter Controls */}
      <div className="space-y-3">
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          {(['All', 'Android', 'PC', 'Browser'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setPlatform(p)}
              className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                platform === p
                  ? 'bg-purple-600 text-white'
                  : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:text-white'
              }`}
            >
              {p === 'All' ? 'All Platforms' : p}
            </button>
          ))}
          {(['all', 'free', 'paid'] as const).map((pr) => (
            <button
              key={pr}
              type="button"
              onClick={() => setPrice(pr)}
              className={`min-h-[40px] px-4 rounded-xl text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                price === pr
                  ? 'bg-cyan-500 text-slate-950'
                  : 'bg-slate-100 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:text-white'
              }`}
            >
              {pr === 'all' ? 'All Prices' : pr === 'free' ? 'Free Only' : 'Paid Titles'}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter by category"
            className="min-h-[40px] px-3 rounded-xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-slate-200"
          >
            <option value="All">All Categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>

          {(['All', 'Offline', 'Multiplayer', 'Open-World', 'Racing', 'Trending'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTag(t)}
              className={`min-h-[40px] px-3.5 rounded-xl text-xs font-medium border transition whitespace-nowrap shrink-0 ${
                tag === t
                  ? 'border-purple-500 bg-purple-500/15 text-purple-600 dark:text-purple-300'
                  : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-400 hover:border-white/25'
              }`}
            >
              {t === 'All' ? 'All Modes' : t}
            </button>
          ))}
        </div>
      </div>

      {/* Results Grid */}
      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D0D16] p-10 text-center">
          <p className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            No matching games found
          </p>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Try clearing one of your active filters or search terms.
          </p>
          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 min-h-[44px] px-5 rounded-2xl bg-purple-600 text-xs font-semibold text-white hover:bg-purple-500 transition"
          >
            Show All Games
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((game) => (
            <GameCard
              key={game.id}
              game={game}
              isWishlisted={wishlist.includes(game.id)}
              onToggleWishlist={onToggleWishlist}
              onSelect={onSelectGame}
            />
          ))}
        </div>
      )}
    </div>
  );
};
