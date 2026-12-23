import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Home,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  SlidersHorizontal,
  WifiOff,
  X,
} from 'lucide-react';
import {
  CATEGORIES,
  LOCATIONS,
  type ItemType,
  type LostFoundItem,
  type SheetMetadata,
} from '../lib/types';
import { getGreeting, timeAgo } from '../lib/utils';
import { BrandWordmark } from './BrandWordmark';
import { FeedCard } from './FeedCard';
import { ItemPhoto } from './ItemPhoto';
import { SkeletonFeed } from './SkeletonFeed';

interface StudentHomeProps {
  items: LostFoundItem[];
  loading: boolean;
  refreshing: boolean;
  error: string | null;
  isOffline: boolean;
  sheetMeta: SheetMetadata | null;
  likingIds: Set<string>;
  onRefresh: () => void;
  onRetry: () => void;
  onOpenReport: (type: ItemType) => void;
  onOpenDetails: (item: LostFoundItem, focusComments?: boolean) => void;
  onLike: (item: LostFoundItem) => void;
  onShare: (item: LostFoundItem) => void;
  onOpenAdmin: () => void;
  onLogout: () => void;
}

const PAGE_SIZE = 10;

export function StudentHome({
  items,
  loading,
  refreshing,
  error,
  isOffline,
  sheetMeta,
  likingIds,
  onRefresh,
  onRetry,
  onOpenReport,
  onOpenDetails,
  onLike,
  onShare,
  onOpenAdmin,
  onLogout,
}: StudentHomeProps) {
  const [navTab, setNavTab] = useState<'home' | 'returned'>('home');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | 'lost' | 'found'>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [locationFilter, setLocationFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'open' | 'returned'>('all');
  const [dateFilter, setDateFilter] = useState('');
  const [showFiltersMobile, setShowFiltersMobile] = useState(false);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [isScrolled, setIsScrolled] = useState(false);

  const feedSectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 170);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Reset pagination whenever filters change
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [navTab, search, typeFilter, categoryFilter, locationFilter, statusFilter, dateFilter]);

  const effectiveStatus = navTab === 'returned' ? 'returned' : statusFilter;

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (effectiveStatus !== 'all' && item.status !== effectiveStatus) return false;
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (categoryFilter !== 'all' && item.category !== categoryFilter) return false;
      if (locationFilter !== 'all' && item.location !== locationFilter) return false;
      if (dateFilter && item.date !== dateFilter) return false;
      if (q) {
        const hay = `${item.title} ${item.description} ${item.category} ${item.location} ${item.place} ${item.department}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, effectiveStatus, typeFilter, categoryFilter, locationFilter, dateFilter, search]);

  const latestItems = useMemo(() => items.slice(0, 8), [items]);
  const pagedItems = useMemo(
    () => filteredItems.slice(0, visibleCount),
    [filteredItems, visibleCount]
  );

  const hasActiveFilters =
    Boolean(search.trim()) ||
    typeFilter !== 'all' ||
    categoryFilter !== 'all' ||
    locationFilter !== 'all' ||
    statusFilter !== 'all' ||
    Boolean(dateFilter);

  const clearAllFilters = () => {
    setSearch('');
    setTypeFilter('all');
    setCategoryFilter('all');
    setLocationFilter('all');
    setStatusFilter('all');
    setDateFilter('');
    setNavTab('home');
  };

  const scrollToFeed = () => {
    feedSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleViewAllLatest = () => {
    clearAllFilters();
    scrollToFeed();
  };

  return (
    <div className="min-h-screen bg-[#F6F7FA] pb-24 md:pb-12">
      {/* Desktop Top Bar (3-zone contract) */}
      <header className="hidden md:block sticky top-0 z-30 glass-bar border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => {
              setNavTab('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="text-left focus-visible:outline-2 focus-visible:outline-offset-2 rounded-lg shrink-0"
          >
            <BrandWordmark size="sm" />
          </button>

          <nav className="flex items-center gap-6 text-sm font-medium text-[#556275]">
            <button
              type="button"
              onClick={() => {
                setNavTab('home');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#1E293B] ${
                navTab === 'home' ? 'text-[#2C4359] font-semibold underline underline-offset-8 decoration-[#4C6B8A] decoration-2' : ''
              }`}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => {
                setNavTab('returned');
                scrollToFeed();
              }}
              className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#1E293B] ${
                navTab === 'returned' ? 'text-[#1E5741] font-semibold underline underline-offset-8 decoration-[#2E7D5E] decoration-2' : ''
              }`}
            >
              Returned
            </button>
            <button
              type="button"
              onClick={() => onOpenReport('lost')}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#1E293B]"
            >
              Report Lost
            </button>
            <button
              type="button"
              onClick={() => onOpenReport('found')}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#1E293B]"
            >
              Report Found
            </button>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="whitespace-nowrap shrink-0 transition-colors hover:text-[#1E293B]"
            >
              Admin
            </button>
          </nav>

          <button
            type="button"
            onClick={onLogout}
            className="min-h-[40px] px-4 rounded-full bg-[#1E293B] hover:bg-[#0F172A] text-white text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <LogOut className="h-3.5 w-3.5" />
            Log out
          </button>
        </div>
      </header>

      {/* Offline Banner */}
      {isOffline && (
        <div
          className="bg-[#992F20] text-white px-4 py-2 text-xs font-medium flex items-center justify-center gap-2"
          role="status"
        >
          <WifiOff className="h-4 w-4 shrink-0" />
          <span>You appear to be offline. Changes will resume when connected.</span>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-3.5 sm:px-6 pt-3 sm:pt-6 space-y-5">
        {/* Rounded dusty steel-blue header with greeting and search */}
        <section className="rounded-[28px] bg-[#4C6B8A] text-white p-5 sm:p-7 shadow-[0_12px_32px_-12px_rgba(44,67,89,0.4)]">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="md:hidden mb-2">
                <BrandWordmark tone="light" size="sm" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-balance">
                {getGreeting()}
              </h1>
              <p className="text-xs sm:text-sm text-[#DCE5EE]">
                Search campus reports or post something you lost or found.
              </p>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onRefresh}
                disabled={refreshing || loading}
                aria-label="Refresh feed"
                className="min-h-[44px] min-w-[44px] rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors disabled:opacity-50"
              >
                <RefreshCw className={`h-4.5 w-4.5 ${refreshing ? 'animate-spin' : ''}`} />
              </button>
              <button
                type="button"
                onClick={onLogout}
                aria-label="Log out"
                className="md:hidden min-h-[44px] min-w-[44px] rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors"
              >
                <LogOut className="h-4.5 w-4.5" />
              </button>
            </div>
          </div>

          <div className="mt-4 flex flex-col sm:flex-row sm:items-center gap-2.5">
            <div className="relative flex-1 min-w-0">
              <Search className="h-4.5 w-4.5 text-[#4C6B8A] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search title, category, location..."
                aria-label="Search campus lost and found items"
                className="w-full min-h-[48px] rounded-2xl bg-white pl-11 pr-10 text-sm text-[#1E293B] placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-white/60 shadow-sm"
              />
              {search && (
                <button
                  type="button"
                  onClick={() => setSearch('')}
                  aria-label="Clear search"
                  className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] min-w-[36px] rounded-full flex items-center justify-center text-slate-400 hover:text-[#1E293B] hover:bg-slate-100"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {sheetMeta && (
              <a
                href={sheetMeta.url}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[44px] px-4 rounded-2xl bg-white/15 hover:bg-white/25 text-white text-xs font-medium inline-flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
              >
                Open Google Sheet
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}
          </div>
        </section>

        {/* Category chips */}
        <section aria-label="Filter by category" className="-mx-3.5 px-3.5 sm:mx-0 sm:px-0">
          <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
            {['all', ...CATEGORIES].map((cat) => {
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`min-h-[44px] px-4 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-all ${
                    active
                      ? 'bg-[#2C4359] text-white shadow-sm'
                      : 'bg-white text-[#556275] hover:bg-[#EBF0F5] hover:text-[#1E293B] shadow-[0_2px_10px_-4px_rgba(30,41,59,0.08)]'
                  }`}
                >
                  {cat === 'all' ? 'All Categories' : cat}
                </button>
              );
            })}
          </div>
        </section>

        {/* Two side-by-side cards: "I Lost" and "I Found" (shrink smoothly on scroll) */}
        <section
          aria-label="Quick report actions"
          className={`grid grid-cols-2 gap-3 sm:gap-4 transition-transform duration-300 origin-top ${
            isScrolled ? 'scale-[0.97] opacity-90' : 'scale-100 opacity-100'
          }`}
        >
          <button
            type="button"
            onClick={() => onOpenReport('lost')}
            className={`group rounded-3xl bg-[#EBF0F5] hover:bg-[#DFE8F1] text-left transition-all shadow-[0_6px_22px_-12px_rgba(44,67,89,0.28)] flex flex-col justify-between ${
              isScrolled ? 'p-3.5 sm:p-4' : 'p-4 sm:p-6'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="h-10 w-10 sm:h-11 sm:w-11 rounded-2xl bg-[#4C6B8A] text-white flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
                <Search className="h-5 w-5" />
              </span>
              <span className="text-xs font-semibold text-[#2C4359] hidden sm:inline">
                Report now
              </span>
            </div>
            <div className={isScrolled ? 'mt-2' : 'mt-4'}>
              <h2 className="text-base sm:text-xl font-bold text-[#1E293B] leading-tight">
                I Lost
              </h2>
              {!isScrolled && (
                <p className="mt-1 text-xs sm:text-sm text-[#2C4359] leading-snug">
                  Post missing details so finders can contact you.
                </p>
              )}
            </div>
          </button>

          <button
            type="button"
            onClick={() => onOpenReport('found')}
            className={`group rounded-3xl bg-[#FDF0EC] hover:bg-[#F9E3DC] text-left transition-all shadow-[0_6px_22px_-12px_rgba(138,57,40,0.26)] flex flex-col justify-between ${
              isScrolled ? 'p-3.5 sm:p-4' : 'p-4 sm:p-6'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="h-10 w-10 sm:h-11 sm:w-11 rounded-2xl bg-[#E27A63] text-white flex items-center justify-center shrink-0 transition-transform duration-200 group-hover:scale-105">
                <Plus className="h-5 w-5" />
              </span>
              <span className="text-xs font-semibold text-[#8A3928] hidden sm:inline">
                Add photo
              </span>
            </div>
            <div className={isScrolled ? 'mt-2' : 'mt-4'}>
              <h2 className="text-base sm:text-xl font-bold text-[#1E293B] leading-tight">
                I Found
              </h2>
              {!isScrolled && (
                <p className="mt-1 text-xs sm:text-sm text-[#8A3928] leading-snug">
                  Share a photo to reunite it with its owner.
                </p>
              )}
            </div>
          </button>
        </section>

        {/* Latest thumbnail strip */}
        {!loading && latestItems.length > 0 && navTab === 'home' && (
          <section aria-label="Latest campus posts" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-base sm:text-lg font-bold text-[#1E293B]">Latest</h2>
              <button
                type="button"
                onClick={handleViewAllLatest}
                className="min-h-[36px] px-3 rounded-full text-xs font-semibold text-[#4C6B8A] hover:bg-[#EBF0F5] transition-colors whitespace-nowrap"
              >
                View all
              </button>
            </div>

            <div className="flex gap-3 overflow-x-auto no-scrollbar -mx-3.5 px-3.5 sm:mx-0 sm:px-0 pb-1">
              {latestItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onOpenDetails(item)}
                  className="w-32 sm:w-36 shrink-0 text-left group focus-visible:outline-2 focus-visible:outline-offset-2 rounded-2xl"
                >
                  <div className="relative rounded-2xl overflow-hidden shadow-xs">
                    <ItemPhoto
                      src={item.photo}
                      alt={item.title}
                      category={item.category}
                      type={item.type}
                      compact
                      className="h-24 sm:h-28 w-full transition-transform duration-200 group-hover:scale-105"
                    />
                    <span
                      className={`absolute bottom-1.5 left-1.5 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        item.status === 'returned'
                          ? 'bg-[#E9F4EF] text-[#1E5741]'
                          : item.type === 'found'
                            ? 'bg-[#FDF0EC] text-[#8A3928]'
                            : 'bg-[#EBF0F5] text-[#2C4359]'
                      }`}
                    >
                      {item.status === 'returned'
                        ? 'Returned'
                        : item.type === 'found'
                          ? 'Found'
                          : 'Lost'}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs font-semibold text-[#1E293B] truncate">
                    {item.title}
                  </p>
                  <p className="text-[11px] text-[#556275] truncate">
                    {timeAgo(item.createdAt || item.date)}
                  </p>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Sticky Filter Bar */}
        <section
          ref={feedSectionRef}
          aria-label="Feed filters"
          className={`sticky top-0 md:top-16 z-20 -mx-3.5 px-3.5 sm:mx-0 sm:px-0 py-2.5 transition-all ${
            isScrolled
              ? 'glass-bar border-b border-slate-200/70 sm:rounded-2xl sm:px-3 sm:shadow-sm'
              : 'bg-transparent'
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            {/* Segmented All / Lost / Found */}
            <div className="inline-flex items-center p-1 rounded-2xl bg-[#E8EDF3] shrink-0">
              {(['all', 'lost', 'found'] as const).map((val) => (
                <button
                  key={val}
                  type="button"
                  onClick={() => setTypeFilter(val)}
                  className={`min-h-[36px] px-3 sm:px-3.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap ${
                    typeFilter === val
                      ? val === 'found'
                        ? 'bg-[#E27A63] text-white shadow-xs'
                        : val === 'lost'
                          ? 'bg-[#4C6B8A] text-white shadow-xs'
                          : 'bg-white text-[#1E293B] shadow-xs'
                      : 'text-[#556275] hover:text-[#1E293B]'
                  }`}
                >
                  {val === 'all' ? 'All' : val === 'lost' ? 'Lost' : 'Found'}
                </button>
              ))}
            </div>

            {/* Mobile toggle for extra filters */}
            <button
              type="button"
              onClick={() => setShowFiltersMobile((v) => !v)}
              className="lg:hidden min-h-[44px] px-3.5 rounded-2xl bg-white text-[#1E293B] text-xs font-medium inline-flex items-center gap-1.5 shadow-xs shrink-0"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              Filters
            </button>

            {/* Desktop inline dropdown filters */}
            <div className="hidden lg:flex items-center gap-2 flex-1 justify-end min-w-0">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                aria-label="Filter by category"
                className="min-h-[40px] rounded-xl bg-white border border-slate-200 px-3 text-xs font-medium text-[#1E293B] focus:border-[#4C6B8A] focus:outline-none"
              >
                <option value="all">Category: All</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <select
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                aria-label="Filter by location"
                className="min-h-[40px] rounded-xl bg-white border border-slate-200 px-3 text-xs font-medium text-[#1E293B] focus:border-[#4C6B8A] focus:outline-none"
              >
                <option value="all">Location: All</option>
                {LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>

              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Filter by date"
                className="min-h-[40px] rounded-xl bg-white border border-slate-200 px-3 text-xs font-medium text-[#1E293B] focus:border-[#4C6B8A] focus:outline-none"
              />

              {navTab === 'home' && (
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'all' | 'open' | 'returned')}
                  aria-label="Filter by status"
                  className="min-h-[40px] rounded-xl bg-white border border-slate-200 px-3 text-xs font-medium text-[#1E293B] focus:border-[#4C6B8A] focus:outline-none"
                >
                  <option value="all">Status: All</option>
                  <option value="open">Open</option>
                  <option value="returned">Returned</option>
                </select>
              )}

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="min-h-[40px] px-3 rounded-xl text-xs font-semibold text-[#8A3928] hover:bg-[#FDF0EC] transition-colors whitespace-nowrap"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          {/* Mobile expandable filter controls */}
          {showFiltersMobile && (
            <div className="lg:hidden mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2 p-3 rounded-2xl bg-white shadow-sm animate-enter">
              <select
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                aria-label="Filter by location"
                className="min-h-[44px] rounded-xl bg-[#F6F7FA] border border-slate-200 px-3 text-xs font-medium text-[#1E293B]"
              >
                <option value="all">All Locations</option>
                {LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>
                    {loc}
                  </option>
                ))}
              </select>

              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Filter by date"
                className="min-h-[44px] rounded-xl bg-[#F6F7FA] border border-slate-200 px-3 text-xs font-medium text-[#1E293B]"
              />

              {navTab === 'home' && (
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'all' | 'open' | 'returned')}
                  aria-label="Filter by status"
                  className="min-h-[44px] rounded-xl bg-[#F6F7FA] border border-slate-200 px-3 text-xs font-medium text-[#1E293B]"
                >
                  <option value="all">All Statuses</option>
                  <option value="open">Open only</option>
                  <option value="returned">Returned only</option>
                </select>
              )}

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="min-h-[44px] rounded-xl bg-[#FDF0EC] text-[#8A3928] text-xs font-semibold"
                >
                  Reset all filters
                </button>
              )}
            </div>
          )}
        </section>

        {/* Feed Heading */}
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-[#1E293B]">
            {navTab === 'returned' ? 'Returned items' : 'Campus feed'}
          </h2>
          {!loading && (
            <span className="text-xs font-medium text-[#556275] tabular-nums">
              {filteredItems.length} {filteredItems.length === 1 ? 'post' : 'posts'}
            </span>
          )}
        </div>

        {/* Error state */}
        {error && (
          <div
            className="card-soft p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#FDF0EC]"
            role="alert"
          >
            <div className="flex items-start gap-3 text-sm text-[#8A3928]">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={onRetry}
              className="min-h-[44px] px-5 rounded-full bg-[#8A3928] hover:bg-[#702D1F] text-white text-xs font-semibold shrink-0 transition-colors"
            >
              Try again
            </button>
          </div>
        )}

        {/* Loading skeleton */}
        {loading ? (
          <SkeletonFeed count={6} />
        ) : filteredItems.length === 0 ? (
          <div className="card-soft py-14 px-6 text-center space-y-3">
            <div className="mx-auto h-14 w-14 rounded-2xl bg-[#EBF0F5] text-[#4C6B8A] flex items-center justify-center">
              {navTab === 'returned' ? (
                <CheckCircle2 className="h-7 w-7" />
              ) : (
                <Search className="h-7 w-7" />
              )}
            </div>
            <h3 className="text-lg font-semibold text-[#1E293B]">
              {hasActiveFilters
                ? 'No matching items found'
                : navTab === 'returned'
                  ? 'No returned items yet'
                  : 'No campus reports yet'}
            </h3>
            <p className="text-sm text-[#556275] max-w-md mx-auto">
              {hasActiveFilters
                ? 'Try clearing a filter or searching with fewer keywords.'
                : 'When students report a lost or found item, it will appear live right here.'}
            </p>
            <div className="pt-2 flex flex-wrap justify-center gap-2.5">
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="min-h-[44px] px-5 rounded-full bg-[#4C6B8A] hover:bg-[#3D5873] text-white text-sm font-medium transition-colors"
                >
                  Clear filters
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenReport('lost')}
                    className="min-h-[44px] px-5 rounded-full bg-[#4C6B8A] hover:bg-[#3D5873] text-white text-sm font-medium transition-colors"
                  >
                    Report lost item
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenReport('found')}
                    className="min-h-[44px] px-5 rounded-full bg-[#E27A63] hover:bg-[#CE6650] text-white text-sm font-medium transition-colors"
                  >
                    Report found item
                  </button>
                </>
              )}
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {pagedItems.map((item) => (
                <FeedCard
                  key={item.id}
                  item={item}
                  isLiking={likingIds.has(item.id)}
                  onLike={onLike}
                  onComment={(target) => onOpenDetails(target, true)}
                  onShare={onShare}
                  onOpenDetails={(target) => onOpenDetails(target, false)}
                />
              ))}
            </div>

            {filteredItems.length > visibleCount && (
              <div className="pt-2 flex justify-center">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                  className="min-h-[48px] px-7 rounded-full bg-white hover:bg-[#EBF0F5] text-[#2C4359] text-sm font-semibold shadow-sm transition-colors tabular-nums"
                >
                  Load more posts ({filteredItems.length - visibleCount} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </main>

      {/* Mobile Bottom Navigation Bar (Home, +, Returned) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 glass-bar border-t border-slate-200/80 pb-safe"
      >
        <div className="grid grid-cols-3 items-center h-16 max-w-md mx-auto px-2">
          <button
            type="button"
            onClick={() => {
              setNavTab('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-2xl transition-colors ${
              navTab === 'home' ? 'text-[#2C4359]' : 'text-[#556275]'
            }`}
          >
            <Home className="h-5 w-5" strokeWidth={navTab === 'home' ? 2.4 : 1.9} />
            <span className="text-[11px] font-medium">Home</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenReport('lost')}
            aria-label="Report lost or found item"
            className="min-h-[48px] flex items-center justify-center"
          >
            <span className="h-12 w-12 rounded-2xl bg-[#E27A63] hover:bg-[#CE6650] text-white shadow-md flex items-center justify-center transition-transform active:scale-95">
              <Plus className="h-6 w-6" strokeWidth={2.5} />
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              setNavTab('returned');
              scrollToFeed();
            }}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 rounded-2xl transition-colors ${
              navTab === 'returned' ? 'text-[#1E5741]' : 'text-[#556275]'
            }`}
          >
            <CheckCircle2
              className="h-5 w-5"
              strokeWidth={navTab === 'returned' ? 2.4 : 1.9}
            />
            <span className="text-[11px] font-medium">Returned</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
