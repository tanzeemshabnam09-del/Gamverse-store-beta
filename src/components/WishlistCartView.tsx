import React, { useMemo, useState } from 'react';
import { Bookmark, Clock, ExternalLink, Heart, ShoppingBag, Trash2 } from 'lucide-react';
import type { CartItem, GameItem, UserProfile } from '../types/gameverse';
import { GameCoverImage } from './BrandAssets';
import { GameCard } from './GameCard';

interface WishlistCartViewProps {
  games: GameItem[];
  wishlist: string[];
  favorites: string[];
  cart: CartItem[];
  recentlyViewed: string[];
  user: UserProfile | null;
  onToggleWishlist: (gameId: string) => void;
  onRemoveFromCart: (gameId: string) => void;
  onClearCart: () => void;
  onSelectGame: (game: GameItem) => void;
  onGoToProfile: () => void;
}

export const WishlistCartView: React.FC<WishlistCartViewProps> = ({
  games,
  wishlist,
  favorites,
  cart,
  recentlyViewed,
  user,
  onToggleWishlist,
  onRemoveFromCart,
  onClearCart,
  onSelectGame,
  onGoToProfile,
}) => {
  const [tab, setTab] = useState<'wishlist' | 'favorites' | 'cart' | 'recent'>('wishlist');
  const [checkoutDone, setCheckoutDone] = useState(false);

  const gameMap = useMemo(() => new Map(games.map((g) => [g.id, g])), [games]);

  const wishlistGames = wishlist.map((id) => gameMap.get(id)).filter(Boolean) as GameItem[];
  const favoriteGames = favorites.map((id) => gameMap.get(id)).filter(Boolean) as GameItem[];
  const recentGames = recentlyViewed.map((id) => gameMap.get(id)).filter(Boolean) as GameItem[];
  const cartGames = cart.map((c) => gameMap.get(c.gameId)).filter(Boolean) as GameItem[];

  const cartTotal = cartGames.reduce((sum, g) => sum + g.price, 0);

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
            Library & Sync
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            {user
              ? `Real-time sync active for ${user.email}`
              : 'Sign in to sync wishlist, favorites, and cart across website and mobile'}
          </p>
        </div>

        {!user && (
          <button
            type="button"
            onClick={onGoToProfile}
            className="self-start sm:self-auto min-h-[42px] px-4 rounded-xl bg-purple-600 text-xs font-semibold text-white hover:bg-purple-500 transition whitespace-nowrap"
          >
            Sign in to Sync
          </button>
        )}
      </div>

      {/* Segmented Tabs */}
      <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-slate-100 dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10">
        {[
          { id: 'wishlist' as const, label: 'Wishlist', count: wishlistGames.length, icon: Heart },
          { id: 'favorites' as const, label: 'Favorites', count: favoriteGames.length, icon: Bookmark },
          { id: 'cart' as const, label: 'Cart', count: cartGames.length, icon: ShoppingBag },
          { id: 'recent' as const, label: 'Recent', count: recentGames.length, icon: Clock },
        ].map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                setCheckoutDone(false);
              }}
              className={`min-h-[44px] px-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition whitespace-nowrap ${
                active
                  ? 'bg-white dark:bg-purple-600 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{item.label}</span>
              <span className="font-mono tabular-nums text-[11px] opacity-75">({item.count})</span>
            </button>
          );
        })}
      </div>

      {tab === 'wishlist' && (
        wishlistGames.length === 0 ? (
          <EmptyState title="Your wishlist is empty" body="Tap the heart icon on any game card to save it across devices." />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {wishlistGames.map((g) => (
              <GameCard
                key={g.id}
                game={g}
                isWishlisted
                onToggleWishlist={onToggleWishlist}
                onSelect={onSelectGame}
              />
            ))}
          </div>
        )
      )}

      {tab === 'favorites' && (
        favoriteGames.length === 0 ? (
          <EmptyState title="No favorite games yet" body="Mark games as Favorites from any game detail page." />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {favoriteGames.map((g) => (
              <GameCard
                key={g.id}
                game={g}
                isWishlisted={wishlist.includes(g.id)}
                onToggleWishlist={onToggleWishlist}
                onSelect={onSelectGame}
              />
            ))}
          </div>
        )
      )}

      {tab === 'recent' && (
        recentGames.length === 0 ? (
          <EmptyState title="No recently viewed games" body="Games you inspect will appear here for quick access." />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {recentGames.map((g) => (
              <GameCard
                key={g.id}
                game={g}
                isWishlisted={wishlist.includes(g.id)}
                onToggleWishlist={onToggleWishlist}
                onSelect={onSelectGame}
              />
            ))}
          </div>
        )
      )}

      {tab === 'cart' && (
        cartGames.length === 0 ? (
          <EmptyState
            title={checkoutDone ? 'Official links prepared' : 'Your cart is empty'}
            body={
              checkoutDone
                ? 'Your selected titles have been processed. Open any game page to launch its official store or APK download.'
                : 'Add games from their detail page to queue official store links or checkout.'
            }
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-8 space-y-3">
              {cartGames.map((g) => (
                <div
                  key={g.id}
                  className="flex items-center justify-between gap-4 p-3.5 rounded-2xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10"
                >
                  <button
                    type="button"
                    onClick={() => onSelectGame(g)}
                    className="flex items-center gap-3.5 min-w-0 text-left flex-1"
                  >
                    <div className="w-16 h-12 rounded-xl overflow-hidden shrink-0">
                      <GameCoverImage src={g.iconUrl} alt={g.name} title={g.name} accentColor={g.accentColor} />
                    </div>
                    <div className="min-w-0">
                      <p className="font-display text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {g.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {g.downloadSourceType} · {g.platforms.join(', ')}
                      </p>
                    </div>
                  </button>

                  <div className="flex items-center gap-3 shrink-0">
                    <span className="font-mono tabular-nums text-sm font-semibold text-slate-900 dark:text-white">
                      {g.price === 0 ? 'Free' : `$${g.price.toFixed(2)}`}
                    </span>
                    <button
                      type="button"
                      onClick={() => onRemoveFromCart(g.id)}
                      aria-label={`Remove ${g.name} from cart`}
                      className="min-h-[40px] min-w-[40px] rounded-xl text-slate-400 hover:text-rose-400 flex items-center justify-center transition"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="lg:col-span-4 rounded-2xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 p-5 space-y-4">
              <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                Sync Summary
              </h2>
              <div className="flex items-center justify-between text-sm text-slate-600 dark:text-slate-300">
                <span>Selected titles</span>
                <span className="font-mono tabular-nums">{cartGames.length}</span>
              </div>
              <div className="flex items-center justify-between text-base font-bold text-slate-900 dark:text-white border-t border-slate-200 dark:border-white/10 pt-3">
                <span>Estimated Store Total</span>
                <span className="font-mono tabular-nums">
                  {cartTotal === 0 ? 'Free' : `$${cartTotal.toFixed(2)}`}
                </span>
              </div>
              <div className="space-y-2">
                {cartGames.map((g) => (
                  <a
                    key={`dl-${g.id}`}
                    href={g.downloadUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full min-h-[42px] px-3.5 rounded-xl bg-white/5 border border-slate-200 dark:border-white/10 text-xs font-medium text-slate-700 dark:text-slate-200 hover:border-cyan-400 flex items-center justify-between transition"
                  >
                    <span className="truncate">Open {g.name}</span>
                    <ExternalLink className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                  </a>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  onClearCart();
                  setCheckoutDone(true);
                }}
                className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-purple-600 to-cyan-500 text-sm font-semibold text-white hover:opacity-95 transition"
              >
                Complete & Clear Queue
              </button>
            </div>
          </div>
        )
      )}
    </div>
  );
};

const EmptyState: React.FC<{ title: string; body: string }> = ({ title, body }) => (
  <div className="rounded-3xl border border-slate-200 dark:border-white/10 bg-white dark:bg-[#0D0D16] p-10 text-center">
    <h2 className="font-display text-lg font-semibold text-slate-900 dark:text-white">{title}</h2>
    <p className="mt-1.5 text-sm text-slate-500 dark:text-slate-400 max-w-md mx-auto">{body}</p>
  </div>
);
