import React from 'react';
import { Settings2, ExternalLink } from 'lucide-react';
import { Wordmark } from './Wordmark';

export const SetupScreen: React.FC = () => {
  return (
    <main className="min-h-[100svh] flex items-center justify-center p-4 sm:p-6 bg-[var(--color-canvas)]">
      <div className="w-full max-w-xl bg-white rounded-[24px] p-6 sm:p-8 shadow-[var(--shadow-card)]">
        <div className="flex items-center justify-between gap-4">
          <Wordmark size="md" />
          <div className="h-11 w-11 rounded-2xl bg-[var(--color-steel-soft)] text-[var(--color-steel)] flex items-center justify-center shrink-0">
            <Settings2 size={22} aria-hidden="true" />
          </div>
        </div>

        <h1 className="mt-6 text-2xl font-bold text-[var(--color-ink)] tracking-tight">
          Connect your backend API
        </h1>
        <p className="mt-2 text-sm text-[var(--color-ink-muted)] leading-relaxed">
          Campus Lost &amp; Found needs the <code className="font-mono text-[13px] text-[var(--color-steel-deep)] bg-[var(--color-steel-soft)] px-1.5 py-0.5 rounded">VITE_API_URL</code> environment variable pointing to your deployed Google Apps Script Web App before students or admins can sign in.
        </p>

        <ol className="mt-6 space-y-4 text-sm text-[var(--color-ink)]">
          <li className="flex gap-3">
            <span className="h-6 w-6 rounded-full bg-[var(--color-steel-soft)] text-[var(--color-steel-deep)] font-semibold text-xs flex items-center justify-center shrink-0 mt-0.5">
              1
            </span>
            <div>
              <p className="font-medium">Deploy your Google Apps Script backend</p>
              <p className="text-[var(--color-ink-muted)] mt-0.5">
                In your Apps Script project, configure your script properties, run <code className="font-mono text-xs">setup()</code>, and deploy as a Web app with access set to Anyone.
              </p>
            </div>
          </li>
          <li className="flex gap-3">
            <span className="h-6 w-6 rounded-full bg-[var(--color-steel-soft)] text-[var(--color-steel-deep)] font-semibold text-xs flex items-center justify-center shrink-0 mt-0.5">
              2
            </span>
            <div>
              <p className="font-medium">Add the URL to your environment</p>
              <p className="text-[var(--color-ink-muted)] mt-0.5">
                Copy <code className="font-mono text-xs">.env.example</code> to <code className="font-mono text-xs">.env</code> locally (or set it in Vercel Environment Variables) and paste the Web App URL ending in <code className="font-mono text-xs">/exec</code>.
              </p>
            </div>
          </li>
          <li className="flex gap-3">
            <span className="h-6 w-6 rounded-full bg-[var(--color-steel-soft)] text-[var(--color-steel-deep)] font-semibold text-xs flex items-center justify-center shrink-0 mt-0.5">
              3
            </span>
            <div>
              <p className="font-medium">Rebuild and reload</p>
              <p className="text-[var(--color-ink-muted)] mt-0.5">
                Restart your dev server or trigger a new deployment on Vercel so Vite bundles the variable.
              </p>
            </div>
          </li>
        </ol>

        <div className="mt-6 rounded-2xl bg-[var(--color-canvas)] p-4 overflow-x-auto">
          <pre className="text-xs font-mono text-[var(--color-steel-deep)] m-0 whitespace-pre">
{`VITE_API_URL="https://script.google.com/macros/s/YOUR_SCRIPT_ID/exec"`}
          </pre>
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="min-h-[44px] px-5 rounded-2xl bg-[var(--color-steel)] hover:bg-[var(--color-steel-hover)] text-white text-sm font-semibold transition-colors cursor-pointer"
          >
            Check again
          </button>
          <span className="inline-flex items-center gap-1.5 text-xs text-[var(--color-ink-subtle)]">
            <ExternalLink size={14} aria-hidden="true" />
            <span>No mock data is loaded when unconfigured</span>
          </span>
        </div>
      </div>
    </main>
  );
};
