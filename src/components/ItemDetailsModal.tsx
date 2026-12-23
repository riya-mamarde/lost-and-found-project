import { useState, useEffect, useRef, useMemo } from 'react';
import {
  AlertCircle,
  Bell,
  Building2,
  Calendar,
  CheckCircle2,
  Flag,
  Heart,
  KeyRound,
  Loader2,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Send,
  Share2,
  UserRound,
  X,
} from 'lucide-react';
import type { BackendMode, LostFoundItem } from '../lib/types';
import { findPossibleMatches, formatReadableDate, timeAgo } from '../lib/utils';
import { ItemPhoto } from './ItemPhoto';
import { PossibleMatches } from './PossibleMatches';

interface ItemDetailsModalProps {
  item: LostFoundItem | null;
  allItems: LostFoundItem[];
  mode: BackendMode;
  focusComments?: boolean;
  isLiking: boolean;
  onClose: () => void;
  onZoomPhoto: (src: string, alt: string) => void;
  onLike: (item: LostFoundItem) => void;
  onShare: (item: LostFoundItem) => void;
  onComment: (itemId: string, name: string, text: string) => Promise<void>;
  onNotify: (item: LostFoundItem, name: string, email: string, text: string) => Promise<void>;
  onResolve: (item: LostFoundItem, pin: string) => Promise<void>;
  onRequestReport: (item: LostFoundItem) => void;
  onSelectMatch: (item: LostFoundItem) => void;
}

