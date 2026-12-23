import { useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Copy,
  Download,
  ExternalLink,
  Flag,
  LogOut,
  MessageCircle,
  RefreshCw,
  Search,
  Trash2,
  WifiOff,
} from 'lucide-react';
import type { ItemStatus, LostFoundItem, SheetMetadata } from '../lib/types';
import { buildAdminCsv, downloadCsvFile, formatReadableDate, timeAgo } from '../lib/utils';
import { BrandWordmark } from './BrandWordmark';
import { ItemPhoto } from './ItemPhoto';

type StatFilter = 'all' | 'reported' | 'open' | 'returned' | 'hidden' | 'comments';
type SortOption = 'reported' | 'newest' | 'oldest' | 'comments';

interface AdminPanelProps {
  items: LostFoundItem[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  isOffline: boolean;
  lastUpdatedLabel: string;
  sheetMeta: SheetMetadata | null;
  onRefresh: () => void;
  onZoomPhoto: (src: string, alt: string) => void;
  onStatusChange: (item: LostFoundItem, nextStatus: ItemStatus) => void;
  onDeleteItem: (item: LostFoundItem) => void;
  onDeleteComment: (item: LostFoundItem, commentId: string, authorName: string) => void;
  onBackToFeed: () => void;
  onLogout: () => void;
}

export function AdminPanel({
  items,
  loading,
  refreshing,
  error,
  isOffline,
  lastUpdatedLabel,
  sheetMeta,
  onRefresh,
  onZoomPhoto,
  onStatusChange,
  onDeleteItem,
  onDeleteComment,
  onBackToFeed,
  onLogout,
}: AdminPanelProps) {
  const [statFilter, setStatFilter] = useState<StatFilter>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'lost' | 'found'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('reported');
  const [search, setSearch] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const stats = useMemo(() => {
    const total = items.length;
    const reported = items.filter((x) => (x.flags ?? 0) > 0).length;
    const open = items.filter((x) => x.status === 'open').length;
    const returned = items.filter((x) => x.status === 'returned').length;
    const hidden = items.filter((x) => x.status === 'hidden').length;
    const comments = items.reduce((acc, x) => acc + x.comments.length, 0);
    return { total, reported, open, returned, hidden, comments };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const result = items.filter((item) => {
      if (statFilter === 'reported' && (item.flags ?? 0) === 0) return false;
      if (statFilter === 'open' && item.status !== 'open') return false;
      if (statFilter === 'returned' && item.status !== 'returned') return false;
      if (statFilter === 'hidden' && item.status !== 'hidden') return false;
      if (statFilter === 'comments' && item.comments.length === 0) return false;
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (q) {
        const commentsText = item.comments
          .map((c) => `${c.name} ${c.text} ${c.studentId ?? ''}`)
          .join(' ');
        const hay = `${item.title} ${item.description} ${item.category} ${item.location} ${item.name} ${item.email} ${item.studentId ?? ''} ${commentsText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...result].sort((a, b) => {
      if (sortBy === 'reported') {
        const flagDiff = (b.flags ?? 0) - (a.flags ?? 0);
        if (flagDiff !== 0) return flagDiff;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sortBy === 'newest') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sortBy === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      return b.comments.length - a.comments.length;
    });
  }, [items, statFilter, typeFilter, search, sortBy]);

  const handleCopy = async (value: string, key: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 1500);
    } catch {
      // ignore clipboard errors gracefully
    }
  };

  const handleExportCsv = () => {
    const csv = buildAdminCsv(filteredItems);
    const stamp = new Date().toISOString().slice(0, 10);
    downloadCsvFile(`campus-lost-found-${stamp}.csv`, csv);
  };

  const statCards: Array<{ key: StatFilter; label: string; value: number; tone: string }> = [
    { key: 'all', label: 'Total', value: stats.total, tone: 'text-[#1E293B]' },
    { key: 'reported', label: 'Reported', value: stats.reported, tone: 'text-[#8A3928]' },
    { key: 'open', label: 'Open', value: stats.open, tone: 'text-[#2C4359]' },
    { key: 'returned', label: 'Returned', value: stats.returned, tone: 'text-[#1E5741]' },
    { key: 'hidden', label: 'Hidden', value: stats.hidden, tone: 'text-[#556275]' },
    { key: 'comments', label: 'Comments', value: stats.comments, tone: 'text-[#2C4359]' },
  ];

  return (
    <div className="min-h-screen bg-[#F6F7FA] pb-14">
      <header className="sticky top-0 z-30 glass-bar border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <BrandWordmark size="sm" />
            <span className="hidden sm:inline text-xs font-semibold text-[#8A3928] pl-3 border-l border-slate-200 whitespace-nowrap">
              Admin Panel
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onBackToFeed}
              className="min-h-[40px] px-3.5 rounded-full text-xs font-medium text-[#2C4359] hover:bg-[#EBF0F5] inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Student view</span>
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="min-h-[40px] px-4 rounded-full bg-[#1E293B] hover:bg-[#0F172A] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" />
              Log out
            </button>
          </div>
        </div>
      </header>

      {isOffline && (
        <div
          className="bg-[#992F20] text-white px-4 py-2 text-xs font-medium flex items-center justify-center gap-2"
          role="status"
        >
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>Offline — showing last fetched admin records.</span>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* Heading & top actions */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#1E293B] tracking-tight">
              Moderation dashboard
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-[#556275]">
              Reported items appear first. Refreshes every 30 seconds while visible
              {lastUpdatedLabel ? ` · Updated ${lastUpdatedLabel}` : ''}.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {sheetMeta && (
              <a
                href={sheetMeta.url}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-4 rounded-full bg-white hover:bg-[#EBF0F5] text-[#2C4359] text-xs font-semibold inline-flex items-center gap-1.5 shadow-xs transition-colors whitespace-nowrap"
              >
                Open Sheet
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filteredItems.length === 0}
              className="min-h-[44px] px-4 rounded-full bg-[#4C6B8A] hover:bg-[#3D5873] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 whitespace-nowrap"
            >
              <Download className="h-4 w-4" />
              Export CSV
            </button>

            <button
              type="button"
              onClick={onRefresh}
              disabled={refreshing || loading}
              aria-label="Refresh admin list"
              className="min-h-[44px] min-w-[44px] rounded-full bg-white hover:bg-[#EBF0F5] text-[#1E293B] flex items-center justify-center shadow-xs transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* 6 clickable stat cards */}
        <section
          aria-label="Filter items by summary count"
          className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3"
        >
          {statCards.map((card) => {
            const active = statFilter === card.key;
            return (
              <button
                key={card.key}
                type="button"
                onClick={() => setStatFilter(card.key)}
                className={`card-soft p-4 text-left transition-all ${
                  active
                    ? 'ring-2 ring-[#4C6B8A] bg-[#F2F6FA]'
                    : 'hover:bg-white/90 hover:-translate-y-0.5'
                }`}
              >
                <p className="text-xs font-medium text-[#556275]">{card.label}</p>
                <p className={`mt-1 text-2xl font-bold tabular-nums ${card.tone}`}>
                  {card.value}
                </p>
              </button>
            );
          })}
        </section>

        {/* Controls */}
        <section className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1 min-w-0">
            <Search className="h-4 w-4 text-[#556275] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search title, student ID, email, comment..."
              className="w-full min-h-[44px] rounded-2xl border border-slate-200 bg-white pl-11 pr-4 text-sm text-[#1E293B] placeholder:text-slate-400 focus:border-[#4C6B8A] focus:outline-none"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | 'lost' | 'found')}
              aria-label="Filter by type"
              className="min-h-[44px] rounded-2xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-[#1E293B] focus:border-[#4C6B8A] focus:outline-none"
            >
              <option value="all">Type: All</option>
              <option value="lost">Lost</option>
              <option value="found">Found</option>
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort posts"
              className="min-h-[44px] rounded-2xl border border-slate-200 bg-white px-3.5 text-xs font-medium text-[#1E293B] focus:border-[#4C6B8A] focus:outline-none"
            >
              <option value="reported">Sort: Reported first</option>
              <option value="newest">Sort: Newest</option>
              <option value="oldest">Sort: Oldest</option>
              <option value="comments">Sort: Most comments</option>
            </select>
          </div>
        </section>

        {error && (
          <div
            className="rounded-2xl bg-[#FDF0EC] px-4 py-3.5 text-sm text-[#8A3928] flex items-start gap-2.5"
            role="alert"
          >
            <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Item cards */}
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((i) => (
              <div key={i} className="card-soft p-5 h-36 skeleton-shimmer" />
            ))}
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="card-soft py-12 px-6 text-center">
            <p className="text-base font-semibold text-[#1E293B]">No items match this view</p>
            <p className="mt-1 text-sm text-[#556275]">
              Try selecting Total or clearing your search keywords.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredItems.map((item) => {
              const flagCount = item.flags ?? 0;
              return (
                <article
                  key={item.id}
                  className={`card-soft p-4 sm:p-5 space-y-4 ${
                    flagCount > 0 ? 'ring-1 ring-[#E27A63]/50' : ''
                  }`}
                >
                  <div className="flex flex-col sm:flex-row gap-4">
                    <ItemPhoto
                      src={item.photo}
                      alt={item.title}
                      category={item.category}
                      type={item.type}
                      compact
                      className="w-full sm:w-32 h-40 sm:h-32 rounded-2xl shrink-0"
                      onZoom={item.photo ? () => onZoomPhoto(item.photo, item.title) : undefined}
                    />

                    <div className="flex-1 min-w-0 space-y-2.5">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                item.type === 'found'
                                  ? 'bg-[#FDF0EC] text-[#8A3928]'
                                  : 'bg-[#EBF0F5] text-[#2C4359]'
                              }`}
                            >
                              {item.type === 'found' ? 'Found' : 'Lost'}
                            </span>
                            {flagCount > 0 && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#FEF3C7] text-[#92400E] px-2.5 py-0.5 text-xs font-semibold tabular-nums">
                                <Flag className="h-3 w-3" />
                                {flagCount} {flagCount === 1 ? 'report' : 'reports'}
                              </span>
                            )}
                          </div>
                          <h2 className="mt-1.5 text-base sm:text-lg font-bold text-[#1E293B] leading-snug">
                            {item.title}
                          </h2>
                          <p className="text-xs text-[#556275] mt-0.5">
                            {item.category} · {item.location} · {formatReadableDate(item.date)} ·{' '}
                            {timeAgo(item.createdAt)}
                          </p>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <select
                            value={item.status}
                            aria-label={`Change status for ${item.title}`}
                            onChange={(e) =>
                              onStatusChange(item, e.target.value as ItemStatus)
                            }
                            className={`min-h-[40px] rounded-xl px-3 text-xs font-semibold border focus:outline-none ${
                              item.status === 'returned'
                                ? 'bg-[#E9F4EF] text-[#1E5741] border-emerald-200'
                                : item.status === 'hidden'
                                  ? 'bg-slate-100 text-[#556275] border-slate-300'
                                  : 'bg-[#EBF0F5] text-[#2C4359] border-slate-200'
                            }`}
                          >
                            <option value="open">Open</option>
                            <option value="returned">Returned</option>
                            <option value="hidden">Hidden</option>
                          </select>

                          <button
                            type="button"
                            onClick={() => onDeleteItem(item)}
                            aria-label={`Delete ${item.title}`}
                            className="min-h-[40px] min-w-[40px] rounded-xl bg-[#FDF0EC] hover:bg-[#F7D7CE] text-[#8A3928] flex items-center justify-center transition-colors"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>

                      <p className="text-sm text-[#1E293B] leading-relaxed line-clamp-2">
                        {item.description}
                      </p>

                      {/* Poster + Student ID with copy */}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#556275]">
                        <span>
                          Poster: <strong className="text-[#1E293B] font-medium">{item.name}</strong> ({item.email}
                          {item.phone ? `, ${item.phone}` : ''})
                        </span>

                        {item.studentId && (
                          <button
                            type="button"
                            onClick={() => handleCopy(item.studentId || '', `item-${item.id}`)}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-[#F2F5F9] hover:bg-[#E4EBF2] px-2.5 py-1.5 font-mono text-xs text-[#1E293B] transition-colors"
                            title="Copy student ID"
                          >
                            <span>ID: {item.studentId}</span>
                            {copiedKey === `item-${item.id}` ? (
                              <Check className="h-3.5 w-3.5 text-[#1E5741]" />
                            ) : (
                              <Copy className="h-3.5 w-3.5 text-[#556275]" />
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Comments moderation */}
                  {item.comments.length > 0 && (
                    <div className="pt-3 border-t border-slate-100 space-y-2">
                      <p className="text-xs font-semibold text-[#556275] inline-flex items-center gap-1.5">
                        <MessageCircle className="h-3.5 w-3.5" />
                        Comments ({item.comments.length})
                      </p>
                      <div className="space-y-2">
                        {item.comments.map((comment) => (
                          <div
                            key={comment.id}
                            className="rounded-2xl bg-[#F6F7FA] px-3.5 py-2.5 flex items-start justify-between gap-3"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-2 text-xs">
                                <span className="font-semibold text-[#1E293B]">
                                  {comment.name}
                                </span>
                                <span className="text-[#556275]">
                                  {timeAgo(comment.createdAt)}
                                </span>
                                {comment.studentId && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleCopy(comment.studentId || '', `c-${comment.id}`)
                                    }
                                    className="inline-flex items-center gap-1 rounded-md bg-white px-2 py-0.5 font-mono text-[11px] text-[#2C4359] hover:bg-[#EBF0F5] transition-colors"
                                  >
                                    {comment.studentId}
                                    {copiedKey === `c-${comment.id}` ? (
                                      <Check className="h-3 w-3 text-[#1E5741]" />
                                    ) : (
                                      <Copy className="h-3 w-3" />
                                    )}
                                  </button>
                                )}
                              </div>
                              <p className="text-xs sm:text-sm text-[#1E293B] break-words">
                                {comment.text}
                              </p>
                            </div>

                            <button
                              type="button"
                              onClick={() => onDeleteComment(item, comment.id, comment.name)}
                              aria-label={`Delete comment by ${comment.name}`}
                              className="min-h-[36px] min-w-[36px] rounded-lg text-[#8A3928] hover:bg-[#FDF0EC] flex items-center justify-center shrink-0 transition-colors"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
