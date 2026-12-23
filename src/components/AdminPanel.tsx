import React, { useState, useMemo, useEffect } from 'react';
import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Flag,
  LogOut,
  MessageCircle,
  RefreshCw,
  Search,
  Trash2,
  WifiOff,
  X,
  ZoomIn,
} from 'lucide-react';
import { apiAdminDelete, apiAdminDeleteComment, apiAdminStatus } from '../api';
import {
  csvCell,
  formatDateTime,
  formatReadableDate,
  safeExternalPhotoUrl,
} from '../constants';
import type {
  AdminSort,
  AdminStatFilter,
  Item,
  ItemStatus,
  ItemType,
} from '../types';
import { ConfirmDialog } from './ConfirmDialog';
import { ItemPhoto } from './ItemPhoto';
import { AdminSkeletonList } from './Skeletons';
import { Wordmark } from './Wordmark';

interface AdminPanelProps {
  adminKey: string;
  items: Item[];
  loading: boolean;
  refreshing: boolean;
  error: string;
  isOffline: boolean;
  onRefresh: () => void;
  onLogout: () => void;
  onToast: (text: string, tone: 'success' | 'error' | 'info') => void;
}

type PendingDelete =
  | { kind: 'item'; id: string; title: string }
  | { kind: 'comment'; id: string; author: string };

