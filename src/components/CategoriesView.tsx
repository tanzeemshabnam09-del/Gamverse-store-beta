import React, { useMemo, useState } from 'react';
import { ArrowLeft, ChevronRight, Compass, Gamepad2, Globe, Shield, Sword, Trophy, WifiOff, Zap } from 'lucide-react';
import type { GameCategory, GameItem } from '../types/gameverse';
import { GameCard } from './GameCard';

interface CategoriesViewProps {
  games: GameItem[];
  categories: GameCategory[];
  wishlist: string[];
  onToggleWishlist: (gameId: string) => void;
  onSelectGame: (game: GameItem) => void;
}

function getCategoryIcon(slug: string) {
  if (slug.includes('racing')) return Zap;
  if (slug.includes('open')) return Globe;
  if (slug.includes('offline')) return WifiOff;
  if (slug.includes('multi')) return Trophy;
  if (slug.includes('strategy')) return Shield;
  if (slug.includes('action')) return Sword;
  if (slug.includes('esports')) return Compass;
  return Gamepad2;
}

export const CategoriesView: React.FC<CategoriesViewProps> = ({
  games,
  categories,
  wishlist,
  onToggleWishlist,
  onSelectGame,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<GameCategory | null>(null);

  const categoryCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const cat of categories) {
      const count = games.filter(
        (g) => g.category.toLowerCase() === cat.name.toLowerCase() || g.tags.some((t) => t.toLowerCase() === cat.name.toLowerCase())
      ).length;
      map.set(cat.id, count);
    }
    return map;
  }, [games, categories]);

  const activeGames = useMemo(() => {
    if (!selectedCategory) return [];
    const target = selectedCategory.name.toLowerCase();
    return games.filter(
      (g) => g.category.toLowerCase() === target || g.tags.some((t) => t.toLowerCase() === target)
    );
  }, [games, selectedCategory]);

  if (selectedCategory) {
    return (
      <div className="space-y-6 pb-8">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setSelectedCategory(null)}
            className="min-h-[44px] min-w-[44px] rounded-2xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:border-purple-500 transition"
            aria-label="Back to categories"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              {selectedCategory.name}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {selectedCategory.description}
            </p>
          </div>
        </div>

        {activeGames.length === 0 ? (
          <div className="rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D0D16] p-8 text-center">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              No games published in {selectedCategory.name} yet.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {activeGames.map((game) => (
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
  }

  return (
    <div className="space-y-6 pb-8">
      <div>
        <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
          Categories
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Synchronized genres managed via GAMEVERSE CMS
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {categories.map((cat) => {
          const Icon = getCategoryIcon(cat.slug);
          const count = categoryCounts.get(cat.id) || 0;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className="group flex items-center justify-between gap-4 p-4 rounded-2xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 hover:border-purple-500/60 text-left transition min-h-[76px]"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div
                  className="w-11 h-11 rounded-xl flex items-center justify-center shrink-0 border border-white/10"
                  style={{ backgroundColor: `${cat.accent}18`, color: cat.accent }}
                >
                  <Icon className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white truncate">
                    {cat.name}
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    <span className="font-mono tabular-nums">{count}</span> {count === 1 ? 'game' : 'games'} · {cat.description}
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-400 group-hover:text-cyan-400 shrink-0 transition" />
            </button>
          );
        })}
      </div>
    </div>
  );
};
