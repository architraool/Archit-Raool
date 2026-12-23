import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  AlertCircle,
  Bell,
  Calendar,
  CheckCircle2,
  Flag,
  Heart,
  Loader2,
  Mail,
  MapPin,
  Phone,
  Send,
  Share2,
  User,
  X,
  ZoomIn,
} from 'lucide-react';
import { apiComment, apiNotify, apiReport, apiResolve } from '../api';
import {
  findPossibleMatches,
  formatDateTime,
  formatReadableDate,
  formatTimeAgo,
  isValidEmail,
  isValidPin,
  safeExternalPhotoUrl,
} from '../constants';
import type { Item } from '../types';
import { ConfirmDialog } from './ConfirmDialog';
import { ItemPhoto } from './ItemPhoto';

interface DetailsModalProps {
  item: Item | null;
  allItems: Item[];
  studentId: string;
  scrollToComments: boolean;
  liking: boolean;
  onClose: () => void;
  onSelectItem: (item: Item) => void;
  onLike: (item: Item) => void;
  onShare: (item: Item) => void;
  onRefresh: () => void;
  onToast: (text: string, tone: 'success' | 'error' | 'info') => void;
}

export const DetailsModal: React.FC<DetailsModalProps> = ({
  item,
  allItems,
  studentId,
  scrollToComments,
  liking,
  onClose,
  onSelectItem,
  onLike,
  onShare,
  onRefresh,
  onToast,
}) => {
  const [commentName, setCommentName] = useState('');
  const [commentText, setCommentText] = useState('');
  const [commentBusy, setCommentBusy] = useState(false);
  const [commentError, setCommentError] = useState('');

  const [showNotify, setShowNotify] = useState(false);
  const [notifyName, setNotifyName] = useState('');
  const [notifyEmail, setNotifyEmail] = useState('');
  const [notifyText, setNotifyText] = useState('');
  const [notifyBusy, setNotifyBusy] = useState(false);
  const [notifyError, setNotifyError] = useState('');

  const [showResolve, setShowResolve] = useState(false);
  const [pin, setPin] = useState('');
  const [resolveBusy, setResolveBusy] = useState(false);
  const [resolveError, setResolveError] = useState('');

  const [confirmReport, setConfirmReport] = useState(false);
  const [reportBusy, setReportBusy] = useState(false);

  const [zoomOpen, setZoomOpen] = useState(false);

  const commentsSectionRef = useRef<HTMLDivElement | null>(null);
  const itemId = item?.id ?? '';

  // Reset inline action panels only when switching to a different item,
  // never during background 30s refreshes of the same item!
  useEffect(() => {
    setShowNotify(false);
    setNotifyError('');
    setShowResolve(false);
    setPin('');
    setResolveError('');
    setCommentError('');
    setConfirmReport(false);
    setZoomOpen(false);
  }, [itemId]);

  useEffect(() => {
    if (!item) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (zoomOpen) {
          setZoomOpen(false);
        } else if (confirmReport && !reportBusy) {
          setConfirmReport(false);
        } else {
          onClose();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [item, zoomOpen, confirmReport, reportBusy, onClose]);

  useEffect(() => {
    if (item && scrollToComments && commentsSectionRef.current) {
      const timer = window.setTimeout(() => {
        commentsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
      return () => window.clearTimeout(timer);
    }
  }, [item, scrollToComments]);

  const matches = useMemo(() => {
    if (!item) return [];
    return findPossibleMatches(item, allItems);
  }, [item, allItems]);

  if (!item) return null;

  const isFound = item.type === 'found';
  const isReturned = item.status === 'returned';
  const photoUrl = safeExternalPhotoUrl(item.photo);
  const mailtoHref = isValidEmail(item.email)
    ? `mailto:${encodeURIComponent(item.email)}?subject=${encodeURIComponent(
        `Campus Lost & Found: ${item.title}`
      )}`
    : '';

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCommentError('');
    if (!commentName.trim() || !commentText.trim()) {
      setCommentError('Enter your name and comment.');
      return;
    }
    setCommentBusy(true);
    try {
      await apiComment(studentId, item.id, commentName, commentText);
      setCommentText('');
      onToast('Comment posted.', 'success');
      onRefresh();
    } catch (err) {
      setCommentError(err instanceof Error ? err.message : 'Could not post comment.');
    } finally {
      setCommentBusy(false);
    }
  };

  const handleNotifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotifyError('');
    if (!notifyName.trim()) {
      setNotifyError('Enter your name.');
      return;
    }
    if (!isValidEmail(notifyEmail)) {
      setNotifyError('Enter a valid email address.');
      return;
    }
    if (!notifyText.trim()) {
      setNotifyError('Enter a short message for the poster.');
      return;
    }
    setNotifyBusy(true);
    try {
      await apiNotify(studentId, item.id, notifyName, notifyEmail, notifyText);
      setNotifyText('');
      setShowNotify(false);
      onToast('Notification email sent to the poster.', 'success');
    } catch (err) {
      setNotifyError(err instanceof Error ? err.message : 'Could not send notification.');
    } finally {
      setNotifyBusy(false);
    }
  };

  const handleResolveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setResolveError('');
    if (!isValidPin(pin)) {
      setResolveError('Enter the 4-digit PIN.');
      return;
    }
    setResolveBusy(true);
    try {
      await apiResolve(studentId, item.id, pin);
      setPin('');
      setShowResolve(false);
      onToast('Item marked as returned.', 'success');
      onRefresh();
    } catch (err) {
      setResolveError(err instanceof Error ? err.message : 'Wrong PIN.');
    } finally {
      setResolveBusy(false);
    }
  };

  const handleConfirmReport = async () => {
    setReportBusy(true);
    try {
      await apiReport(studentId, item.id);
      setConfirmReport(false);
      onToast('Post reported for admin review.', 'success');
    } catch (err) {
      setConfirmReport(false);
      onToast(err instanceof Error ? err.message : 'Could not report this post.', 'error');
    } finally {
      setReportBusy(false);
    }
  };

  const inputClass =
    'w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-subtle)] focus:border-[var(--color-steel)] focus:outline-none';

  return (
    <>
      <div
        className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-[#14202D]/50 backdrop-blur-sm sm:p-4"
        role="dialog"
        aria-modal="true"
        aria-labelledby="details-modal-title"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        <div className="glass-modal w-full sm:max-w-2xl max-h-[94svh] rounded-t-[28px] sm:rounded-[24px] shadow-[var(--shadow-float)] flex flex-col animate-modal-in overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-200/70 shrink-0">
            <div className="flex items-center gap-2 min-w-0">
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold shrink-0 ${
                  isFound
                    ? 'bg-[var(--color-coral-strong)] text-white'
                    : 'bg-[var(--color-steel)] text-white'
                }`}
              >
                {isFound ? 'Found' : 'Lost'}
              </span>
              {isReturned && (
                <span className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-semibold bg-[var(--color-success)] text-white shrink-0">
                  <CheckCircle2 size={12} aria-hidden="true" />
                  <span>Returned</span>
                </span>
              )}
              <span className="text-xs text-[var(--color-ink-subtle)] truncate">
                {item.category}
              </span>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close item details"
              className="min-h-[44px] min-w-[44px] rounded-xl inline-flex items-center justify-center text-[var(--color-ink-muted)] hover:bg-slate-100 transition-colors cursor-pointer shrink-0"
            >
              <X size={20} aria-hidden="true" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6 safe-pb">
            {/* Photo */}
            <div className="relative rounded-[20px] overflow-hidden aspect-[4/3] sm:aspect-[16/10]">
              {photoUrl ? (
                <button
                  type="button"
                  onClick={() => setZoomOpen(true)}
                  aria-label="Zoom item photo"
                  className="group relative w-full h-full block cursor-zoom-in"
                >
                  <ItemPhoto
                    src={item.photo}
                    alt={item.title}
                    category={item.category}
                    type={item.type}
                    className="w-full h-full"
                    iconSize={48}
                  />
                  <span className="absolute bottom-3 right-3 h-9 px-3 rounded-full bg-[#14202D]/70 text-white text-xs font-medium inline-flex items-center gap-1.5 opacity-95 group-hover:opacity-100 transition-opacity">
                    <ZoomIn size={14} aria-hidden="true" />
                    <span>Zoom</span>
                  </span>
                </button>
              ) : (
                <ItemPhoto
                  src=""
                  alt={item.title}
                  category={item.category}
                  type={item.type}
                  className="w-full h-full"
                  iconSize={48}
                />
              )}
            </div>

            {/* Title & Metadata */}
            <div>
              <h2
                id="details-modal-title"
                className="text-xl sm:text-2xl font-bold text-[var(--color-ink)] leading-tight"
              >
                {item.title}
              </h2>

              <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-[var(--color-ink-muted)]">
                <span className="inline-flex items-center gap-1.5">
                  <MapPin size={15} className="text-[var(--color-steel)]" aria-hidden="true" />
                  <span>{item.location}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 tabular-nums">
                  <Calendar size={15} className="text-[var(--color-steel)]" aria-hidden="true" />
                  <span>{formatReadableDate(item.date)}</span>
                </span>
                <span className="text-xs text-[var(--color-ink-subtle)] tabular-nums">
                  Posted {formatTimeAgo(item.createdAt)}
                </span>
              </div>

              <p className="mt-4 text-sm sm:text-[15px] text-[var(--color-ink)] leading-relaxed whitespace-pre-wrap break-words">
                {item.description}
              </p>
            </div>

            {/* Found Holding Status */}
            {isFound && (
              <div className="rounded-2xl bg-[var(--color-coral-soft)]/75 p-4">
                <p className="text-xs font-semibold text-[var(--color-coral-strong)]">
                  Where is this item now?
                </p>
                {item.holding === 'submitted' ? (
                  <p className="mt-1 text-sm text-[var(--color-ink)] leading-relaxed">
                    Submitted at <strong className="font-semibold">{item.place || 'Campus office'}</strong>
                    {item.department ? (
                      <>
                        {' '}· <span className="text-[var(--color-ink-muted)]">{item.department}</span>
                      </>
                    ) : null}
                  </p>
                ) : (
                  <p className="mt-1 text-sm font-medium text-[var(--color-ink)]">With finder</p>
                )}
              </div>
            )}

            {/* Poster Info */}
            <div className="rounded-2xl bg-[var(--color-canvas)] p-4 space-y-2.5">
              <h3 className="text-xs font-semibold text-[var(--color-ink-subtle)]">
                Posted by
              </h3>
              <div className="flex flex-col gap-2 text-sm text-[var(--color-ink)]">
                <div className="flex items-center gap-2.5">
                  <User size={16} className="text-[var(--color-steel)] shrink-0" aria-hidden="true" />
                  <span className="font-medium break-words">{item.name || 'Student'}</span>
                </div>
                {item.email && (
                  <div className="flex items-center gap-2.5 min-w-0">
                    <Mail size={16} className="text-[var(--color-steel)] shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.email}</span>
                  </div>
                )}
                {item.phone && (
                  <div className="flex items-center gap-2.5 tabular-nums">
                    <Phone size={16} className="text-[var(--color-steel)] shrink-0" aria-hidden="true" />
                    <a
                      href={`tel:${encodeURIComponent(item.phone)}`}
                      className="text-[var(--color-steel-deep)] hover:underline"
                    >
                      {item.phone}
                    </a>
                  </div>
                )}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                disabled={liking}
                onClick={() => onLike(item)}
                aria-pressed={item.liked}
                className={`min-h-[44px] px-4 rounded-2xl text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer ${
                  item.liked
                    ? 'bg-[var(--color-coral-soft)] text-[var(--color-coral-strong)]'
                    : 'bg-slate-100 text-[var(--color-ink)] hover:bg-slate-200'
                }`}
              >
                <Heart size={16} fill={item.liked ? 'currentColor' : 'none'} aria-hidden="true" />
                <span className="tabular-nums">{item.likes}</span>
              </button>

              {mailtoHref && (
                <a
                  href={mailtoHref}
                  className="min-h-[44px] px-4 rounded-2xl bg-[var(--color-steel)] hover:bg-[var(--color-steel-hover)] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors"
                >
                  <Mail size={16} aria-hidden="true" />
                  <span>Email</span>
                </a>
              )}

              <button
                type="button"
                onClick={() => {
                  setShowNotify((prev) => !prev);
                  setShowResolve(false);
                }}
                className="min-h-[44px] px-4 rounded-2xl bg-[var(--color-steel-soft)] hover:bg-[#DDE7F0] text-[var(--color-steel-deep)] text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Bell size={16} aria-hidden="true" />
                <span>Notify</span>
              </button>

              <button
                type="button"
                onClick={() => onShare(item)}
                className="min-h-[44px] px-4 rounded-2xl bg-slate-100 hover:bg-slate-200 text-[var(--color-ink)] text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Share2 size={16} aria-hidden="true" />
                <span>Share</span>
              </button>

              {!isReturned && (
                <button
                  type="button"
                  onClick={() => {
                    setShowResolve((prev) => !prev);
                    setShowNotify(false);
                  }}
                  className="min-h-[44px] px-4 rounded-2xl bg-[var(--color-success-soft)] hover:bg-[#D5ECDF] text-[var(--color-success)] text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <CheckCircle2 size={16} aria-hidden="true" />
                  <span>Mark as returned</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setConfirmReport(true)}
                className="min-h-[44px] px-4 rounded-2xl bg-[var(--color-danger-soft)] hover:bg-[#F9D8D5] text-[var(--color-danger)] text-sm font-medium inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Flag size={15} aria-hidden="true" />
                <span>Report post</span>
              </button>
            </div>

            {/* Inline Notify Form */}
            {showNotify && (
              <form
                onSubmit={handleNotifySubmit}
                noValidate
                className="rounded-2xl bg-[var(--color-steel-soft)]/70 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[var(--color-ink)]">
                    Send an email alert to the poster
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowNotify(false)}
                    aria-label="Cancel notify"
                    className="min-h-[36px] min-w-[36px] rounded-lg inline-flex items-center justify-center text-[var(--color-ink-muted)] hover:bg-white/60 cursor-pointer"
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    placeholder="Your name"
                    value={notifyName}
                    onChange={(e) => setNotifyName(e.target.value)}
                    disabled={notifyBusy}
                    className={inputClass}
                  />
                  <input
                    type="email"
                    placeholder="Your email (for reply)"
                    value={notifyEmail}
                    onChange={(e) => setNotifyEmail(e.target.value)}
                    disabled={notifyBusy}
                    className={inputClass}
                  />
                </div>
                <textarea
                  rows={2}
                  maxLength={500}
                  placeholder="Write a helpful note (e.g., where we can meet)..."
                  value={notifyText}
                  onChange={(e) => setNotifyText(e.target.value)}
                  disabled={notifyBusy}
                  className={`${inputClass} py-2.5 resize-y min-h-[72px]`}
                />
                {notifyError && (
                  <p role="alert" className="text-xs font-medium text-[var(--color-danger)] flex items-center gap-1.5">
                    <AlertCircle size={14} aria-hidden="true" />
                    <span>{notifyError}</span>
                  </p>
                )}
                <button
                  type="submit"
                  disabled={notifyBusy}
                  className="min-h-[44px] px-5 rounded-xl bg-[var(--color-steel)] hover:bg-[var(--color-steel-hover)] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {notifyBusy ? <Loader2 size={15} className="animate-spin" aria-hidden="true" /> : <Send size={15} aria-hidden="true" />}
                  <span>{notifyBusy ? 'Sending...' : 'Send notification'}</span>
                </button>
              </form>
            )}

            {/* Inline Resolve PIN Form */}
            {showResolve && !isReturned && (
              <form
                onSubmit={handleResolveSubmit}
                noValidate
                className="rounded-2xl bg-[var(--color-success-soft)]/80 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-[var(--color-ink)]">
                    Mark this item as returned
                  </h3>
                  <button
                    type="button"
                    onClick={() => setShowResolve(false)}
                    aria-label="Cancel mark as returned"
                    className="min-h-[36px] min-w-[36px] rounded-lg inline-flex items-center justify-center text-[var(--color-ink-muted)] hover:bg-white/60 cursor-pointer"
                  >
                    <X size={16} aria-hidden="true" />
                  </button>
                </div>
                <p className="text-xs text-[var(--color-ink-muted)]">
                  Enter the 4-digit PIN chosen when this post was created.
                </p>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={4}
                    placeholder="4-digit PIN"
                    value={pin}
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    disabled={resolveBusy}
                    className={`${inputClass} sm:max-w-[160px] tabular-nums tracking-[0.25em]`}
                  />
                  <button
                    type="submit"
                    disabled={resolveBusy}
                    className="min-h-[44px] px-5 rounded-xl bg-[var(--color-success)] hover:bg-[#226447] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {resolveBusy && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
                    <span>{resolveBusy ? 'Verifying...' : 'Confirm returned'}</span>
                  </button>
                </div>
                {resolveError && (
                  <p role="alert" className="text-xs font-medium text-[var(--color-danger)] flex items-center gap-1.5">
                    <AlertCircle size={14} aria-hidden="true" />
                    <span>{resolveError}</span>
                  </p>
                )}
              </form>
            )}

            {/* Possible Matches */}
            {matches.length > 0 && (
              <section className="pt-2 border-t border-slate-100">
                <h3 className="text-base font-semibold text-[var(--color-ink)]">
                  Possible matches
                </h3>
                <p className="text-xs text-[var(--color-ink-subtle)] mt-0.5 mb-3">
                  Open {item.type === 'lost' ? 'found' : 'lost'} items in {item.category} ranked by location and title similarity.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {matches.map(({ item: matchItem, sameLocation, sharedWords }) => (
                    <button
                      key={matchItem.id}
                      type="button"
                      onClick={() => onSelectItem(matchItem)}
                      className="text-left rounded-2xl bg-[var(--color-canvas)] hover:bg-[var(--color-steel-soft)]/60 p-2.5 transition-colors flex sm:flex-col gap-3 sm:gap-2 cursor-pointer"
                    >
                      <ItemPhoto
                        src={matchItem.photo}
                        alt={matchItem.title}
                        category={matchItem.category}
                        type={matchItem.type}
                        className="w-20 h-20 sm:w-full sm:h-24 rounded-xl shrink-0"
                        iconSize={22}
                        showLabel={false}
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[var(--color-ink)] line-clamp-2 leading-snug">
                          {matchItem.title}
                        </p>
                        <p className="mt-1 text-xs text-[var(--color-ink-muted)] truncate">
                          {matchItem.location}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[var(--color-ink-subtle)] truncate">
                          {sameLocation ? 'Same location' : ''}
                          {sameLocation && sharedWords.length > 0 ? ' · ' : ''}
                          {sharedWords.length > 0
                            ? `${sharedWords.length} shared ${sharedWords.length === 1 ? 'word' : 'words'}`
                            : ''}
                        </p>
                      </div>
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Comments */}
            <section ref={commentsSectionRef} className="pt-4 border-t border-slate-100 space-y-4">
              <h3 className="text-base font-semibold text-[var(--color-ink)]">
                Comments <span className="text-[var(--color-ink-subtle)] font-normal tabular-nums">({item.comments.length})</span>
              </h3>

              {item.comments.length === 0 ? (
                <p className="text-sm text-[var(--color-ink-subtle)]">
                  No comments yet. Share a lead if you have seen this item.
                </p>
              ) : (
                <ul className="space-y-3">
                  {item.comments.map((comment) => (
                    <li
                      key={comment.id}
                      className="rounded-2xl bg-[var(--color-canvas)] px-4 py-3"
                    >
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[var(--color-ink)] truncate">
                          {comment.name || 'Student'}
                        </span>
                        <span className="text-[var(--color-ink-subtle)] shrink-0 tabular-nums">
                          {formatDateTime(comment.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1 text-sm text-[var(--color-ink)] leading-relaxed whitespace-pre-wrap break-words">
                        {comment.text}
                      </p>
                    </li>
                  ))}
                </ul>
              )}

              <form onSubmit={handleCommentSubmit} noValidate className="rounded-2xl bg-[var(--color-canvas)] p-3.5 space-y-2.5">
                <input
                  type="text"
                  maxLength={80}
                  placeholder="Your name"
                  value={commentName}
                  onChange={(e) => setCommentName(e.target.value)}
                  disabled={commentBusy}
                  className={inputClass}
                />
                <textarea
                  rows={2}
                  maxLength={500}
                  placeholder="Add a comment or lead..."
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  disabled={commentBusy}
                  className={`${inputClass} py-2.5 resize-y min-h-[72px]`}
                />
                {commentError && (
                  <p role="alert" className="text-xs font-medium text-[var(--color-danger)] flex items-center gap-1.5">
                    <AlertCircle size={14} aria-hidden="true" />
                    <span>{commentError}</span>
                  </p>
                )}
                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={commentBusy}
                    className="min-h-[44px] px-5 rounded-xl bg-[var(--color-steel)] hover:bg-[var(--color-steel-hover)] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {commentBusy && <Loader2 size={15} className="animate-spin" aria-hidden="true" />}
                    <span>{commentBusy ? 'Posting...' : 'Post comment'}</span>
                  </button>
                </div>
              </form>
            </section>
          </div>
        </div>
      </div>

      {/* Photo Zoom Lightbox */}
      {zoomOpen && photoUrl && (
        <div
          className="fixed inset-0 z-[85] bg-black/90 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Full size photo"
          onClick={() => setZoomOpen(false)}
        >
          <button
            type="button"
            onClick={() => setZoomOpen(false)}
            aria-label="Close photo zoom"
            className="absolute top-4 right-4 min-h-[44px] min-w-[44px] rounded-full bg-white/15 hover:bg-white/25 text-white inline-flex items-center justify-center cursor-pointer"
          >
            <X size={22} aria-hidden="true" />
          </button>
          <img
            src={photoUrl}
            alt={item.title}
            referrerPolicy="no-referrer"
            onClick={(e) => e.stopPropagation()}
            className="max-w-full max-h-[90svh] rounded-2xl object-contain"
          />
        </div>
      )}

      {/* Report Post Confirmation */}
      <ConfirmDialog
        open={confirmReport}
        title="Report this post?"
        message="Flag this post if it contains spam, inaccurate information, or inappropriate content. An admin will review it."
        confirmLabel="Report post"
        tone="danger"
        busy={reportBusy}
        onConfirm={handleConfirmReport}
        onCancel={() => setConfirmReport(false)}
      />
    </>
  );
};
