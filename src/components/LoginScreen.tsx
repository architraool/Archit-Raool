import React, { useState, useEffect } from 'react';
import { ArrowLeft, Eye, EyeOff, Loader2, Lock, ShieldCheck, AlertCircle } from 'lucide-react';
import { apiAdminList, apiLogin } from '../api';
import { parseAndValidateBtId } from '../constants';
import type { Item } from '../types';
import { Wordmark } from './Wordmark';

interface LoginScreenProps {
  initialAdminMode: boolean;
  hasPendingSharedItem: boolean;
  isOffline: boolean;
  onStudentLogin: (studentId: string) => void;
  onAdminLogin: (adminKey: string, items: Item[]) => void;
  onModeChange: (adminMode: boolean) => void;
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  initialAdminMode,
  hasPendingSharedItem,
  isOffline,
  onStudentLogin,
  onAdminLogin,
  onModeChange,
}) => {
  const [step, setStep] = useState<'student' | 'adminPassword'>(
    initialAdminMode ? 'adminPassword' : 'student'
  );
  const [btId, setBtId] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (initialAdminMode) {
      setStep('adminPassword');
      setError('');
    }
  }, [initialAdminMode]);

  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const parsed = parseAndValidateBtId(btId);
    if (!parsed.valid) {
      setError(parsed.error || 'Enter a valid BT ID.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiLogin(parsed.normalized);
      if (res.isAdmin) {
        setStep('adminPassword');
        setPassword('');
        onModeChange(true);
      } else {
        onStudentLogin(parsed.normalized);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to sign in right now.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminLinkClick = async () => {
    setError('');
    setLoading(true);
    try {
      await apiLogin('ADMIN');
      setStep('adminPassword');
      setPassword('');
      onModeChange(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not reach the server.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdminPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const key = password.trim();
    if (!key) {
      setError('Enter the admin password.');
      return;
    }

    setLoading(true);
    try {
      const items = await apiAdminList(key);
      setPassword('');
      onAdminLogin(key, items);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Wrong password.');
    } finally {
      setLoading(false);
    }
  };

  const goBackToStudent = () => {
    setStep('student');
    setPassword('');
    setError('');
    onModeChange(false);
  };

  return (
    <main className="min-h-[100svh] flex flex-col justify-center items-center px-4 py-8 sm:py-12 bg-[var(--color-canvas)]">
      <div className="w-full max-w-[440px]">
        <div className="bg-[var(--color-steel)] rounded-[24px] p-6 sm:p-7 text-white shadow-[var(--shadow-card)] mb-4">
          <Wordmark tone="light" size="lg" />
          <p className="mt-4 text-sm text-white/90 leading-relaxed max-w-[34ch]">
            {step === 'adminPassword'
              ? 'Administrator verification for Campus Lost & Found moderation.'
              : 'Report missing belongings, browse found items, and help reunite them on campus.'}
          </p>
        </div>

        <div className="bg-white rounded-[24px] p-6 sm:p-7 shadow-[var(--shadow-card)]">
          {isOffline && (
            <div className="mb-4 flex items-start gap-2.5 rounded-2xl bg-[var(--color-amber-soft)] text-[var(--color-amber)] px-4 py-3 text-xs font-medium">
              <AlertCircle size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
              <span>You are currently offline. Reconnect to sign in.</span>
            </div>
          )}

          {hasPendingSharedItem && step === 'student' && (
            <div className="mb-4 rounded-2xl bg-[var(--color-steel-soft)] text-[var(--color-steel-deep)] px-4 py-3 text-xs font-medium">
              Sign in with your BT ID to view the shared item.
            </div>
          )}

          {step === 'student' ? (
            <form onSubmit={handleStudentSubmit} noValidate className="space-y-4">
              <div>
                <h1 className="text-xl font-semibold text-[var(--color-ink)]">Student sign in</h1>
                <p className="mt-1 text-sm text-[var(--color-ink-muted)]">
                  Enter your BT ID to continue. No campus code is needed to browse.
                </p>
              </div>

              <div>
                <label
                  htmlFor="bt-id-input"
                  className="block text-sm font-medium text-[var(--color-ink)] mb-1.5"
                >
                  BT ID
                </label>
                <input
                  id="bt-id-input"
                  type="text"
                  autoComplete="username"
                  autoCapitalize="characters"
                  spellCheck={false}
                  placeholder="24BT0076"
                  value={btId}
                  onChange={(e) => {
                    setBtId(e.target.value);
                    if (error) setError('');
                  }}
                  disabled={loading}
                  className="w-full min-h-[48px] px-4 rounded-2xl bg-[var(--color-canvas)] border border-slate-200 text-[15px] text-[var(--color-ink)] placeholder:text-[var(--color-ink-subtle)] focus:bg-white focus:border-[var(--color-steel)] focus:outline-none transition-colors tracking-wide"
                />
                <p className="mt-1.5 text-xs text-[var(--color-ink-subtle)]">
                  Accepts 24BT, 25BT, or 26BT followed by 3 or 4 digits.
                </p>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-2xl bg-[var(--color-danger-soft)] text-[var(--color-danger)] px-3.5 py-2.5 text-xs font-medium"
                >
                  <AlertCircle size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || isOffline}
                className="w-full min-h-[48px] px-5 rounded-2xl bg-[var(--color-steel)] hover:bg-[var(--color-steel-hover)] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
              >
                {loading && <Loader2 size={17} className="animate-spin" aria-hidden="true" />}
                <span>{loading ? 'Signing in...' : 'Continue'}</span>
              </button>

              <div className="pt-2 border-t border-slate-100 flex justify-center">
                <button
                  type="button"
                  disabled={loading || isOffline}
                  onClick={handleAdminLinkClick}
                  className="min-h-[44px] px-3 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-steel)] hover:text-[var(--color-steel-deep)] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  <ShieldCheck size={16} aria-hidden="true" />
                  <span>Signing in as admin?</span>
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={handleAdminPasswordSubmit} noValidate className="space-y-4">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={goBackToStudent}
                  disabled={loading}
                  aria-label="Back to student sign in"
                  className="-ml-2 min-h-[44px] min-w-[44px] rounded-xl inline-flex items-center justify-center text-[var(--color-ink-muted)] hover:bg-slate-100 transition-colors cursor-pointer"
                >
                  <ArrowLeft size={20} aria-hidden="true" />
                </button>
                <div>
                  <h1 className="text-xl font-semibold text-[var(--color-ink)]">Admin sign in</h1>
                  <p className="text-xs text-[var(--color-ink-muted)]">
                    Password is kept in memory only for this session.
                  </p>
                </div>
              </div>

              <div>
                <label
                  htmlFor="admin-password-input"
                  className="block text-sm font-medium text-[var(--color-ink)] mb-1.5"
                >
                  Admin password
                </label>
                <div className="relative">
                  <Lock
                    size={17}
                    className="absolute left-4 top-1/2 -translate-y-1/2 text-[var(--color-ink-subtle)] pointer-events-none"
                    aria-hidden="true"
                  />
                  <input
                    id="admin-password-input"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    placeholder="Enter admin password"
                    value={password}
                    onChange={(e) => {
                      setPassword(e.target.value);
                      if (error) setError('');
                    }}
                    disabled={loading}
                    className="w-full min-h-[48px] pl-11 pr-12 rounded-2xl bg-[var(--color-canvas)] border border-slate-200 text-[15px] text-[var(--color-ink)] placeholder:text-[var(--color-ink-subtle)] focus:bg-white focus:border-[var(--color-steel)] focus:outline-none transition-colors"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-xl text-[var(--color-ink-subtle)] hover:text-[var(--color-ink)] cursor-pointer"
                  >
                    {showPassword ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-2xl bg-[var(--color-danger-soft)] text-[var(--color-danger)] px-3.5 py-2.5 text-xs font-medium"
                >
                  <AlertCircle size={16} className="shrink-0 mt-0.5" aria-hidden="true" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loading || isOffline}
                className="w-full min-h-[48px] px-5 rounded-2xl bg-[var(--color-steel)] hover:bg-[var(--color-steel-hover)] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
              >
                {loading && <Loader2 size={17} className="animate-spin" aria-hidden="true" />}
                <span>{loading ? 'Verifying...' : 'Open Admin Panel'}</span>
              </button>
            </form>
          )}
        </div>

        <p className="mt-5 text-center text-xs text-[var(--color-ink-subtle)]">
          Campus Lost &amp; Found · Privacy-first student portal
        </p>
      </div>
    </main>
  );
};
