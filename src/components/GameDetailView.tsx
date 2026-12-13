import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  Download,
  ExternalLink,
  Heart,
  ShoppingBag,
  Star,
} from 'lucide-react';
import type { GameItem, UserProfile } from '../types/gameverse';
import { api } from '../lib/api';
import { GameCoverImage } from './BrandAssets';
import { DownloadConfirmModal } from './DownloadConfirmModal';
import { GameCard } from './GameCard';

interface GameDetailViewProps {
  game: GameItem;
  allGames: GameItem[];
  wishlist: string[];
  favorites: string[];
  inCart: boolean;
  user: UserProfile | null;
  token: string | null;
  onBack: () => void;
  onToggleWishlist: (gameId: string) => void;
  onToggleFavorite: (gameId: string) => void;
  onAddToCart: (gameId: string) => void;
  onSelectGame: (game: GameItem) => void;
  onGameUpdated: (updated: GameItem) => void;
  onRequireAuth: () => void;
}

export const GameDetailView: React.FC<GameDetailViewProps> = ({
  game,
  allGames,
  wishlist,
  favorites,
  inCart,
  user,
  token,
  onBack,
  onToggleWishlist,
  onToggleFavorite,
  onAddToCart,
  onSelectGame,
  onGameUpdated,
  onRequireAuth,
}) => {
  const [showDownloadModal, setShowDownloadModal] = useState(false);
  const [activeShot, setActiveShot] = useState(0);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);
  const [reviewError, setReviewError] = useState('');

  const screenshots = game.screenshotUrls.length > 0 ? game.screenshotUrls : [game.coverUrl];

  const similarGames = useMemo(() => {
    return allGames
      .filter((g) => g.id !== game.id && (g.category === game.category || g.tags.some((t) => game.tags.includes(t))))
      .slice(0, 4);
  }, [allGames, game]);

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token || !user) {
      onRequireAuth();
      return;
    }
    if (!reviewComment.trim()) return;
    setReviewSubmitting(true);
    setReviewError('');
    try {
      const res = await api.postReview(game.id, reviewRating, reviewComment.trim(), token);
      onGameUpdated(res.game);
      setReviewComment('');
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : 'Could not post review.');
    } finally {
      setReviewSubmitting(false);
    }
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Back Header */}
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={onBack}
          className="min-h-[44px] px-3.5 rounded-2xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 inline-flex items-center gap-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:border-purple-500 transition"
        >
          <ArrowLeft className="w-4 h-4" />
          Back
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleWishlist(game.id)}
            aria-label="Toggle wishlist"
            className="min-h-[44px] min-w-[44px] rounded-2xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:border-purple-500 transition"
          >
            <Heart className={`w-5 h-5 ${wishlist.includes(game.id) ? 'fill-purple-500 text-purple-500' : ''}`} />
          </button>
          <button
            type="button"
            onClick={() => onToggleFavorite(game.id)}
            aria-label="Toggle favorite"
            className="min-h-[44px] min-w-[44px] rounded-2xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 flex items-center justify-center text-slate-700 dark:text-slate-200 hover:border-cyan-400 transition"
          >
            <Bookmark className={`w-5 h-5 ${favorites.includes(game.id) ? 'fill-cyan-400 text-cyan-400' : ''}`} />
          </button>
        </div>
      </div>

      {/* Hero Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        <div className="lg:col-span-7 space-y-3">
          <div className="aspect-[16/9] rounded-3xl overflow-hidden border border-slate-200 dark:border-white/10 bg-[#0B0B14]">
            <GameCoverImage
              src={screenshots[activeShot] || game.coverUrl}
              alt={`${game.name} screenshot`}
              title={game.name}
              accentColor={game.accentColor}
              className="w-full h-full object-cover"
            />
          </div>
          {screenshots.length > 1 && (
            <div className="flex gap-2.5 overflow-x-auto no-scrollbar pb-1">
              {screenshots.map((shot, idx) => (
                <button
                  key={`${shot}-${idx}`}
                  type="button"
                  onClick={() => setActiveShot(idx)}
                  className={`w-28 aspect-[16/10] rounded-xl overflow-hidden border shrink-0 transition ${
                    activeShot === idx ? 'border-cyan-400 ring-2 ring-cyan-400/30' : 'border-white/10 opacity-70 hover:opacity-100'
                  }`}
                >
                  <GameCoverImage src={shot} alt={`${game.name} thumbnail ${idx + 1}`} title={game.name} />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Contiguous Purchase & Download Module */}
        <div className="lg:col-span-5 rounded-3xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 p-6 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div className="flex items-start gap-4">
              <div className="w-16 h-16 rounded-2xl overflow-hidden border border-slate-200 dark:border-white/15 shrink-0">
                <GameCoverImage src={game.iconUrl} alt={`${game.name} icon`} title={game.name} accentColor={game.accentColor} />
              </div>
              <div className="min-w-0">
                <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white tracking-tight text-balance">
                  {game.name}
                </h1>
                <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                  {game.developer} · {game.category}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3 py-4 border-y border-slate-200 dark:border-white/10 text-center">
              <div>
                <p className="font-mono tabular-nums text-base font-bold text-slate-900 dark:text-white flex items-center justify-center gap-1">
                  <Star className="w-4 h-4 fill-cyan-400 text-cyan-400" />
                  {game.rating.toFixed(1)}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  {game.reviewCount} reviews
                </p>
              </div>
              <div>
                <p className="font-mono tabular-nums text-base font-bold text-slate-900 dark:text-white">
                  {game.size}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Size</p>
              </div>
              <div>
                <p className="font-mono tabular-nums text-base font-bold text-slate-900 dark:text-white">
                  {game.price === 0 ? 'Free' : `$${game.price.toFixed(2)}`}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">Price</p>
              </div>
            </div>

            <div className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300">
              <p>
                <span className="text-slate-400">Supported Platforms:</span> {game.platforms.join(', ')}
              </p>
              <p>
                <span className="text-slate-400">Release Channel:</span> {game.downloadSourceType}
              </p>
            </div>
          </div>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => setShowDownloadModal(true)}
              className="w-full min-h-[48px] rounded-2xl bg-gradient-to-r from-purple-600 to-cyan-500 text-sm font-semibold text-white flex items-center justify-center gap-2 hover:opacity-95 active:scale-[0.98] transition"
            >
              <Download className="w-4 h-4" />
              {game.downloadSourceType === 'Browser Game' ? 'Play Official Browser Game' : 'Download / Get Game'}
            </button>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onAddToCart(game.id)}
                className={`min-h-[44px] rounded-2xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
                  inCart
                    ? 'border-cyan-400/50 bg-cyan-500/10 text-cyan-500 dark:text-cyan-300'
                    : 'border-slate-200 dark:border-white/15 text-slate-700 dark:text-slate-200 hover:border-purple-500'
                }`}
              >
                <ShoppingBag className="w-4 h-4" />
                {inCart ? 'In Cart' : 'Add to Cart'}
              </button>

              <a
                href={game.officialWebsiteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] rounded-2xl border border-slate-200 dark:border-white/15 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:border-cyan-400 flex items-center justify-center gap-1.5 transition"
              >
                <span>Official Site</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Description */}
      <section className="rounded-3xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 p-6 space-y-3">
        <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
          About {game.name}
        </h2>
        <p className="text-sm sm:text-base leading-relaxed text-slate-600 dark:text-slate-300 max-w-3xl">
          {game.description}
        </p>
      </section>

      {/* Ratings & Reviews */}
      <section className="rounded-3xl bg-white dark:bg-[#0D0D16] border border-slate-200 dark:border-white/10 p-6 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Ratings & Reviews
          </h2>
          <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
            {game.rating.toFixed(1)} / 5.0 · {game.reviewCount} total
          </span>
        </div>

        <form onSubmit={handleReviewSubmit} className="space-y-3 pb-4 border-b border-slate-200 dark:border-white/10">
          <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 dark:text-slate-400">Your rating:</span>
            {[1, 2, 3, 4, 5].map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setReviewRating(star)}
                aria-label={`Rate ${star} stars`}
                className="min-h-[40px] min-w-[36px] flex items-center justify-center"
              >
                <Star
                  className={`w-5 h-5 ${
                    star <= reviewRating ? 'fill-cyan-400 text-cyan-400' : 'text-slate-400 dark:text-slate-600'
                  }`}
                />
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder={user ? 'Share your gameplay experience...' : 'Sign in to post a review...'}
              className="flex-1 min-h-[46px] px-4 rounded-2xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-purple-500"
            />
            <button
              type="submit"
              disabled={reviewSubmitting}
              className="min-h-[46px] px-5 rounded-2xl bg-purple-600 text-xs font-semibold text-white hover:bg-purple-500 transition whitespace-nowrap"
            >
              {reviewSubmitting ? 'Posting...' : user ? 'Post Review' : 'Sign In'}
            </button>
          </div>
          {reviewError && <p className="text-xs text-rose-400">{reviewError}</p>}
        </form>

        {game.reviews.length === 0 ? (
          <p className="text-sm text-slate-500 dark:text-slate-400">
            No written reviews yet. Be the first player to review {game.name}.
          </p>
        ) : (
          <div className="space-y-4">
            {game.reviews.map((rev) => (
              <div key={rev.id} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-900 dark:text-white">{rev.userName}</span>
                  <span className="font-mono tabular-nums text-cyan-500 dark:text-cyan-400">
                    {rev.rating.toFixed(1)} / 5
                  </span>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-300">{rev.comment}</p>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Similar Games */}
      {similarGames.length > 0 && (
        <section className="space-y-4">
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-white">
            Similar Games
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {similarGames.map((sim) => (
              <GameCard
                key={sim.id}
                game={sim}
                isWishlisted={wishlist.includes(sim.id)}
                onToggleWishlist={onToggleWishlist}
                onSelect={onSelectGame}
              />
            ))}
          </div>
        </section>
      )}

      {showDownloadModal && (
        <DownloadConfirmModal
          game={game}
          onClose={() => setShowDownloadModal(false)}
          onRecordedClick={(id, count) => {
            onGameUpdated({ ...game, id, downloadClicks: count });
          }}
        />
      )}
    </div>
  );
};
