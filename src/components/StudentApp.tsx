import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Home,
  LogOut,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  WifiOff,
  X,
} from 'lucide-react';
import { apiLike } from '../api';
import {
  CATEGORIES,
  LOCATIONS,
  PAGE_SIZE,
  buildItemShareUrl,
  formatTimeAgo,
  getGreeting,
} from '../constants';
import type {
  CampusLocation,
  Category,
  FilterState,
  Item,
  ItemType,
  StudentTab,
} from '../types';
import { DetailsModal } from './DetailsModal';
import { FeedCard } from './FeedCard';
import { ItemPhoto } from './ItemPhoto';
import { ReportModal } from './ReportModal';
import { FeedSkeletonGrid } from './Skeletons';
import { Wordmark } from './Wordmark';

interface StudentAppProps {
  studentId: string;
  items: Item[];
  loading: boolean;
  refreshing: boolean;
  error: string;
  isOffline: boolean;
  pendingSharedItemId: string | null;
  onClearPendingSharedItem: () => void;
  onItemsChange: (updater: (prev: Item[]) => Item[]) => void;
  onRefresh: () => void;
  onLogout: () => void;
  onToast: (text: string, tone: 'success' | 'error' | 'info') => void;
}

const DEFAULT_FILTERS: FilterState = {
  search: '',
  type: 'all',
  category: 'all',
  date: '',
  location: 'all',
  status: 'all',
};