export function ItemDetailsModal({
  item,
  allItems,
  mode,
  focusComments = false,
  isLiking,
  onClose,
  onZoomPhoto,
  onLike,
  onShare,
  onComment,
  onNotify,
  onResolve,
  onRequestReport,
  onSelectMatch,
}: ItemDetailsModalProps) {
  const [activeSubPanel, setActiveSubPanel] = useState<'none' | 'notify' | 'resolve'>('none');

  // Comment state preserved across background list refreshes
  const [commentName, setCommentName] = useState('');
  const [commentText, setCommentText] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [commentError, setCommentError] = useState('');

  // Notify state
  const [notifyName, setNotifyName] = useState('');
  const [notifyEmail, setNotifyEmail] = useState('');
  const [notifyText, setNotifyText] = useState('');
  const [notifyBusy, setNotifyBusy] = useState(false);
  const [notifyError, setNotifyError] = useState('');

  // Resolve PIN state
  const [pinInput, setPinInput] = useState('');
  const [resolveBusy, setResolveBusy] = useState(false);
  const [resolveError, setResolveError] = useState('');

  const commentInputRef = useRef<HTMLInputElement | null>(null);
  const lastItemIdRef = useRef<string | null>(null);

  // Only reset form fields when switching to a DIFFERENT item ID (not on 30s background refresh)
  useEffect(() => {
    const nextId = item?.id ?? null;
    if (nextId !== lastItemIdRef.current) {
      lastItemIdRef.current = nextId;
      setActiveSubPanel('none');
      setCommentError('');
      setNotifyError('');
      setResolveError('');
      setPinInput('');
    }
  }, [item?.id]);

  useEffect(() => {
    if (item && focusComments) {
      const timer = window.setTimeout(() => {
        commentInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        commentInputRef.current?.focus();
      }, 150);
      return () => window.clearTimeout(timer);
    }
  }, [item?.id, focusComments]);

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, onClose]);

  const matches = useMemo(() => {
    if (!item) return [];
    return findPossibleMatches(
      {
        id: item.id,
        type: item.type,
        category: item.category,
        location: item.location,
        title: item.title,
      },
      allItems
    );
  }, [item, allItems]);

  if (!item) return null;

  const isReturned = item.status === 'returned';
  const isFound = item.type === 'found';
  const statusTone = isReturned
    ? 'bg-[#E9F4EF] text-[#1E5741]'
    : isFound
      ? 'bg-[#FDF0EC] text-[#8A3928]'
      : 'bg-[#EBF0F5] text-[#2C4359]';
  const statusLabel = isReturned ? 'Returned' : isFound ? 'Found' : 'Lost';

  const mailtoHref = `mailto:${encodeURIComponent(item.email)}?subject=${encodeURIComponent(
    `Campus Lost & Found: ${item.title}`
  )}`;

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentName.trim() || !commentText.trim()) {
      setCommentError('Enter your name and comment.');
      return;
    }
    setCommentError('');
    setCommentBusy(true);
    try {
      await onComment(item.id, commentName.trim(), commentText.trim());
      setCommentText('');
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : 'Could not post comment.');
    } finally {
      setCommentBusy(false);
    }
  };

  const handleNotifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^[^\s@,;]+@[^\s@,;]+\.[^\s@,;]+$/.test(notifyEmail.trim())) {
      setNotifyError('Enter a valid email address.');
      return;
    }
    if (!notifyText.trim()) {
      setNotifyError('Write a short message so the poster knows how to reach you.');
      return;
    }
    setNotifyError('');
    setNotifyBusy(true);
    try {
      await onNotify(item, notifyName.trim(), notifyEmail.trim(), notifyText.trim());
      setNotifyText('');
      setActiveSubPanel('none');
    } catch (err) {
      setNotifyError(err instanceof Error ? err.message : 'Could not send notification.');
    } finally {
      setNotifyBusy(false);
    }
  };

  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{4}$/.test(pinInput.trim())) {
      setResolveError('Enter the 4-digit PIN set when posting this item.');
      return;
    }
    setResolveError('');
    setResolveBusy(true);
    try {
      await onResolve(item, pinInput.trim());
      setPinInput('');
      setActiveSubPanel('none');
    } catch (err) {
      setResolveError(err instanceof Error ? err.message : 'Wrong PIN.');
    } finally {
      setResolveBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-slate-900/45 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="item-details-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="glass-modal w-full sm:max-w-2xl max-h-[92vh] sm:max-h-[88vh] rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden animate-enter">
        {/* Sticky header */}
        <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200/80 bg-white/90 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <span
              className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold shrink-0 ${statusTone}`}
            >
              {isReturned && <CheckCircle2 className="h-3.5 w-3.5" />}
              {statusLabel}
            </span>
            <span className="text-xs text-[#556275] truncate">{item.category}</span>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close item details"
            className="min-h-[44px] min-w-[44px] -mr-2 rounded-full flex items-center justify-center text-[#556275] hover:bg-slate-100 hover:text-[#1E293B] transition-colors shrink-0"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="overflow-y-auto flex-1 px-5 py-5 space-y-5">
          {/* Photo */}
          <ItemPhoto
            src={item.photo}
            alt={item.title}
            category={item.category}
            type={item.type}
            className="aspect-[16/10] w-full rounded-3xl"
            onZoom={item.photo ? () => onZoomPhoto(item.photo, item.title) : undefined}
          />

          {/* Title & metadata */}
          <div className="space-y-2">
            <h2
              id="item-details-title"
              className="text-2xl font-bold text-[#1E293B] leading-snug"
            >
              {item.title}
            </h2>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-[#556275]">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="h-4 w-4 text-[#4C6B8A]" />
                {item.location}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="h-4 w-4 text-[#4C6B8A]" />
                {formatReadableDate(item.date)}
              </span>
              <span className="text-xs">Posted {timeAgo(item.createdAt || item.date)}</span>
            </div>
          </div>

          {/* Description */}
          <p className="text-sm leading-relaxed text-[#1E293B] whitespace-pre-wrap break-words">
            {item.description}
          </p>

          {/* Found item custody details */}
          {isFound && (
            <div className="rounded-2xl bg-[#FDF0EC] px-4 py-3.5 text-sm text-[#8A3928]">
              <div className="flex items-start gap-2.5">
                <Building2 className="h-4.5 w-4.5 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">
                    {item.holding === 'submitted'
                      ? 'Submitted to campus office'
                      : 'With finder'}
                  </p>
                  {item.holding === 'submitted' && (
                    <p className="text-xs mt-0.5">
                      {item.place}
                      {item.department ? ` · ${item.department}` : ''}
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Poster contact details (never includes studentId) */}
          <div className="rounded-2xl bg-[#F6F7FA] p-4 space-y-2">
            <p className="text-xs font-semibold text-[#556275]">Posted by</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-[#1E293B]">
              <div className="flex items-center gap-2 min-w-0">
                <UserRound className="h-4 w-4 text-[#4C6B8A] shrink-0" />
                <span className="truncate font-medium">{item.name}</span>
              </div>
              <a
                href={mailtoHref}
                className="flex items-center gap-2 min-w-0 text-[#2C4359] hover:underline"
              >
                <Mail className="h-4 w-4 text-[#4C6B8A] shrink-0" />
                <span className="truncate">{item.email}</span>
              </a>
              {item.phone && (
                <a
                  href={`tel:${item.phone.replace(/\D/g, '')}`}
                  className="flex items-center gap-2 min-w-0 text-[#2C4359] hover:underline"
                >
                  <Phone className="h-4 w-4 text-[#4C6B8A] shrink-0" />
                  <span className="font-mono text-xs">{item.phone}</span>
                </a>
              )}
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onLike(item)}
              disabled={isLiking}
              className={`min-h-[44px] px-4 rounded-full text-sm font-medium inline-flex items-center gap-2 transition-colors disabled:opacity-60 ${
                item.liked
                  ? 'bg-[#FDF0EC] text-[#8A3928]'
                  : 'bg-slate-100 hover:bg-slate-200 text-[#1E293B]'
              }`}
            >
              <Heart className={`h-4 w-4 ${item.liked ? 'fill-current' : ''}`} />
              <span className="tabular-nums">{item.likes}</span>
            </button>

            <a
              href={mailtoHref}
              className="min-h-[44px] px-4 rounded-full bg-[#4C6B8A] hover:bg-[#3D5873] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors"
            >
              <Mail className="h-4 w-4" />
              Email
            </a>

            <button
              type="button"
              onClick={() =>
                setActiveSubPanel((prev) => (prev === 'notify' ? 'none' : 'notify'))
              }
              className="min-h-[44px] px-4 rounded-full bg-[#EBF0F5] hover:bg-[#DCE5EE] text-[#2C4359] text-sm font-medium inline-flex items-center gap-2 transition-colors"
            >
              <Bell className="h-4 w-4" />
              Notify
            </button>

            <button
              type="button"
              onClick={() => onShare(item)}
              className="min-h-[44px] px-4 rounded-full bg-slate-100 hover:bg-slate-200 text-[#1E293B] text-sm font-medium inline-flex items-center gap-2 transition-colors"
            >
              <Share2 className="h-4 w-4" />
              Share
            </button>

            {!isReturned && (
              <button
                type="button"
                onClick={() =>
                  setActiveSubPanel((prev) => (prev === 'resolve' ? 'none' : 'resolve'))
                }
                className="min-h-[44px] px-4 rounded-full bg-[#E9F4EF] hover:bg-[#D5ECE1] text-[#1E5741] text-sm font-medium inline-flex items-center gap-2 transition-colors"
              >
                <KeyRound className="h-4 w-4" />
                Mark as returned
              </button>
            )}

            <button
              type="button"
              onClick={() => onRequestReport(item)}
              className="min-h-[44px] px-4 rounded-full bg-white hover:bg-[#FDF0EC] text-[#8A3928] text-sm font-medium inline-flex items-center gap-2 border border-[#F3D1C7] transition-colors"
            >
              <Flag className="h-4 w-4" />
              Report post
            </button>
          </div>

          {/* Notify sub-panel */}
          {activeSubPanel === 'notify' && (
            <form
              onSubmit={handleNotifySubmit}
              className="rounded-3xl bg-[#EBF0F5] p-4 space-y-3 animate-enter"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#1E293B]">Notify poster</h3>
                <button
                  type="button"
                  onClick={() => setActiveSubPanel('none')}
                  className="text-xs font-medium text-[#2C4359] hover:underline"
                >
                  Cancel
                </button>
              </div>
              <p className="text-xs text-[#2C4359]">
                {mode === 'apps_script'
                  ? 'Sends an email directly to the poster with your reply-to address.'
                  : 'Saves your contact notice as a comment on this post so the poster sees it right away.'}
              </p>

              {notifyError && (
                <div className="flex items-center gap-2 text-xs text-[#8A3928] bg-[#FDF0EC] rounded-xl px-3 py-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{notifyError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={notifyName}
                  onChange={(e) => setNotifyName(e.target.value)}
                  placeholder="Your name"
                  maxLength={80}
                  className="min-h-[44px] rounded-2xl border border-slate-200 bg-white px-3.5 text-sm text-[#1E293B] focus:border-[#4C6B8A] focus:outline-none"
                />
                <input
                  type="email"
                  required
                  value={notifyEmail}
                  onChange={(e) => setNotifyEmail(e.target.value)}
                  placeholder="Your email"
                  className="min-h-[44px] rounded-2xl border border-slate-200 bg-white px-3.5 text-sm text-[#1E293B] focus:border-[#4C6B8A] focus:outline-none"
                />
              </div>
              <textarea
                rows={3}
                required
                value={notifyText}
                onChange={(e) => setNotifyText(e.target.value)}
                maxLength={500}
                placeholder="Where and when can they meet you?"
                className="w-full rounded-2xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm text-[#1E293B] focus:border-[#4C6B8A] focus:outline-none"
              />
              <button
                type="submit"
                disabled={notifyBusy}
                className="min-h-[44px] px-5 rounded-full bg-[#4C6B8A] hover:bg-[#3D5873] text-white text-sm font-medium inline-flex items-center gap-2 transition-colors disabled:opacity-60"
              >
                {notifyBusy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                Send notification
              </button>
            </form>
          )}

          {/* Mark as returned PIN sub-panel */}
          {activeSubPanel === 'resolve' && !isReturned && (
            <form
              onSubmit={handleResolveSubmit}
              className="rounded-3xl bg-[#E9F4EF] p-4 space-y-3 animate-enter"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-[#1E5741]">
                  Mark item as returned
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveSubPanel('none')}
                  className="text-xs font-medium text-[#1E5741] hover:underline"
                >
                  Cancel
                </button>
              </div>
              <p className="text-xs text-[#1E5741]">
                Enter the 4-digit PIN created when this post was submitted.
              </p>

              {resolveError && (
                <div className="flex items-center gap-2 text-xs text-[#8A3928] bg-[#FDF0EC] rounded-xl px-3 py-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{resolveError}</span>
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  placeholder="4-digit PIN"
                  className="flex-1 min-h-[44px] rounded-2xl border border-emerald-200 bg-white px-4 font-mono text-base tracking-[0.25em] text-[#1E293B] focus:border-[#2E7D5E] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={resolveBusy}
                  className="min-h-[44px] px-5 rounded-full bg-[#2E7D5E] hover:bg-[#1E5741] text-white text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 whitespace-nowrap"
                >
                  {resolveBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  Confirm return
                </button>
              </div>
            </form>
          )}

          {/* Possible Matches */}
          <PossibleMatches
            matches={matches}
            heading="Possible matches"
            onSelectItem={onSelectMatch}
          />

          {/* Comments */}
          <section className="pt-2 border-t border-slate-200/80 space-y-4">
            <div className="flex items-center gap-2">
              <MessageCircle className="h-4.5 w-4.5 text-[#4C6B8A]" />
              <h3 className="text-base font-semibold text-[#1E293B]">
                Comments <span className="text-[#556275] font-normal tabular-nums">({item.comments.length})</span>
              </h3>
            </div>

            {item.comments.length === 0 ? (
              <p className="text-sm text-[#556275]">
                No comments yet. Leave a helpful note if you spotted this item.
              </p>
            ) : (
              <div className="space-y-2.5">
                {item.comments.map((comment) => (
                  <div
                    key={comment.id}
                    className="rounded-2xl bg-[#F6F7FA] px-4 py-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-[#1E293B] truncate">
                        {comment.name}
                      </span>
                      <span className="text-[#556275] shrink-0">
                        {timeAgo(comment.createdAt)}
                      </span>
                    </div>
                    <p className="text-sm text-[#1E293B] leading-relaxed whitespace-pre-wrap break-words">
                      {comment.text}
                    </p>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleCommentSubmit} className="space-y-2.5 pt-1">
              {commentError && (
                <div className="flex items-center gap-2 text-xs text-[#8A3928] bg-[#FDF0EC] rounded-xl px-3 py-2">
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{commentError}</span>
                </div>
              )}
              <input
                ref={commentInputRef}
                type="text"
                value={commentName}
                onChange={(e) => setCommentName(e.target.value)}
                placeholder="Your name"
                maxLength={80}
                className="w-full min-h-[44px] rounded-2xl border border-slate-200 bg-white px-4 text-sm text-[#1E293B] placeholder:text-slate-400 focus:border-[#4C6B8A] focus:outline-none"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  placeholder="Write a comment..."
                  maxLength={500}
                  className="flex-1 min-w-0 min-h-[44px] rounded-2xl border border-slate-200 bg-white px-4 text-sm text-[#1E293B] placeholder:text-slate-400 focus:border-[#4C6B8A] focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={commentBusy}
                  className="min-h-[44px] min-w-[44px] px-4 rounded-2xl bg-[#4C6B8A] hover:bg-[#3D5873] text-white text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60 shrink-0"
                  aria-label="Post comment"
                >
                  {commentBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  <span className="hidden sm:inline">Post</span>
                </button>
              </div>
            </form>
          </section>
        </div>
      </div>
    </div>
  );
}