export const AdminPanel: React.FC<AdminPanelProps> = ({
  adminKey,
  items,
  loading,
  refreshing,
  error,
  isOffline,
  onRefresh,
  onLogout,
  onToast,
}) => {
  const [statFilter, setStatFilter] = useState<AdminStatFilter>('all');
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | ItemType>('all');
  const [sortBy, setSortBy] = useState<AdminSort>('reported');
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});
  const [statusBusyIds, setStatusBusyIds] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingDelete | null>(null);
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [zoomPhoto, setZoomPhoto] = useState<{ url: string; title: string } | null>(null);

  useEffect(() => {
    if (!zoomPhoto) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setZoomPhoto(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [zoomPhoto]);

  const stats = useMemo(() => {
    let reported = 0;
    let open = 0;
    let returned = 0;
    let hidden = 0;
    let comments = 0;
    for (const item of items) {
      if ((item.flags ?? 0) > 0) reported += 1;
      if (item.status === 'open') open += 1;
      else if (item.status === 'returned') returned += 1;
      else if (item.status === 'hidden') hidden += 1;
      comments += item.comments.length;
    }
    return { total: items.length, reported, open, returned, hidden, comments };
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = items.filter((item) => {
      if (statFilter === 'reported' && (item.flags ?? 0) <= 0) return false;
      if (statFilter === 'open' && item.status !== 'open') return false;
      if (statFilter === 'returned' && item.status !== 'returned') return false;
      if (statFilter === 'hidden' && item.status !== 'hidden') return false;
      if (statFilter === 'comments' && item.comments.length === 0) return false;
      if (typeFilter !== 'all' && item.type !== typeFilter) return false;
      if (q) {
        const commentHay = item.comments
          .map((c) => `${c.name} ${c.text} ${c.studentId ?? ''}`)
          .join(' ');
        const hay = `${item.title} ${item.description} ${item.category} ${item.location} ${item.name} ${item.email} ${item.phone} ${item.studentId ?? ''} ${item.place} ${item.department} ${commentHay}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'reported') {
        const flagDiff = (b.flags ?? 0) - (a.flags ?? 0);
        if (flagDiff !== 0) return flagDiff;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      if (sortBy === 'oldest') {
        return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
      }
      if (sortBy === 'liked') {
        const likeDiff = b.likes - a.likes;
        if (likeDiff !== 0) return likeDiff;
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
    });
  }, [items, statFilter, typeFilter, search, sortBy]);

  const handleCopy = async (value: string, tokenKey: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(tokenKey);
      onToast(`Copied ${value}`, 'success');
      window.setTimeout(() => {
        setCopiedId((prev) => (prev === tokenKey ? null : prev));
      }, 1800);
    } catch {
      onToast('Could not copy automatically.', 'error');
    }
  };

  const handleStatusChange = async (item: Item, nextStatus: ItemStatus) => {
    if (item.status === nextStatus || statusBusyIds[item.id]) return;
    setStatusBusyIds((prev) => ({ ...prev, [item.id]: true }));
    try {
      await apiAdminStatus(adminKey, item.id, nextStatus);
      onToast(`Status updated to ${nextStatus}.`, 'success');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not update status.', 'error');
    } finally {
      setStatusBusyIds((prev) => {
        const copy = { ...prev };
        delete copy[item.id];
        return copy;
      });
    }
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    setDeleteBusy(true);
    try {
      if (pendingDelete.kind === 'item') {
        await apiAdminDelete(adminKey, pendingDelete.id);
        onToast('Post deleted.', 'success');
      } else {
        await apiAdminDeleteComment(adminKey, pendingDelete.id);
        onToast('Comment deleted.', 'success');
      }
      setPendingDelete(null);
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Delete failed.', 'error');
    } finally {
      setDeleteBusy(false);
    }
  };

  const handleExportCsv = () => {
    if (filteredItems.length === 0) {
      onToast('No items to export.', 'info');
      return;
    }

    const headers = [
      'ID',
      'Type',
      'Status',
      'Flags',
      'Student ID',
      'Title',
      'Category',
      'Location',
      'Date',
      'Holding',
      'Place',
      'Department',
      'Name',
      'Email',
      'Phone',
      'Likes',
      'Comments',
      'Created At',
      'Description',
    ];

    const rows = filteredItems.map((item) =>
      [
        item.id,
        item.type,
        item.status,
        item.flags ?? 0,
        item.studentId ?? '',
        item.title,
        item.category,
        item.location,
        item.date,
        item.holding,
        item.place,
        item.department,
        item.name,
        item.email,
        item.phone,
        item.likes,
        item.comments.length,
        item.createdAt,
        item.description,
      ]
        .map(csvCell)
        .join(',')
    );

    const csvContent = [headers.map(csvCell).join(','), ...rows].join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    const stamp = new Date().toISOString().slice(0, 10);
    link.download = `campus-lost-and-found-${stamp}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onToast(`Exported ${filteredItems.length} rows to CSV.`, 'success');
  };

  const statCards: {
    key: AdminStatFilter;
    label: string;
    value: number;
    accentClass: string;
  }[] = [
    { key: 'all', label: 'Total', value: stats.total, accentClass: 'text-[var(--color-steel-deep)]' },
    { key: 'reported', label: 'Reported', value: stats.reported, accentClass: 'text-[var(--color-danger)]' },
    { key: 'open', label: 'Open', value: stats.open, accentClass: 'text-[var(--color-steel)]' },
    { key: 'returned', label: 'Returned', value: stats.returned, accentClass: 'text-[var(--color-success)]' },
    { key: 'hidden', label: 'Hidden', value: stats.hidden, accentClass: 'text-[var(--color-ink-muted)]' },
    { key: 'comments', label: 'Comments', value: stats.comments, accentClass: 'text-[var(--color-coral-strong)]' },
  ];

  return (
    <div className="min-h-[100svh] bg-[var(--color-canvas)] pb-12 overflow-x-clip">
      {/* Sticky Admin Header */}
      <header className="sticky top-0 z-40 glass-bar border-b border-slate-200/70">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[68px] flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <Wordmark size="sm" />
            <span className="hidden sm:inline text-sm font-medium text-[var(--color-ink-muted)] truncate">
              Admin Panel
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={refreshing}
              onClick={onRefresh}
              aria-label="Refresh admin data"
              className="min-h-[44px] min-w-[44px] sm:px-3.5 rounded-2xl bg-white hover:bg-slate-100 border border-slate-200 text-sm font-medium text-[var(--color-ink)] inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw
                size={16}
                className={refreshing ? 'animate-spin' : ''}
                aria-hidden="true"
              />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleExportCsv}
              className="min-h-[44px] px-3 sm:px-4 rounded-2xl bg-[var(--color-steel)] hover:bg-[var(--color-steel-hover)] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Download size={16} aria-hidden="true" />
              <span className="hidden sm:inline">Export CSV</span>
            </button>

            <button
              type="button"
              onClick={onLogout}
              className="min-h-[44px] min-w-[44px] sm:px-3.5 rounded-2xl bg-[var(--color-danger-soft)] hover:bg-[#F9D8D5] text-[var(--color-danger)] text-sm font-medium inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
              aria-label="Log out of admin panel"
            >
              <LogOut size={16} aria-hidden="true" />
              <span className="hidden sm:inline">Log out</span>
            </button>
          </div>
        </div>
      </header>

      {isOffline && (
        <div role="status" className="bg-[var(--color-amber-soft)] text-[var(--color-amber)] px-4 py-2.5 border-b border-amber-200/70">
          <div className="max-w-7xl mx-auto flex items-center justify-center gap-2 text-xs font-medium">
            <WifiOff size={15} aria-hidden="true" />
            <span>You are offline. Changes require an internet connection.</span>
          </div>
        </div>
      )}

      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-6 space-y-6">
        {/* Clickable Stat Cards */}
        <section aria-label="Moderation statistics">
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {statCards.map((card) => {
              const active = statFilter === card.key;
              return (
                <button
                  key={card.key}
                  type="button"
                  onClick={() => setStatFilter(card.key)}
                  aria-pressed={active}
                  className={`text-left rounded-[22px] p-4 transition-all cursor-pointer ${
                    active
                      ? 'bg-[var(--color-steel-deep)] text-white shadow-[var(--shadow-card-hover)]'
                      : 'bg-white text-[var(--color-ink)] shadow-[var(--shadow-card)] hover:bg-[var(--color-steel-soft)]/50'
                  }`}
                >
                  <span
                    className={`block text-xs font-medium ${
                      active ? 'text-white/80' : 'text-[var(--color-ink-subtle)]'
                    }`}
                  >
                    {card.label}
                  </span>
                  <span
                    className={`mt-1 block text-2xl font-bold tabular-nums ${
                      active ? 'text-white' : card.accentClass
                    }`}
                  >
                    {card.value}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Search, Type, Sort */}
        <section className="bg-white rounded-[24px] p-4 shadow-[var(--shadow-card)] flex flex-col md:flex-row gap-3">
          <div className="relative flex-1 min-w-0">
            <Search
              size={17}
              className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--color-ink-subtle)] pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              placeholder="Search title, student ID, poster, email, or comment..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              aria-label="Search admin items"
              className="w-full min-h-[44px] pl-10 pr-9 rounded-2xl bg-[var(--color-canvas)] border border-slate-200 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-subtle)] focus:bg-white focus:border-[var(--color-steel)] focus:outline-none"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                aria-label="Clear search"
                className="absolute right-0.5 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-[var(--color-ink-subtle)] hover:text-[var(--color-ink)] cursor-pointer"
              >
                <X size={16} aria-hidden="true" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap sm:flex-nowrap gap-2.5">
            <select
              aria-label="Filter by type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'all' | ItemType)}
              className="flex-1 sm:flex-none min-h-[44px] px-3.5 rounded-2xl bg-[var(--color-canvas)] border border-slate-200 text-sm font-medium text-[var(--color-ink)] focus:border-[var(--color-steel)] focus:outline-none"
            >
              <option value="all">All types</option>
              <option value="lost">Lost</option>
              <option value="found">Found</option>
            </select>

            <select
              aria-label="Sort items"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as AdminSort)}
              className="flex-1 sm:flex-none min-h-[44px] px-3.5 rounded-2xl bg-[var(--color-canvas)] border border-slate-200 text-sm font-medium text-[var(--color-ink)] focus:border-[var(--color-steel)] focus:outline-none"
            >
              <option value="reported">Reported first</option>
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="liked">Most liked</option>
            </select>
          </div>
        </section>

        {/* Results Count */}
        {!loading && (
          <div className="flex items-center justify-between gap-2 text-xs text-[var(--color-ink-subtle)] px-1">
            <span className="tabular-nums">
              Showing {filteredItems.length} of {items.length}{' '}
              {items.length === 1 ? 'record' : 'records'}
              {statFilter !== 'all' ? ` · Filter: ${statFilter}` : ''}
            </span>
            {refreshing && (
              <span className="inline-flex items-center gap-1.5">
                <RefreshCw size={12} className="animate-spin" aria-hidden="true" />
                <span>Refreshing...</span>
              </span>
            )}
          </div>
        )}

        {/* List */}
        {loading ? (
          <AdminSkeletonList />
        ) : error && items.length === 0 ? (
          <div className="bg-white rounded-[24px] p-8 text-center shadow-[var(--shadow-card)]">
            <AlertCircle size={28} className="mx-auto text-[var(--color-danger)]" aria-hidden="true" />
            <h2 className="mt-3 text-lg font-semibold text-[var(--color-ink)]">
              Could not load admin data
            </h2>
            <p className="mt-1 text-sm text-[var(--color-ink-muted)]">{error}</p>
            <button
              type="button"
              onClick={onRefresh}
              className="mt-5 min-h-[44px] px-5 rounded-2xl bg-[var(--color-steel)] text-white text-sm font-semibold cursor-pointer"
            >
              Try again
            </button>
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="bg-white rounded-[24px] p-8 text-center shadow-[var(--shadow-card)]">
            <h2 className="text-lg font-semibold text-[var(--color-ink)]">No matching records</h2>
            <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
              Adjust your search or select another stat card above.
            </p>
            <button
              type="button"
              onClick={() => {
                setStatFilter('all');
                setTypeFilter('all');
                setSearch('');
              }}
              className="mt-4 min-h-[44px] px-5 rounded-2xl bg-[var(--color-steel-soft)] text-[var(--color-steel-deep)] text-sm font-semibold cursor-pointer"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-4">
            {filteredItems.map((item) => {
              const photoUrl = safeExternalPhotoUrl(item.photo);
              const flags = item.flags ?? 0;
              const isExpanded = Boolean(expandedComments[item.id]);
              const studentCopyKey = `post-${item.id}`;
              const statusBusy = Boolean(statusBusyIds[item.id]);

              return (
                <article
                  key={item.id}
                  className="bg-white rounded-[24px] p-4 sm:p-5 shadow-[var(--shadow-card)] space-y-4"
                >
                  <div className="flex flex-col sm:flex-row gap-4">
                    {/* Photo Thumbnail (zoomable) */}
                    <div className="w-full sm:w-32 h-44 sm:h-32 rounded-[16px] overflow-hidden shrink-0">
                      {photoUrl ? (
                        <button
                          type="button"
                          onClick={() => setZoomPhoto({ url: photoUrl, title: item.title })}
                          aria-label={`Zoom photo for ${item.title}`}
                          className="group relative w-full h-full block cursor-zoom-in"
                        >
                          <ItemPhoto
                            src={item.photo}
                            alt={item.title}
                            category={item.category}
                            type={item.type}
                            className="w-full h-full"
                            iconSize={28}
                            showLabel={false}
                          />
                          <span className="absolute bottom-2 right-2 h-8 w-8 rounded-full bg-[#14202D]/70 text-white inline-flex items-center justify-center">
                            <ZoomIn size={14} aria-hidden="true" />
                          </span>
                        </button>
                      ) : (
                        <ItemPhoto
                          src=""
                          alt={item.title}
                          category={item.category}
                          type={item.type}
                          className="w-full h-full"
                          iconSize={28}
                        />
                      )}
                    </div>

                    {/* Details */}
                    <div className="flex-1 min-w-0 space-y-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span
                          className={`font-semibold ${
                            item.type === 'found'
                              ? 'text-[var(--color-coral-strong)]'
                              : 'text-[var(--color-steel)]'
                          }`}
                        >
                          {item.type === 'found' ? 'Found' : 'Lost'}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span
                          className={`font-semibold capitalize ${
                            item.status === 'returned'
                              ? 'text-[var(--color-success)]'
                              : item.status === 'hidden'
                                ? 'text-[var(--color-ink-subtle)]'
                                : 'text-[var(--color-ink)]'
                          }`}
                        >
                          {item.status}
                        </span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="text-[var(--color-ink-muted)]">{item.category}</span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="text-[var(--color-ink-muted)]">{item.location}</span>
                        <span aria-hidden="true" className="text-slate-300">·</span>
                        <span className="text-[var(--color-ink-subtle)] tabular-nums">
                          {formatReadableDate(item.date)}
                        </span>
                        {flags > 0 && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--color-danger-soft)] text-[var(--color-danger)] px-2 py-0.5 font-semibold tabular-nums">
                            <Flag size={11} aria-hidden="true" />
                            <span>
                              {flags} {flags === 1 ? 'report' : 'reports'}
                            </span>
                          </span>
                        )}
                      </div>

                      <h3 className="text-lg font-semibold text-[var(--color-ink)] leading-snug break-words">
                        {item.title}
                      </h3>

                      <p className="text-sm text-[var(--color-ink-muted)] leading-relaxed whitespace-pre-wrap break-words">
                        {item.description}
                      </p>

                      {item.type === 'found' && (
                        <p className="text-xs text-[var(--color-coral-strong)] font-medium">
                          {item.holding === 'submitted'
                            ? `Submitted: ${item.place}${item.department ? ` · ${item.department}` : ''}`
                            : 'With finder'}
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--color-ink-muted)] pt-1">
                        <span>{item.name}</span>
                        {item.email && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="break-all">{item.email}</span>
                          </>
                        )}
                        {item.phone && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">·</span>
                            <span className="tabular-nums">{item.phone}</span>
                          </>
                        )}
                      </div>

                      {/* Student ID with copy button */}
                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <span className="text-xs font-medium text-[var(--color-ink-subtle)]">
                          Student ID:
                        </span>
                        <code className="font-mono text-xs font-semibold text-[var(--color-steel-deep)] bg-[var(--color-steel-soft)] px-2 py-1 rounded-lg tabular-nums">
                          {item.studentId || 'Unknown'}
                        </code>
                        {item.studentId && (
                          <button
                            type="button"
                            onClick={() => handleCopy(item.studentId!, studentCopyKey)}
                            aria-label={`Copy student ID ${item.studentId}`}
                            className="min-h-[36px] px-2.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-xs font-medium text-[var(--color-ink)] inline-flex items-center gap-1 transition-colors cursor-pointer"
                          >
                            {copiedId === studentCopyKey ? (
                              <Check size={13} className="text-[var(--color-success)]" aria-hidden="true" />
                            ) : (
                              <Copy size={13} aria-hidden="true" />
                            )}
                            <span>{copiedId === studentCopyKey ? 'Copied' : 'Copy'}</span>
                          </button>
                        )}
                        <span className="text-[11px] text-[var(--color-ink-subtle)] tabular-nums ml-auto">
                          {formatDateTime(item.createdAt)}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Controls Bar */}
                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <label htmlFor={`status-${item.id}`} className="text-xs font-medium text-[var(--color-ink-subtle)]">
                        Status
                      </label>
                      <select
                        id={`status-${item.id}`}
                        value={item.status}
                        disabled={statusBusy}
                        onChange={(e) => handleStatusChange(item, e.target.value as ItemStatus)}
                        className="min-h-[44px] px-3 rounded-xl bg-[var(--color-canvas)] border border-slate-200 text-sm font-medium text-[var(--color-ink)] focus:border-[var(--color-steel)] focus:outline-none disabled:opacity-60"
                      >
                        <option value="open">Open</option>
                        <option value="returned">Returned</option>
                        <option value="hidden">Hidden</option>
                      </select>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedComments((prev) => ({ ...prev, [item.id]: !prev[item.id] }))
                        }
                        className="min-h-[44px] px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-sm font-medium text-[var(--color-ink)] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <MessageCircle size={15} aria-hidden="true" />
                        <span className="tabular-nums">{item.comments.length} Comments</span>
                        {isExpanded ? (
                          <ChevronUp size={15} aria-hidden="true" />
                        ) : (
                          <ChevronDown size={15} aria-hidden="true" />
                        )}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        setPendingDelete({ kind: 'item', id: item.id, title: item.title })
                      }
                      className="min-h-[44px] px-4 rounded-xl bg-[var(--color-danger-soft)] hover:bg-[#F9D8D5] text-[var(--color-danger)] text-sm font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Trash2 size={15} aria-hidden="true" />
                      <span>Delete post</span>
                    </button>
                  </div>

                  {/* Comments List */}
                  {isExpanded && (
                    <div className="rounded-2xl bg-[var(--color-canvas)] p-3.5 space-y-2.5">
                      {item.comments.length === 0 ? (
                        <p className="text-xs text-[var(--color-ink-subtle)] px-1">
                          No comments on this post.
                        </p>
                      ) : (
                        item.comments.map((comment) => {
                          const cCopyKey = `comment-${comment.id}`;
                          return (
                            <div
                              key={comment.id}
                              className="rounded-xl bg-white p-3 flex flex-col sm:flex-row sm:items-start justify-between gap-3"
                            >
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="flex flex-wrap items-center gap-2 text-xs">
                                  <span className="font-semibold text-[var(--color-ink)]">
                                    {comment.name || 'Student'}
                                  </span>
                                  <code className="font-mono text-[11px] font-semibold text-[var(--color-steel-deep)] bg-[var(--color-steel-soft)] px-1.5 py-0.5 rounded tabular-nums">
                                    {comment.studentId || 'Unknown'}
                                  </code>
                                  {comment.studentId && (
                                    <button
                                      type="button"
                                      onClick={() => handleCopy(comment.studentId!, cCopyKey)}
                                      aria-label={`Copy commenter student ID ${comment.studentId}`}
                                      className="min-h-[32px] px-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-[11px] font-medium text-[var(--color-ink)] inline-flex items-center gap-1 cursor-pointer"
                                    >
                                      {copiedId === cCopyKey ? (
                                        <Check size={12} className="text-[var(--color-success)]" aria-hidden="true" />
                                      ) : (
                                        <Copy size={12} aria-hidden="true" />
                                      )}
                                      <span>{copiedId === cCopyKey ? 'Copied' : 'Copy'}</span>
                                    </button>
                                  )}
                                  <span className="text-[11px] text-[var(--color-ink-subtle)] tabular-nums">
                                    {formatDateTime(comment.createdAt)}
                                  </span>
                                </div>
                                <p className="text-sm text-[var(--color-ink)] whitespace-pre-wrap break-words">
                                  {comment.text}
                                </p>
                              </div>

                              <button
                                type="button"
                                onClick={() =>
                                  setPendingDelete({
                                    kind: 'comment',
                                    id: comment.id,
                                    author: comment.name || 'this user',
                                  })
                                }
                                aria-label={`Delete comment by ${comment.name || 'student'}`}
                                className="min-h-[40px] px-3 rounded-xl bg-[var(--color-danger-soft)] hover:bg-[#F9D8D5] text-[var(--color-danger)] text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
                              >
                                <Trash2 size={14} aria-hidden="true" />
                                <span>Delete</span>
                              </button>
                            </div>
                          );
                        })
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Photo Zoom Lightbox */}
      {zoomPhoto && (
        <div
          className="fixed inset-0 z-[85] bg-black/90 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Full size photo"
          onClick={() => setZoomPhoto(null)}
        >
          <button
            type="button"
            onClick={() => setZoomPhoto(null)}
            aria-label="Close photo zoom"
            className="absolute top-4 right-4 min-h-[44px] min-w-[44px] rounded-full bg-white/15 hover:bg-white/25 text-white inline-flex items-center justify-center cursor-pointer"
          >
            <X size={22} aria-hidden="true" />
          </button>
          <img
            src={zoomPhoto.url}
            alt={zoomPhoto.title}
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[90svh] rounded-2xl object-contain"
          />
        </div>
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        open={Boolean(pendingDelete)}
        title={pendingDelete?.kind === 'item' ? 'Delete this post?' : 'Delete this comment?'}
        message={
          pendingDelete?.kind === 'item'
            ? `"${pendingDelete.title}" along with its photo and comments will be permanently removed.`
            : `The comment by ${pendingDelete?.author ?? 'this student'} will be permanently removed.`
        }
        confirmLabel={pendingDelete?.kind === 'item' ? 'Delete post' : 'Delete comment'}
        tone="danger"
        busy={deleteBusy}
        onConfirm={handleConfirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
};
