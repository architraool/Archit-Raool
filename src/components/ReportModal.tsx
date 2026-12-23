import React, { useState, useEffect, useRef } from 'react';
import {
  AlertCircle,
  Camera,
  Eye,
  EyeOff,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import { apiCreate } from '../api';
import {
  CATEGORIES,
  LOCATIONS,
  getTodayDateInput,
  isValidEmail,
  isValidPhone,
  isValidPin,
} from '../constants';
import { resizeImageToJpeg } from '../utils/image';
import type { CampusLocation, Category, HoldingType, ItemType } from '../types';

interface ReportModalProps {
  open: boolean;
  initialType: ItemType;
  studentId: string;
  onClose: () => void;
  onCreated: () => void;
}

export const ReportModal: React.FC<ReportModalProps> = ({
  open,
  initialType,
  studentId,
  onClose,
  onCreated,
}) => {
  const [type, setType] = useState<ItemType>(initialType);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<Category>('Electronics');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState<CampusLocation>('Main Library');
  const [date, setDate] = useState(getTodayDateInput());
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [holding, setHolding] = useState<HoldingType>('with_me');
  const [place, setPlace] = useState('');
  const [department, setDepartment] = useState('');
  const [code, setCode] = useState('');

  const [imageBase64, setImageBase64] = useState('');
  const [imagePreview, setImagePreview] = useState('');
  const [imageInfo, setImageInfo] = useState('');
  const [resizing, setResizing] = useState(false);

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (open) {
      setType(initialType);
      setError('');
    }
  }, [open, initialType]);

  useEffect(() => {
    if (!open) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !submitting) {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, submitting, onClose]);

  if (!open) return null;

  const clearForm = () => {
    setTitle('');
    setCategory('Electronics');
    setDescription('');
    setLocation('Main Library');
    setDate(getTodayDateInput());
    setName('');
    setEmail('');
    setPhone('');
    setPin('');
    setHolding('with_me');
    setPlace('');
    setDepartment('');
    setCode('');
    setImageBase64('');
    setImagePreview('');
    setImageInfo('');
    setError('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setResizing(true);
    try {
      const resized = await resizeImageToJpeg(file);
      setImageBase64(resized.base64);
      setImagePreview(resized.previewUrl);
      setImageInfo(`${resized.width}×${resized.height} JPEG · ${resized.sizeKB} KB`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not process image.');
      if (fileInputRef.current) fileInputRef.current.value = '';
    } finally {
      setResizing(false);
    }
  };

  const handleRemoveImage = () => {
    setImageBase64('');
    setImagePreview('');
    setImageInfo('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const validate = (): string | null => {
    if (!title.trim()) return 'Enter a short item title.';
    if (!description.trim()) return 'Add a short description of the item.';
    if (!date) return 'Choose the date.';
    if (type === 'found') {
      if (!imageBase64) return 'A photo is required for found items.';
      if (holding === 'submitted' && (!place.trim() || !department.trim())) {
        return 'Enter the place and department where the item was submitted.';
      }
    }
    if (!name.trim()) return 'Enter your name.';
    if (!isValidEmail(email)) return 'Enter a valid email address.';
    if (!isValidPhone(phone)) return 'Phone must be empty or exactly 10 digits.';
    if (!isValidPin(pin)) return 'Set a 4-digit PIN (numbers only) to mark the item returned later.';
    if (!code.trim()) return 'Enter the department campus code to submit this report.';
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const validationError = validate();
    if (validationError) {
      setError(validationError);
      bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight, behavior: 'smooth' });
      return;
    }

    setSubmitting(true);
    try {
      await apiCreate(studentId, {
        code,
        type,
        title,
        category,
        description,
        location,
        date,
        name,
        email,
        phone,
        pin,
        image: imageBase64,
        holding: type === 'found' ? holding : '',
        place: type === 'found' && holding === 'submitted' ? place : '',
        department: type === 'found' && holding === 'submitted' ? department : '',
      });
      clearForm();
      onCreated();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not submit report. Please try again.');
      bodyRef.current?.scrollTo({ top: bodyRef.current.scrollHeight, behavior: 'smooth' });
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    'w-full min-h-[46px] px-3.5 rounded-2xl bg-[var(--color-canvas)] border border-slate-200 text-sm text-[var(--color-ink)] placeholder:text-[var(--color-ink-subtle)] focus:bg-white focus:border-[var(--color-steel)] focus:outline-none transition-colors';

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-[#14202D]/45 backdrop-blur-sm sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="glass-modal w-full sm:max-w-xl max-h-[94svh] rounded-t-[28px] sm:rounded-[24px] shadow-[var(--shadow-float)] flex flex-col animate-modal-in overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-200/70 shrink-0">
          <div>
            <h2 id="report-modal-title" className="text-lg font-semibold text-[var(--color-ink)]">
              {type === 'lost' ? 'Report a Lost Item' : 'Report a Found Item'}
            </h2>
            <p className="text-xs text-[var(--color-ink-subtle)]">
              Fields marked * are required
            </p>
          </div>
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            aria-label="Close report form"
            className="min-h-[44px] min-w-[44px] rounded-xl inline-flex items-center justify-center text-[var(--color-ink-muted)] hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X size={20} aria-hidden="true" />
          </button>
        </div>

        <div ref={bodyRef} className="flex-1 overflow-y-auto px-5 py-5">
          <form id="report-item-form" onSubmit={handleSubmit} noValidate className="space-y-4">
            {/* Lost / Found Toggle */}
            <div className="grid grid-cols-2 gap-1.5 p-1.5 rounded-2xl bg-[var(--color-canvas)]">
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setType('lost');
                  setError('');
                }}
                className={`min-h-[44px] rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  type === 'lost'
                    ? 'bg-[var(--color-steel)] text-white shadow-sm'
                    : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                }`}
              >
                I Lost
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setType('found');
                  setError('');
                }}
                className={`min-h-[44px] rounded-xl text-sm font-semibold transition-all cursor-pointer ${
                  type === 'found'
                    ? 'bg-[var(--color-coral-strong)] text-white shadow-sm'
                    : 'text-[var(--color-ink-muted)] hover:text-[var(--color-ink)]'
                }`}
              >
                I Found
              </button>
            </div>

            {/* Photo Upload */}
            <div>
              <label className="block text-sm font-medium text-[var(--color-ink)] mb-1.5">
                Photo {type === 'found' ? '*' : '(optional)'}
              </label>

              {imagePreview ? (
                <div className="relative rounded-2xl overflow-hidden bg-[var(--color-canvas)]">
                  <img
                    src={imagePreview}
                    alt="Selected item preview"
                    className="w-full max-h-56 object-cover"
                  />
                  <div className="px-3.5 py-2.5 bg-white/95 flex items-center justify-between gap-2 text-xs text-[var(--color-ink-muted)]">
                    <span className="tabular-nums truncate">{imageInfo}</span>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handleRemoveImage}
                      className="min-h-[36px] px-2.5 rounded-lg inline-flex items-center gap-1 text-[var(--color-danger)] hover:bg-[var(--color-danger-soft)] font-medium transition-colors cursor-pointer shrink-0"
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      <span>Remove</span>
                    </button>
                  </div>
                </div>
              ) : (
                <label className="flex flex-col items-center justify-center gap-2 min-h-[120px] rounded-2xl border-2 border-dashed border-slate-200 hover:border-[var(--color-steel)] bg-[var(--color-canvas)]/70 p-4 text-center cursor-pointer transition-colors">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    disabled={submitting || resizing}
                    onChange={handleFileChange}
                    className="sr-only"
                  />
                  {resizing ? (
                    <>
                      <Loader2 size={24} className="animate-spin text-[var(--color-steel)]" aria-hidden="true" />
                      <span className="text-sm font-medium text-[var(--color-ink-muted)]">
                        Optimizing photo...
                      </span>
                    </>
                  ) : (
                    <>
                      <div className="h-11 w-11 rounded-2xl bg-white text-[var(--color-steel)] flex items-center justify-center shadow-sm">
                        <Camera size={22} aria-hidden="true" />
                      </div>
                      <span className="text-sm font-medium text-[var(--color-ink)]">
                        Tap to upload a photo
                      </span>
                      <span className="text-xs text-[var(--color-ink-subtle)]">
                        Automatically resized to max 800px JPEG
                      </span>
                    </>
                  )}
                </label>
              )}
            </div>

            {/* Title */}
            <div>
              <label htmlFor="report-title" className="block text-sm font-medium text-[var(--color-ink)] mb-1.5">
                Item title *
              </label>
              <input
                id="report-title"
                type="text"
                maxLength={120}
                placeholder={type === 'lost' ? 'e.g. Black Sony headphones' : 'e.g. Blue Casio calculator'}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={submitting}
                className={inputClass}
              />
            </div>

            {/* Category & Location */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="report-category" className="block text-sm font-medium text-[var(--color-ink)] mb-1.5">
                  Category *
                </label>
                <select
                  id="report-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as Category)}
                  disabled={submitting}
                  className={inputClass}
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="report-location" className="block text-sm font-medium text-[var(--color-ink)] mb-1.5">
                  Location *
                </label>
                <select
                  id="report-location"
                  value={location}
                  onChange={(e) => setLocation(e.target.value as CampusLocation)}
                  disabled={submitting}
                  className={inputClass}
                >
                  {LOCATIONS.map((loc) => (
                    <option key={loc} value={loc}>
                      {loc}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Date */}
            <div>
              <label htmlFor="report-date" className="block text-sm font-medium text-[var(--color-ink)] mb-1.5">
                Date {type === 'lost' ? 'lost' : 'found'} *
              </label>
              <input
                id="report-date"
                type="date"
                value={date}
                max={getTodayDateInput()}
                onChange={(e) => setDate(e.target.value)}
                disabled={submitting}
                className={inputClass}
              />
            </div>

            {/* Holding Question (Found only) */}
            {type === 'found' && (
              <fieldset className="rounded-2xl bg-[var(--color-coral-soft)]/60 p-4 space-y-3">
                <legend className="text-sm font-semibold text-[var(--color-ink)] px-1">
                  Is it with you or submitted somewhere? *
                </legend>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setHolding('with_me')}
                    className={`min-h-[44px] px-3.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                      holding === 'with_me'
                        ? 'bg-[var(--color-coral-strong)] text-white shadow-sm'
                        : 'bg-white text-[var(--color-ink)] hover:bg-white/80'
                    }`}
                  >
                    It is with me
                  </button>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => setHolding('submitted')}
                    className={`min-h-[44px] px-3.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                      holding === 'submitted'
                        ? 'bg-[var(--color-coral-strong)] text-white shadow-sm'
                        : 'bg-white text-[var(--color-ink)] hover:bg-white/80'
                    }`}
                  >
                    Submitted somewhere
                  </button>
                </div>

                {holding === 'submitted' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label htmlFor="report-place" className="block text-xs font-medium text-[var(--color-ink)] mb-1">
                        Place / desk *
                      </label>
                      <input
                        id="report-place"
                        type="text"
                        placeholder="e.g. Security desk, Block B"
                        value={place}
                        onChange={(e) => setPlace(e.target.value)}
                        disabled={submitting}
                        className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm text-[var(--color-ink)] focus:border-[var(--color-coral-strong)] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label htmlFor="report-department" className="block text-xs font-medium text-[var(--color-ink)] mb-1">
                        Department *
                      </label>
                      <input
                        id="report-department"
                        type="text"
                        placeholder="e.g. Admin Office"
                        value={department}
                        onChange={(e) => setDepartment(e.target.value)}
                        disabled={submitting}
                        className="w-full min-h-[44px] px-3.5 rounded-xl bg-white border border-slate-200 text-sm text-[var(--color-ink)] focus:border-[var(--color-coral-strong)] focus:outline-none"
                      />
                    </div>
                  </div>
                )}
              </fieldset>
            )}

            {/* Description */}
            <div>
              <label htmlFor="report-desc" className="block text-sm font-medium text-[var(--color-ink)] mb-1.5">
                Description *
              </label>
              <textarea
                id="report-desc"
                rows={3}
                maxLength={500}
                placeholder="Color, brand, stickers, or identifying marks..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={submitting}
                className={`${inputClass} py-3 resize-y min-h-[92px]`}
              />
            </div>

            {/* Contact info notice */}
            <div className="pt-2 border-t border-slate-100">
              <p className="text-xs text-[var(--color-ink-muted)] leading-relaxed mb-3">
                Your <strong className="font-semibold text-[var(--color-ink)]">name, email, and phone number</strong> are visible to logged-in students so they can reach you about this item.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="report-name" className="block text-sm font-medium text-[var(--color-ink)] mb-1.5">
                    Your name *
                  </label>
                  <input
                    id="report-name"
                    type="text"
                    autoComplete="name"
                    placeholder="Full name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    disabled={submitting}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="report-phone" className="block text-sm font-medium text-[var(--color-ink)] mb-1.5">
                    Phone (optional)
                  </label>
                  <input
                    id="report-phone"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    placeholder="10 digits"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                    disabled={submitting}
                    className={`${inputClass} tabular-nums`}
                  />
                </div>
              </div>

              <div className="mt-3.5">
                <label htmlFor="report-email" className="block text-sm font-medium text-[var(--color-ink)] mb-1.5">
                  Email *
                </label>
                <input
                  id="report-email"
                  type="email"
                  autoComplete="email"
                  placeholder="you@campus.edu"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={submitting}
                  className={inputClass}
                />
              </div>
            </div>

            {/* 4-digit PIN */}
            <div>
              <label htmlFor="report-pin" className="block text-sm font-medium text-[var(--color-ink)] mb-1.5">
                4-digit Resolve PIN *
              </label>
              <div className="relative">
                <input
                  id="report-pin"
                  type={showPin ? 'text' : 'password'}
                  inputMode="numeric"
                  maxLength={4}
                  placeholder="4 digits"
                  value={pin}
                  onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  disabled={submitting}
                  className={`${inputClass} pr-12 tabular-nums tracking-[0.25em]`}
                />
                <button
                  type="button"
                  onClick={() => setShowPin((p) => !p)}
                  aria-label={showPin ? 'Hide PIN' : 'Show PIN'}
                  className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] inline-flex items-center justify-center text-[var(--color-ink-subtle)] hover:text-[var(--color-ink)] cursor-pointer"
                >
                  {showPin ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                </button>
              </div>
              <p className="mt-1 text-xs text-[var(--color-ink-subtle)]">
                Save this PIN to mark the item as returned later.
              </p>
            </div>

            {/* Campus Code at the end */}
            <div className="pt-2 border-t border-slate-100">
              <label htmlFor="report-code" className="block text-sm font-medium text-[var(--color-ink)] mb-1.5">
                Campus code *
              </label>
              <input
                id="report-code"
                type="password"
                autoComplete="off"
                placeholder="Enter department campus code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                disabled={submitting}
                className={inputClass}
              />
              <p className="mt-1 text-xs text-[var(--color-ink-subtle)]">
                Required only when submitting a new report.
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2 rounded-2xl bg-[var(--color-danger-soft)] text-[var(--color-danger)] px-4 py-3 text-xs font-medium"
              >
                <AlertCircle size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}
          </form>
        </div>

        <div className="px-5 py-4 border-t border-slate-200/70 bg-white/80 flex items-center justify-end gap-2.5 shrink-0 safe-pb">
          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="min-h-[46px] px-5 rounded-2xl text-sm font-medium text-[var(--color-ink)] bg-slate-100 hover:bg-slate-200 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="report-item-form"
            disabled={submitting || resizing}
            className={`min-h-[46px] px-6 rounded-2xl text-sm font-semibold text-white inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer ${
              type === 'found'
                ? 'bg-[var(--color-coral-strong)] hover:bg-[var(--color-coral-hover)]'
                : 'bg-[var(--color-steel)] hover:bg-[var(--color-steel-hover)]'
            }`}
          >
            {submitting && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
            <span>{submitting ? 'Submitting...' : type === 'found' ? 'Post Found Item' : 'Post Lost Item'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