export const StudentApp: React.FC<StudentAppProps> = ({
  studentId,
  items,
  loading,
  refreshing,
  error,
  isOffline,
  pendingSharedItemId,
  onClearPendingSharedItem,
  onItemsChange,
  onRefresh,
  onLogout,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<StudentTab>('home');
  const [filters, setFilters] = useState<FilterState>(DEFAULT_FILTERS);
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);
  const [scrolled, setScrolled] = useState(false);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportType, setReportType] = useState<ItemType>('lost');

  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);
  const [scrollToComments, setScrollToComments] = useState(false);
  const [likingIds, setLikingIds] = useState<Record<string, boolean>>({});

  const feedAnchorRef = useRef<HTMLDivElement | null>(null);

  // Track scroll threshold to shrink I Lost / I Found cards smoothly
  // and reveal the sticky filter bar.
  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        setScrolled(window.scrollY > 210);
        ticking = false;
      });
    };
    handleScroll();
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Open shared #item-ID once items finish loading
  useEffect(() => {
    if (!pendingSharedItemId || loading) return;
    const found = items.find((i) => i.id === pendingSharedItemId);
    if (found) {
      setSelectedItemId(found.id);
      setScrollToComments(false);
      onClearPendingSharedItem();
    } else if (!error) {
      onToast('That shared item could not be found or is no longer visible.', 'info');
      onClearPendingSharedItem();
    }
  }, [pendingSharedItemId, loading, items, error, onClearPendingSharedItem, onToast]);

  const selectedItem = useMemo(
    () => (selectedItemId ? items.find((i) => i.id === selectedItemId) ?? null : null),
    [items, selectedItemId]
  );

  const latestItems = useMemo(() => items.slice(0, 8), [items]);

  const filteredItems = useMemo(() => {
    const q = filters.search.trim().toLowerCase();
    return items.filter((item) => {
      if (activeTab === 'returned' && item.status !== 'returned') return false;
      if (activeTab === 'home') {
        if (filters.status !== 'all' && item.status !== filters.status) return false;
      }
      if (filters.type !== 'all' && item.type !== filters.type) return false;
      if (filters.category !== 'all' && item.category !== filters.category) return false;
      if (filters.location !== 'all' && item.location !== filters.location) return false;
      if (filters.date && item.date !== filters.date) return false;
      if (q) {
        const hay = `${item.title} ${item.description} ${item.category} ${item.location} ${item.name} ${item.place} ${item.department}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, filters, activeTab]);

  const paginatedItems = useMemo(
    () => filteredItems.slice(0, visibleCount),
    [filteredItems, visibleCount]
  );

  const hasMore = filteredItems.length > paginatedItems.length;

  const hasActiveFilters =
    filters.type !== 'all' ||
    filters.category !== 'all' ||
    filters.location !== 'all' ||
    filters.status !== 'all' ||
    Boolean(filters.date) ||
    Boolean(filters.search.trim());

  const openReport = (type: ItemType) => {
    setReportType(type);
    setReportOpen(true);
  };

  const resetFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setVisibleCount(PAGE_SIZE);
  };

  const scrollToFeed = () => {
    feedAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleViewAllLatest = () => {
    setActiveTab('home');
    resetFilters();
    window.setTimeout(scrollToFeed, 60);
  };

  const handleLike = async (item: Item) => {
    if (likingIds[item.id]) return;

    const nextLiked = !item.liked;
    const nextLikes = Math.max(0, item.likes + (nextLiked ? 1 : -1));

    setLikingIds((prev) => ({ ...prev, [item.id]: true }));
    onItemsChange((prev) =>
      prev.map((x) => (x.id === item.id ? { ...x, liked: nextLiked, likes: nextLikes } : x))
    );

    try {
      await apiLike(studentId, item.id);
    } catch (err) {
      // Revert optimistic toggle on failure
      onItemsChange((prev) =>
        prev.map((x) => (x.id === item.id ? { ...x, liked: item.liked, likes: item.likes } : x))
      );
      onToast(err instanceof Error ? err.message : 'Could not update like.', 'error');
    } finally {
      setLikingIds((prev) => {
        const copy = { ...prev };
        delete copy[item.id];
        return copy;
      });
    }
  };

  const handleShare = async (item: Item) => {
    const url = buildItemShareUrl(item.id);
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `${item.type === 'found' ? 'Found' : 'Lost'}: ${item.title}`,
          text: `${item.title} (${item.location}) on Campus Lost & Found`,
          url,
        });
        return;
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      onToast('Share link copied to clipboard.', 'success');
    } catch {
      onToast('Could not copy link automatically. Please copy the URL from your browser.', 'info');
    }
  };

  const openItemDetails = (item: Item, focusComments = false) => {
    setSelectedItemId(item.id);
    setScrollToComments(focusComments);
    try {
      window.history.replaceState(null, '', `#item-${encodeURIComponent(item.id)}`);
    } catch {
      // ignore history errors in restricted sandboxes
    }
  };

  const closeItemDetails = () => {
    setSelectedItemId(null);
    setScrollToComments(false);
    if (window.location.hash.startsWith('#item-')) {
      try {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      } catch {
        // ignore
      }
    }
  };

  return (
    <div className="min-h-[100svh] bg-[var(--color-canvas)] pb-24 md:pb-12 overflow-x-clip">
      {/* Desktop Top Bar (3 zones) */}
      <header className="hidden md:block sticky top-0 z-40 glass-bar border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-6 h-[72px] flex items-center justify-between gap-8">
          <button
            type="button"
            onClick={() => {
              setActiveTab('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="text-left cursor-pointer whitespace-nowrap shrink-0"
            aria-label="Campus Lost & Found Home"
          >
            <Wordmark size="sm" />
          </button>

          <nav aria-label="Primary navigation" className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => {
                setActiveTab('home');
                setVisibleCount(PAGE_SIZE);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`min-h-[44px] text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === 'home'
                  ? 'text-[var(--color-steel-deep)] font-semibold underline decoration-2 underline-offset-[10px]'
                  : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab('returned');
                setVisibleCount(PAGE_SIZE);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className={`min-h-[44px] text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                activeTab === 'returned'
                  ? 'text-[var(--color-steel-deep)] font-semibold underline decoration-2 underline-offset-[10px]'
                  : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
              }`}
            >
              Returned
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="min-h-[44px] text-sm font-medium text-[var(--color-ink-muted)] hover:text-[var(--color-danger)] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              Log out
            </button>
          </nav>

          <button
            type="button"
            onClick={() => openReport('lost')}
            className="min-h-[44px] px-5 rounded-2xl bg-[var(--color-steel)] hover:bg-[var(--color-steel-hover)] text-white text-sm font-semibold inline-flex items-center gap-2 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
          >
            <Plus size={17} aria-hidden="true" />
            <span>Report Item</span>
          </button>
        </div>
      </header>

      {/* Offline Banner */}
      {isOffline && (
        <div
          role="status"
          className="bg-[var(--color-amber-soft)] text-[var(--color-amber)] border-b border-amber-200/70 px-4 py-2.5"
        >
          <div className="max-w-7xl mx-auto flex items-center justify-center gap-2 text-xs font-medium">
            <WifiOff size={15} className="shrink-0" aria-hidden="true" />
            <span>You are offline. Showing the last loaded items.</span>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="max-w-7xl mx-auto md:px-6 md:pt-6">
        {activeTab === 'home' ? (
          <>
            {/* Rounded Blue Header with Greeting & Search */}
            <section className="bg-[var(--color-steel)] text-white rounded-b-[28px] md:rounded-[28px] px-4 pt-5 pb-6 sm:px-7 sm:py-8 shadow-[var(--shadow-card)]">
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="md:hidden mb-3">
                    <Wordmark tone="light" size="sm" />
                  </div>
                  <p className="text-xs sm:text-sm font-medium text-white/85">
                    {getGreeting()}
                  </p>
                  <h1 className="mt-0.5 text-2xl sm:text-[32px] font-bold tracking-tight leading-tight">
                    Find what matters on campus
                  </h1>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    disabled={refreshing}
                    onClick={onRefresh}
                    aria-label="Refresh items"
                    className="min-h-[44px] min-w-[44px] rounded-2xl bg-white/15 hover:bg-white/25 text-white inline-flex items-center justify-center transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    <RefreshCw
                      size={18}
                      className={refreshing ? 'animate-spin' : ''}
                      aria-hidden="true"
                    />
                  </button>
                  <button
                    type="button"
                    onClick={onLogout}
                    aria-label="Log out"
                    className="md:hidden min-h-[44px] min-w-[44px] rounded-2xl bg-white/15 hover:bg-white/25 text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <LogOut size={18} aria-hidden="true" />
                  </button>
                </div>
              </div>

              {/* Search Bar */}
              <div className="mt-5 relative max-w-2xl">
                <Search
                  size={18}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--color-ink-subtle)] pointer-events-none"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  placeholder="Search items, locations, or categories..."
                  value={filters.search}
                  onChange={(e) => {
                    setFilters((prev) => ({ ...prev, search: e.target.value }));
                    setVisibleCount(PAGE_SIZE);
                  }}
                  aria-label="Search lost and found items"
                  className="w-full min-h-[48px] pl-11 pr-11 rounded-2xl bg-white text-[15px] text-[var(--color-ink)] placeholder:text-[var(--color-ink-subtle)] shadow-sm focus:outline-none focus:ring-2 focus:ring-white/60"
                />
                {filters.search && (
                  <button
                    type="button"
                    onClick={() => setFilters((prev) => ({ ...prev, search: '' }))}
                    aria-label="Clear search"
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-[var(--color-ink-subtle)] hover:text-[var(--color-ink)] cursor-pointer"
                  >
                    <X size={17} aria-hidden="true" />
                  </button>
                )}
              </div>
            </section>

            {/* Category Chips */}
            <section aria-label="Filter by category" className="mt-4 px-4 md:px-0">
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                <button
                  type="button"
                  onClick={() => {
                    setFilters((prev) => ({ ...prev, category: 'all' }));
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className={`min-h-[44px] px-4 rounded-2xl text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    filters.category === 'all'
                      ? 'bg-[var(--color-steel-deep)] text-white shadow-sm'
                      : 'bg-white text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] shadow-[var(--shadow-card)]'
                  }`}
                >
                  All
                </button>
                {CATEGORIES.map((cat) => {
                  const active = filters.category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => {
                        setFilters((prev) => ({
                          ...prev,
                          category: active ? 'all' : cat,
                        }));
                        setVisibleCount(PAGE_SIZE);
                      }}
                      className={`min-h-[44px] px-4 rounded-2xl text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[var(--color-steel-deep)] text-white shadow-sm'
                          : 'bg-white text-[var(--color-ink-muted)] hover:text-[var(--color-ink)] shadow-[var(--shadow-card)]'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Two Side-by-Side Action Cards: I Lost & I Found (smoothly shrink on scroll) */}
            <section
              aria-label="Quick report actions"
              className="mt-4 px-4 md:px-0"
            >
              <div
                className={`grid grid-cols-2 gap-3 sm:gap-5 origin-top transition-all duration-300 ease-out will-change-transform ${
                  scrolled
                    ? 'scale-[0.93] opacity-65 translate-y-1'
                    : 'scale-100 opacity-100 translate-y-0'
                }`}
              >
                <button
                  type="button"
                  onClick={() => openReport('lost')}
                  className="group text-left bg-white hover:bg-[var(--color-steel-soft)]/50 rounded-[24px] p-4 sm:p-6 shadow-[var(--shadow-card)] transition-all duration-200 flex flex-col justify-between min-h-[124px] sm:min-h-[144px] cursor-pointer"
                >
                  <div className="h-11 w-11 rounded-2xl bg-[var(--color-steel)] text-white flex items-center justify-center shrink-0">
                    <Search size={21} aria-hidden="true" />
                  </div>
                  <div className="mt-3 flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <span className="block text-base sm:text-xl font-bold text-[var(--color-steel-deep)] leading-tight">
                        I Lost
                      </span>
                      <span className="block text-xs sm:text-sm text-[var(--color-ink-muted)] mt-0.5 line-clamp-1">
                        Report missing item
                      </span>
                    </div>
                    <ArrowRight
                      size={18}
                      className="hidden sm:block text-[var(--color-steel)] group-hover:translate-x-1 transition-transform shrink-0"
                      aria-hidden="true"
                    />
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => openReport('found')}
                  className="group text-left bg-white hover:bg-[var(--color-coral-soft)]/60 rounded-[24px] p-4 sm:p-6 shadow-[var(--shadow-card)] transition-all duration-200 flex flex-col justify-between min-h-[124px] sm:min-h-[144px] cursor-pointer"
                >
                  <div className="h-11 w-11 rounded-2xl bg-[var(--color-coral-strong)] text-white flex items-center justify-center shrink-0">
                    <Sparkles size={21} aria-hidden="true" />
                  </div>
                  <div className="mt-3 flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <span className="block text-base sm:text-xl font-bold text-[var(--color-coral-strong)] leading-tight">
                        I Found
                      </span>
                      <span className="block text-xs sm:text-sm text-[var(--color-ink-muted)] mt-0.5 line-clamp-1">
                        Help return an item
                      </span>
                    </div>
                    <ArrowRight
                      size={18}
                      className="hidden sm:block text-[var(--color-coral-strong)] group-hover:translate-x-1 transition-transform shrink-0"
                      aria-hidden="true"
                    />
                  </div>
                </button>
              </div>
            </section>

            {/* Latest Thumbnail Strip */}
            {latestItems.length > 0 && (
              <section className="mt-6 px-4 md:px-0">
                <div className="flex items-center justify-between gap-3 mb-3">
                  <h2 className="text-lg font-semibold text-[var(--color-ink)]">Latest</h2>
                  <button
                    type="button"
                    onClick={handleViewAllLatest}
                    className="min-h-[44px] px-2 inline-flex items-center gap-1 text-sm font-semibold text-[var(--color-steel)] hover:text-[var(--color-steel-deep)] transition-colors cursor-pointer"
                  >
                    <span>View all</span>
                    <ArrowRight size={15} aria-hidden="true" />
                  </button>
                </div>

                <div className="flex gap-3 overflow-x-auto no-scrollbar pb-2">
                  {latestItems.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => openItemDetails(item)}
                      className="w-[144px] sm:w-[164px] shrink-0 text-left bg-white rounded-[20px] p-2 shadow-[var(--shadow-card)] hover:shadow-[var(--shadow-card-hover)] transition-shadow cursor-pointer"
                    >
                      <ItemPhoto
                        src={item.photo}
                        alt={item.title}
                        category={item.category}
                        type={item.type}
                        className="w-full aspect-square rounded-[14px]"
                        iconSize={26}
                        showLabel={false}
                      />
                      <p className="mt-2 px-1 text-xs font-semibold text-[var(--color-ink)] line-clamp-1">
                        {item.title}
                      </p>
                      <p className="px-1 pb-0.5 text-[11px] text-[var(--color-ink-subtle)] truncate tabular-nums">
                        {item.type === 'found' ? 'Found' : 'Lost'} · {formatTimeAgo(item.createdAt)}
                      </p>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Sticky Filter Bar (appears smoothly on scroll) */}
            <div ref={feedAnchorRef} className="scroll-mt-24 mt-4" />
            <div
              className={`sticky top-0 md:top-[72px] z-30 transition-all duration-200 ${
                scrolled
                  ? 'glass-bar border-y border-slate-200/70 shadow-sm py-2 px-4 md:px-3 md:rounded-2xl md:mx-0'
                  : 'py-2 px-4 md:px-0'
              }`}
            >
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                {/* Type Toggle */}
                <div className="inline-flex items-center p-1 rounded-2xl bg-slate-200/70 shrink-0">
                  {(['all', 'lost', 'found'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => {
                        setFilters((prev) => ({ ...prev, type: t }));
                        setVisibleCount(PAGE_SIZE);
                      }}
                      className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold capitalize transition-colors whitespace-nowrap cursor-pointer ${
                        filters.type === t
                          ? t === 'found'
                            ? 'bg-[var(--color-coral-strong)] text-white shadow-sm'
                            : t === 'lost'
                              ? 'bg-[var(--color-steel)] text-white shadow-sm'
                              : 'bg-white text-[var(--color-ink)] shadow-sm'
                          : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>

                {/* Category Select */}
                <select
                  aria-label="Filter by category"
                  value={filters.category}
                  onChange={(e) => {
                    setFilters((prev) => ({
                      ...prev,
                      category: e.target.value as 'all' | Category,
                    }));
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className="min-h-[44px] px-3 rounded-2xl bg-white border border-slate-200 text-xs font-medium text-[var(--color-ink)] shrink-0 focus:border-[var(--color-steel)] focus:outline-none"
                >
                  <option value="all">All categories</option>
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>

                {/* Location Select */}
                <select
                  aria-label="Filter by location"
                  value={filters.location}
                  onChange={(e) => {
                    setFilters((prev) => ({
                      ...prev,
                      location: e.target.value as 'all' | CampusLocation,
                    }));
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className="min-h-[44px] px-3 rounded-2xl bg-white border border-slate-200 text-xs font-medium text-[var(--color-ink)] shrink-0 focus:border-[var(--color-steel)] focus:outline-none"
                >
                  <option value="all">All locations</option>
                  {LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>

                {/* Status Select */}
                <select
                  aria-label="Filter by status"
                  value={filters.status}
                  onChange={(e) => {
                    setFilters((prev) => ({
                      ...prev,
                      status: e.target.value as 'all' | 'open' | 'returned',
                    }));
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className="min-h-[44px] px-3 rounded-2xl bg-white border border-slate-200 text-xs font-medium text-[var(--color-ink)] shrink-0 focus:border-[var(--color-steel)] focus:outline-none"
                >
                  <option value="all">All statuses</option>
                  <option value="open">Open</option>
                  <option value="returned">Returned</option>
                </select>

                {/* Date Input */}
                <input
                  type="date"
                  aria-label="Filter by date"
                  value={filters.date}
                  onChange={(e) => {
                    setFilters((prev) => ({ ...prev, date: e.target.value }));
                    setVisibleCount(PAGE_SIZE);
                  }}
                  className="min-h-[44px] px-3 rounded-2xl bg-white border border-slate-200 text-xs font-medium text-[var(--color-ink)] shrink-0 focus:border-[var(--color-steel)] focus:outline-none"
                />

                {hasActiveFilters && (
                  <button
                    type="button"
                    onClick={resetFilters}
                    className="min-h-[44px] px-3.5 rounded-2xl text-xs font-semibold text-[var(--color-steel)] hover:bg-[var(--color-steel-soft)] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            </div>
          </>
        ) : (
          /* Returned Items Header */
          <section className="bg-[var(--color-success)] text-white rounded-b-[28px] md:rounded-[28px] px-4 pt-5 pb-6 sm:px-7 sm:py-8 shadow-[var(--shadow-card)] mb-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="md:hidden mb-3">
                  <Wordmark tone="light" size="sm" />
                </div>
                <h1 className="text-2xl sm:text-[32px] font-bold tracking-tight flex items-center gap-2.5">
                  <CheckCircle2 size={28} aria-hidden="true" />
                  <span>Returned Items</span>
                </h1>
                <p className="mt-1 text-sm text-white/90">
                  Belongings successfully reunited with their owners on campus.
                </p>
              </div>
              <button
                type="button"
                disabled={refreshing}
                onClick={onRefresh}
                aria-label="Refresh returned items"
                className="min-h-[44px] min-w-[44px] rounded-2xl bg-white/15 hover:bg-white/25 text-white inline-flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              >
                <RefreshCw
                  size={18}
                  className={refreshing ? 'animate-spin' : ''}
                  aria-hidden="true"
                />
              </button>
            </div>
          </section>
        )}

        {/* Feed Section */}
        <section className="mt-4 px-4 md:px-0">
          {!loading && !error && (
            <div className="mb-3 flex items-center justify-between gap-2 text-xs text-[var(--color-ink-subtle)]">
              <span className="tabular-nums">
                Showing {paginatedItems.length} of {filteredItems.length}{' '}
                {filteredItems.length === 1 ? 'item' : 'items'}
              </span>
              {refreshing && (
                <span className="inline-flex items-center gap-1.5">
                  <RefreshCw size={12} className="animate-spin" aria-hidden="true" />
                  <span>Updating...</span>
                </span>
              )}
            </div>
          )}

          {loading ? (
            <FeedSkeletonGrid count={6} />
          ) : error && items.length === 0 ? (
            <div className="bg-white rounded-[24px] p-8 text-center shadow-[var(--shadow-card)]">
              <div className="mx-auto h-12 w-12 rounded-2xl bg-[var(--color-danger-soft)] text-[var(--color-danger)] flex items-center justify-center">
                <AlertCircle size={24} aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-lg font-semibold text-[var(--color-ink)]">
                Could not load items
              </h2>
              <p className="mt-1 text-sm text-[var(--color-ink-muted)] max-w-md mx-auto">
                {error}
              </p>
              <button
                type="button"
                onClick={onRefresh}
                className="mt-5 min-h-[44px] px-5 rounded-2xl bg-[var(--color-steel)] hover:bg-[var(--color-steel-hover)] text-white text-sm font-semibold transition-colors cursor-pointer"
              >
                Try again
              </button>
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="bg-white rounded-[24px] p-8 sm:p-10 text-center shadow-[var(--shadow-card)]">
              <div className="mx-auto h-12 w-12 rounded-2xl bg-[var(--color-steel-soft)] text-[var(--color-steel)] flex items-center justify-center">
                <Search size={24} aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-lg font-semibold text-[var(--color-ink)]">
                {activeTab === 'returned'
                  ? 'No returned items yet'
                  : hasActiveFilters
                    ? 'No matching items'
                    : 'No posts yet'}
              </h2>
              <p className="mt-1 text-sm text-[var(--color-ink-muted)] max-w-md mx-auto">
                {activeTab === 'returned'
                  ? 'Once items are marked as returned using their PIN, they will appear here.'
                  : hasActiveFilters
                    ? 'Try clearing one or more filters or broadening your search.'
                    : 'Be the first to report a lost or found item on campus.'}
              </p>
              {hasActiveFilters && activeTab === 'home' ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-5 min-h-[44px] px-5 rounded-2xl bg-[var(--color-steel)] hover:bg-[var(--color-steel-hover)] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  Clear filters
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => openReport('lost')}
                  className="mt-5 min-h-[44px] px-5 rounded-2xl bg-[var(--color-steel)] hover:bg-[var(--color-steel-hover)] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  Report an item
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {paginatedItems.map((item) => (
                  <FeedCard
                    key={item.id}
                    item={item}
                    liking={Boolean(likingIds[item.id])}
                    onLike={handleLike}
                    onComment={(target) => openItemDetails(target, true)}
                    onShare={handleShare}
                    onDetails={(target) => openItemDetails(target, false)}
                  />
                ))}
              </div>

              {hasMore && (
                <div className="mt-8 flex justify-center">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + PAGE_SIZE)}
                    className="min-h-[48px] px-7 rounded-2xl bg-white hover:bg-[var(--color-steel-soft)] text-[var(--color-steel-deep)] text-sm font-semibold shadow-[var(--shadow-card)] transition-colors cursor-pointer"
                  >
                    Show more ({filteredItems.length - paginatedItems.length} left)
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </main>

      {/* Mobile Bottom Navigation Bar (Home, +, Returned) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 glass-bar border-t border-slate-200/80 safe-pb"
      >
        <div className="grid grid-cols-3 items-center h-16 px-4">
          <button
            type="button"
            onClick={() => {
              setActiveTab('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
              activeTab === 'home'
                ? 'text-[var(--color-steel-deep)]'
                : 'text-[var(--color-ink-subtle)]'
            }`}
          >
            <Home size={21} strokeWidth={activeTab === 'home' ? 2.4 : 1.9} aria-hidden="true" />
            <span className="text-[11px] font-medium">Home</span>
          </button>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={() => openReport('lost')}
              aria-label="Report a lost or found item"
              className="h-12 w-12 rounded-2xl bg-[var(--color-steel)] hover:bg-[var(--color-steel-hover)] text-white shadow-[var(--shadow-float)] inline-flex items-center justify-center active:scale-95 transition-transform cursor-pointer"
            >
              <Plus size={24} strokeWidth={2.4} aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setActiveTab('returned');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className={`min-h-[44px] flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
              activeTab === 'returned'
                ? 'text-[var(--color-success)]'
                : 'text-[var(--color-ink-subtle)]'
            }`}
          >
            <CheckCircle2
              size={21}
              strokeWidth={activeTab === 'returned' ? 2.4 : 1.9}
              aria-hidden="true"
            />
            <span className="text-[11px] font-medium">Returned</span>
          </button>
        </div>
      </nav>

      {/* Report Modal */}
      <ReportModal
        open={reportOpen}
        initialType={reportType}
        studentId={studentId}
        onClose={() => setReportOpen(false)}
        onCreated={() => {
          setReportOpen(false);
          setActiveTab('home');
          resetFilters();
          onToast('Your report has been posted.', 'success');
          onRefresh();
        }}
      />

      {/* Details Modal */}
      <DetailsModal
        item={selectedItem}
        allItems={items}
        studentId={studentId}
        scrollToComments={scrollToComments}
        liking={selectedItem ? Boolean(likingIds[selectedItem.id]) : false}
        onClose={closeItemDetails}
        onSelectItem={(nextItem) => openItemDetails(nextItem, false)}
        onLike={handleLike}
        onShare={handleShare}
        onRefresh={onRefresh}
        onToast={onToast}
      />
    </div>
  );
};
