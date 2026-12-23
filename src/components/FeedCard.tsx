import { CheckCircle2, Heart, MessageCircle, Share2 } from 'lucide-react';
import type { LostFoundItem } from '../lib/types';
import { timeAgo } from '../lib/utils';
import { ItemPhoto } from './ItemPhoto';

interface FeedCardProps {
  item: LostFoundItem;
  isLiking: boolean;
  onLike: (item: LostFoundItem) => void;
  onComment: (item: LostFoundItem) => void;
  onShare: (item: LostFoundItem) => void;
  onOpenDetails: (item: LostFoundItem) => void;
}

export function FeedCard({
  item,
  isLiking,
  onLike,
  onComment,
  onShare,
  onOpenDetails,
}: FeedCardProps) {
  const isReturned = item.status === 'returned';
  const isFound = item.type === 'found';

  const statusTone = isReturned
    ? 'bg-[#E9F4EF] text-[#1E5741]'
    : isFound
      ? 'bg-[#FDF0EC] text-[#8A3928]'
      : 'bg-[#EBF0F5] text-[#2C4359]';

  const statusLabel = isReturned ? 'Returned' : isFound ? 'Found' : 'Lost';

  return (
    <article className="card-soft overflow-hidden flex flex-col transition-transform duration-200 hover:-translate-y-0.5">
      <button
        type="button"
        onClick={() => onOpenDetails(item)}
        className="relative block w-full text-left overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2"
        aria-label={`View details for ${item.title}`}
      >
        <ItemPhoto
          src={item.photo}
          alt={item.title}
          category={item.category}
          type={item.type}
          className="aspect-[4/3] w-full"
        />
        <span
          className={`absolute top-3 left-3 inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold shadow-sm ${statusTone}`}
        >
          {isReturned && <CheckCircle2 className="h-3.5 w-3.5" />}
          {statusLabel}
        </span>
      </button>

      <div className="p-4 flex flex-col flex-1">
        <button
          type="button"
          onClick={() => onOpenDetails(item)}
          className="text-left focus-visible:outline-2 focus-visible:outline-offset-2 rounded-lg"
        >
          <h3 className="text-base font-semibold text-[#1E293B] leading-snug line-clamp-2">
            {item.title}
          </h3>
        </button>

        <div className="mt-1.5 flex items-center flex-wrap gap-x-1.5 gap-y-0.5 text-xs text-[#556275]">
          <span className="truncate max-w-[160px]">{item.location}</span>
          <span aria-hidden="true">·</span>
          <span>{timeAgo(item.createdAt || item.date)}</span>
          {item.category && (
            <>
              <span aria-hidden="true">·</span>
              <span>{item.category}</span>
            </>
          )}
        </div>

        <div className="mt-auto pt-3.5">
          <div className="border-t border-slate-100 pt-2.5 flex items-center justify-between gap-1">
            <button
              type="button"
              onClick={() => onLike(item)}
              disabled={isLiking}
              aria-label={item.liked ? 'Unlike post' : 'Like post'}
              aria-pressed={item.liked}
              className={`min-h-[44px] px-2.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-medium transition-colors disabled:opacity-60 whitespace-nowrap ${
                item.liked
                  ? 'text-[#8A3928] bg-[#FDF0EC]'
                  : 'text-[#556275] hover:bg-slate-100 hover:text-[#1E293B]'
              }`}
            >
              <Heart className={`h-4 w-4 ${item.liked ? 'fill-current' : ''}`} />
              <span className="tabular-nums">{item.likes}</span>
            </button>

            <button
              type="button"
              onClick={() => onComment(item)}
              aria-label="Open comments"
              className="min-h-[44px] px-2.5 rounded-xl inline-flex items-center gap-1.5 text-xs font-medium text-[#556275] hover:bg-slate-100 hover:text-[#1E293B] transition-colors whitespace-nowrap"
            >
              <MessageCircle className="h-4 w-4" />
              <span className="tabular-nums">{item.comments.length}</span>
            </button>

            <button
              type="button"
              onClick={() => onShare(item)}
              aria-label="Share post link"
              className="min-h-[44px] px-2.5 rounded-xl inline-flex items-center gap-1 text-xs font-medium text-[#556275] hover:bg-slate-100 hover:text-[#1E293B] transition-colors whitespace-nowrap"
            >
              <Share2 className="h-4 w-4" />
              <span className="hidden min-[380px]:inline">Share</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenDetails(item)}
              className="min-h-[44px] px-3.5 rounded-xl bg-[#EBF0F5] hover:bg-[#DCE5EE] text-[#2C4359] text-xs font-semibold transition-colors whitespace-nowrap"
            >
              Details
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
