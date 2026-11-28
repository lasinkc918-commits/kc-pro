import React, { useState } from 'react';
import { AlertCircle, CheckCircle2, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const HERO_IMAGE_PATH = '/src/assets/images/welcome_workspace_hero_1795838484712.jpg';

const WORKSPACE_PILLARS = [
  {
    title: 'Documents',
    detail: 'Rich formatting, tables, page layout, PDF & DOCX export',
  },
  {
    title: 'Spreadsheets',
    detail: 'Formulas, sorting, filtering, cell merges, XLSX & CSV export',
  },
  {
    title: 'Tasks & Projects',
    detail: 'Priorities, due dates, categories, and project grouping',
  },
  {
    title: 'Calendar',
    detail: 'Daily, weekly, and monthly schedules with reminders',
  },
  {
    title: 'Notes & Checklists',
    detail: 'Color-coded notes, pinning, archives, and reorderable lists',
  },
  {
    title: 'File Manager',
    detail: 'Nested folders, starred files, search, and trash recovery',
  },
];

export function WelcomeAuthPage() {
  const { signInWithGoogle, signingIn, authError, clearAuthError } = useAuth();
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div className="min-h-screen bg-[#FFFFFF] text-[#111827] grid lg:grid-cols-12 items-stretch">
      {/* Left Column: Welcome & Google Sign-In */}
      <main className="lg:col-span-6 flex flex-col justify-between px-6 py-8 sm:px-12 lg:px-16 xl:px-20">
        {/* Top Wordmark */}
        <header className="flex items-center justify-between">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <svg
              width="28"
              height="28"
              viewBox="0 0 28 28"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <rect width="28" height="28" rx="7" fill="#111827" />
              <path
                d="M8.5 8.5H14.2C17.2376 8.5 19.7 10.9624 19.7 14C19.7 17.0376 17.2376 19.5 14.2 19.5H8.5V8.5Z"
                stroke="#FFFFFF"
                strokeWidth="2.1"
              />
              <path d="M12.5 14H16.2" stroke="#93C5FD" strokeWidth="2.1" strokeLinecap="round" />
            </svg>
            <span className="font-display text-lg font-bold tracking-tight text-slate-900">
              DAYFLOW
            </span>
          </div>
          <span className="text-xs font-medium text-slate-500">Personal Productivity Suite</span>
        </header>

        {/* Core Auth Focal Anchor */}
        <div className="my-12 lg:my-auto max-w-lg">
          <h1
            className="font-display text-3xl sm:text-4xl xl:text-[2.65rem] font-bold tracking-tight text-slate-900 leading-[1.12] mb-5"
            style={{ textWrap: 'balance' }}
          >
            One calm workspace for everything you write, plan, and track.
          </h1>
          <p className="text-base text-slate-600 leading-relaxed mb-8">
            Sign in with your Google account to create or open your private DAYFLOW workspace. Your
            documents, spreadsheets, tasks, calendar, notes, and checklists stay synced across devices.
          </p>

          {authError && (
            <div
              role="alert"
              className="mb-6 flex items-start gap-3 p-3.5 rounded-xl border border-red-200 bg-red-50 text-red-800 text-sm"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-red-600" />
              <div className="flex-1">{authError}</div>
              <button
                type="button"
                onClick={clearAuthError}
                className="text-xs font-medium text-red-700 hover:underline shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}

          {/* Sole Login CTA: Google Sign-In */}
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => signInWithGoogle(false)}
              disabled={signingIn}
              className="w-full sm:w-auto min-w-[270px] inline-flex items-center justify-center gap-3 px-6 py-3.5 rounded-xl bg-slate-900 hover:bg-slate-800 active:bg-slate-950 text-white text-sm font-semibold shadow-sm transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 whitespace-nowrap"
            >
              <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" className="shrink-0">
                <path
                  fill="#4285F4"
                  d="M17.64 9.205c0-.639-.057-1.252-.164-1.841H9v3.481h4.844a4.14 4.14 0 0 1-1.796 2.716v2.259h2.908c1.702-1.567 2.684-3.875 2.684-6.615z"
                />
                <path
                  fill="#34A853"
                  d="M9 18c2.43 0 4.467-.806 5.956-2.18l-2.908-2.259c-.806.54-1.837.86-3.048.86-2.344 0-4.328-1.584-5.036-3.711H.957v2.332A8.997 8.997 0 0 0 9 18z"
                />
                <path
                  fill="#FBBC05"
                  d="M3.964 10.71A5.41 5.41 0 0 1 3.682 9c0-.593.102-1.17.282-1.71V4.958H.957A8.996 8.996 0 0 0 0 9c0 1.452.348 2.827.957 4.042l3.007-2.332z"
                />
                <path
                  fill="#EA4335"
                  d="M9 3.58c1.321 0 2.508.454 3.44 1.345l2.582-2.58C13.463.891 11.426 0 9 0A8.997 8.997 0 0 0 .957 4.958L3.964 7.29C4.672 5.163 6.656 3.58 9 3.58z"
                />
              </svg>
              <span>{signingIn ? 'Connecting to Google...' : 'Continue with Google'}</span>
            </button>

            <p className="flex items-center gap-2 text-xs text-slate-500 pt-1">
              <Lock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
              <span>Private by design. Only your Google account can access your saved data.</span>
            </p>
          </div>

          {/* Clean Unboxed Capabilities Directory */}
          <div className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-5">
            {WORKSPACE_PILLARS.map((item) => (
              <div key={item.title}>
                <h2 className="font-display text-sm font-semibold text-slate-900">{item.title}</h2>
                <p className="text-xs text-slate-500 leading-relaxed mt-0.5">{item.detail}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Quiet Footer */}
        <footer className="pt-6 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-500">
          <span>DAYFLOW Workspace</span>
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-slate-400" />
            Google Sign-In required to access workspace
          </span>
        </footer>
      </main>

      {/* Right Column: Daylight Architectural Editorial Visual */}
      <aside className="lg:col-span-6 relative min-h-[280px] lg:min-h-screen bg-[#EEF0F3] overflow-hidden">
        {!imgFailed ? (
          <img
            src={HERO_IMAGE_PATH}
            alt="Minimalist daylight workspace desk with linen notebook and aluminum pen"
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-center"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-slate-100 via-slate-200 to-slate-300 flex items-center justify-center p-12">
            <div className="text-center max-w-sm">
              <p className="font-display text-2xl font-semibold text-slate-800">DAYFLOW</p>
              <p className="text-sm text-slate-600 mt-2">
                Documents, Spreadsheets, Tasks, Calendar, Notes, and Checklists in one private space.
              </p>
            </div>
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-slate-950/10 to-transparent pointer-events-none" />
        <div className="absolute bottom-0 inset-x-0 p-8 sm:p-10 lg:p-12 text-white">
          <p className="text-xs font-medium tracking-wide text-slate-200 mb-2">
            Private Cloud Workspace
          </p>
          <p className="font-display text-lg sm:text-xl font-medium leading-snug max-w-md text-white">
            Start with a clean slate. Every document, spreadsheet, task, and schedule is saved
            automatically to your own account.
          </p>
        </div>
      </aside>
    </div>
  );
}
