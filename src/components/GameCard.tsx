import React from 'react';
import { Heart, Star } from 'lucide-react';
import type { GameItem } from '../types/gameverse';
import { GameCoverImage } from './BrandAssets';

interface GameCardProps {
  game: GameItem;
  isWishlisted: boolean;
  onToggleWishlist: (gameId: string) => void;
  onSelect: (game: GameItem) => void;
  variant?: 'rail' | 'grid';
}

export const GameCard: React.FC<GameCardProps> = ({
  game,
  isWishlisted,
  onToggleWishlist,
  onSelect,
  variant = 'grid',
}) => {
  const priceLabel = game.price === 0 ? 'Free' : `$${game.price.toFixed(2)}`;

  return (
    <article
      className={`group relative flex flex-col rounded-2xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 overflow-hidden transition-transform duration-200 hover:-translate-y-0.5 ${
        variant === 'rail' ? 'w-[248px] sm:w-[272px] shrink-0' : 'w-full'
      }`}
    >
      <div className="relative aspect-[16/10] w-full overflow-hidden bg-slate-900">
        <button
          type="button"
          onClick={() => onSelect(game)}
          className="block w-full h-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-400"
          aria-label={`View details for ${game.name}`}
        >
          <GameCoverImage
            src={game.coverUrl}
            alt={`${game.name} cover artwork`}
            title={game.name}
            accentColor={game.accentColor}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
        </button>

        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onToggleWishlist(game.id);
          }}
          aria-label={isWishlisted ? `Remove ${game.name} from wishlist` : `Save ${game.name} to wishlist`}
          className="absolute top-2 right-2 min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl bg-black/55 backdrop-blur-md text-white hover:bg-black/80 transition"
        >
          <Heart
            className={`w-4 h-4 ${isWishlisted ? 'fill-purple-400 text-purple-400' : 'text-white/90'}`}
          />
        </button>

        <div className="pointer-events-none absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-xs text-white/95">
          <span className="font-mono tabular-nums font-medium flex items-center gap-1">
            <Star className="w-3.5 h-3.5 fill-cyan-400 text-cyan-400" aria-hidden="true" />
            {game.rating.toFixed(1)}
          </span>
          <span className="font-mono tabular-nums font-semibold">
            {priceLabel}
          </span>
        </div>
      </div>

      <button
        type="button"
        onClick={() => onSelect(game)}
        className="flex flex-1 flex-col justify-between p-3.5 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-purple-500"
      >
        <div>
          <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white truncate">
            {game.name}
          </h3>
          <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 truncate">
            <span>{game.category}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{game.size}</span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{game.platforms.join(' / ')}</span>
          </div>
        </div>
      </button>
    </article>
  );
};
