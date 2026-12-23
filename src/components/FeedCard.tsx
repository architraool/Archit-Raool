import React from 'react';
import {
  CheckCircle2,
  ChevronRight,
  Heart,
  MapPin,
  MessageCircle,
  Search,
  Share2,
  Sparkles,
} from 'lucide-react';
import type { Item } from '../types';
import { formatTimeAgo } from '../constants';
import { ItemPhoto } from './ItemPhoto';

interface FeedCardProps {
  item: Item;
  liking: boolean;
  onLike: (item: Item) => void;
  onComment: (item: Item) => void;
  onShare: (item: Item) => void;
  onDetails: (item: Item) => void;
}

export const FeedCard: React.FC<FeedCardProps> = ({
  item,
  liking,
  onLike,
  onComment,
  onShare,
  onDetails,
}) => {
  const isFound = item.type === 'found';
  const isReturned = item.status === 'returned';

  return (
    <article className="bg-white rounded-[24px] p-3.5 sm:p-4 shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-card-hover)] transition-shadow duration-200 flex flex-col h-full">
      <button
        type="button"
        onClick={() => onDetails(item)}
        aria-label={`View details for ${item.title}`}
        className="group relative block w-full aspect-[4/3] rounded-[16px] overflow-hidden text-left cursor-pointer"
      >
        <ItemPhoto
          src={item.photo}
          alt={item.title}
          category={item.category}
          type={item.type}
          className="w-full h-full"
          imgClassName="group-hover:scale-[1.03] transition-transform duration-300"
          iconSize={40}
        />

        <div className="absolute inset-x-0 top-0 p-2.5 flex items-center justify-between gap-2 pointer-events-none">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold shadow-sm ${
              isFound
                ? 'bg-[var(--color-coral-strong)] text-white'
                : 'bg-[var(--color-steel)] text-white'
            }`}
          >
            {isFound ? (
              <Sparkles size={11} aria-hidden="true" />
            ) : (
              <Search size={11} aria-hidden="true" />
            )}
            <span>{isFound ? 'Found' : 'Lost'}</span>
          </span>

          {isReturned && (
            <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold bg-[var(--color-success)] text-white shadow-sm">
              <CheckCircle2 size={11} aria-hidden="true" />
              <span>Returned</span>
            </span>
          )}
        </div>
      </button>

      <div className="pt-3.5 px-1 flex-1 flex flex-col">
        <div className="flex items-center gap-1.5 text-xs text-[var(--color-ink-subtle)] min-w-0">
          <span className="truncate font-medium text-[var(--color-ink-muted)]">
            {item.category}
          </span>
          <span aria-hidden="true">·</span>
          <span className="shrink-0 tabular-nums">{formatTimeAgo(item.createdAt)}</span>
        </div>

        <button
          type="button"
          onClick={() => onDetails(item)}
          className="mt-1 text-left text-[17px] font-semibold text-[var(--color-ink)] hover:text-[var(--color-steel)] transition-colors leading-snug line-clamp-2 cursor-pointer"
        >
          {item.title}
        </button>

        <div className="mt-1.5 flex items-center gap-1.5 text-xs text-[var(--color-ink-muted)] min-w-0">
          <MapPin size={13} className="shrink-0 text-[var(--color-ink-subtle)]" aria-hidden="true" />
          <span className="truncate">{item.location}</span>
        </div>
      </div>

      <div className="mt-3.5 pt-2 border-t border-slate-100 grid grid-cols-4 gap-1">
        <button
          type="button"
          disabled={liking}
          onClick={() => onLike(item)}
          aria-pressed={item.liked}
          aria-label={item.liked ? `Unlike ${item.title}` : `Like ${item.title}`}
          className={`min-h-[44px] px-1.5 rounded-xl inline-flex items-center justify-center gap-1 text-xs font-medium transition-colors disabled:opacity-60 cursor-pointer ${
            item.liked
              ? 'text-[var(--color-coral-strong)] bg-[var(--color-coral-soft)]'
              : 'text-[var(--color-ink-muted)] hover:bg-slate-100'
          }`}
        >
          <Heart
            size={16}
            fill={item.liked ? 'currentColor' : 'none'}
            aria-hidden="true"
          />
          <span className="tabular-nums">{item.likes}</span>
        </button>

        <button
          type="button"
          onClick={() => onComment(item)}
          aria-label={`Comments on ${item.title}`}
          className="min-h-[44px] px-1.5 rounded-xl inline-flex items-center justify-center gap-1 text-xs font-medium text-[var(--color-ink-muted)] hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <MessageCircle size={16} aria-hidden="true" />
          <span className="tabular-nums">{item.comments.length}</span>
        </button>

        <button
          type="button"
          onClick={() => onShare(item)}
          aria-label={`Share ${item.title}`}
          className="min-h-[44px] px-1.5 rounded-xl inline-flex items-center justify-center gap-1 text-xs font-medium text-[var(--color-ink-muted)] hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <Share2 size={16} aria-hidden="true" />
          <span className="hidden sm:inline">Share</span>
        </button>

        <button
          type="button"
          onClick={() => onDetails(item)}
          aria-label={`Open details for ${item.title}`}
          className="min-h-[44px] px-1.5 rounded-xl inline-flex items-center justify-center gap-0.5 text-xs font-semibold text-[var(--color-steel)] hover:bg-[var(--color-steel-soft)] transition-colors cursor-pointer"
        >
          <span>Details</span>
          <ChevronRight size={14} aria-hidden="true" />
        </button>
      </div>
    </article>
  );
};
