import React, { useState } from 'react';
import {
  Check,
  Download,
  LogOut,
  Moon,
  RefreshCw,
  Sun,
  Upload,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useWorkspace } from '../context/WorkspaceContext';
import { AccentColor, DefaultView, LanguageCode } from '../types/workspace';
import { getTodayISO } from '../utils/calendarLogic';
import { downloadJsonBackup } from '../utils/exporters';
import { parseWorkspaceBackup } from '../utils/workspaceLogic';

const ACCENT_OPTIONS: { id: AccentColor; label: string; hex: string }[] = [
  { id: 'blue', label: 'Blue', hex: '#2563EB' },
  { id: 'indigo', label: 'Indigo', hex: '#4F46E5' },
  { id: 'emerald', label: 'Emerald', hex: '#059669' },
  { id: 'rose', label: 'Rose', hex: '#E11D48' },
  { id: 'amber', label: 'Amber', hex: '#D97706' },
  { id: 'slate', label: 'Slate', hex: '#334155' },
];

export function SettingsView() {
  const { user, profile, updateProfileSettings, signInWithGoogle, logout } = useAuth();
  const { buildBackupPayload, restoreBackup } = useWorkspace();

  const [displayName, setDisplayName] = useState(profile?.displayName || user?.displayName || '');
  const [nameSaved, setNameSaved] = useState(false);
  const [restoreMessage, setRestoreMessage] = useState<string | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);
  const [restoring, setRestoring] = useState(false);

  const handleSaveName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!displayName.trim()) return;
    await updateProfileSettings({ displayName: displayName.trim() });
    setNameSaved(true);
    setTimeout(() => setNameSaved(false), 2000);
  };

  const handleDownloadBackup = () => {
    const payload = buildBackupPayload();
    downloadJsonBackup(payload, `dayflow-backup-${getTodayISO()}.json`);
  };

  const handleRestoreFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setRestoreError(null);
    setRestoreMessage(null);
    setRestoring(true);
    try {
      const text = await file.text();
      const backup = parseWorkspaceBackup(text);
      const importedCount = await restoreBackup(backup);
      setRestoreMessage(`Successfully restored ${importedCount} items into your workspace.`);
    } catch (err) {
      setRestoreError(err instanceof Error ? err.message : 'Unable to parse backup file.');
    } finally {
      setRestoring(false);
      e.target.value = '';
    }
  };

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      {/* Profile & Google Account */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Profile & Google Account
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Your workspace is privately linked to your signed-in Google account.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {profile?.photoURL ? (
            <img
              src={profile.photoURL}
              alt={profile.displayName}
              referrerPolicy="no-referrer"
              className="w-14 h-14 rounded-full object-cover border border-slate-200 dark:border-slate-700"
            />
          ) : (
            <div className="w-14 h-14 rounded-full bg-[var(--accent-primary)] text-white font-display font-bold text-lg flex items-center justify-center">
              {(profile?.displayName || 'U').slice(0, 1).toUpperCase()}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {profile?.displayName}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{profile?.email}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => signInWithGoogle(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Switch Account
            </button>
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-red-200 dark:border-red-900/60 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign Out
            </button>
          </div>
        </div>

        <form onSubmit={handleSaveName} className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col sm:flex-row gap-3 sm:items-end">
          <label className="flex-1 text-xs font-medium text-slate-600 dark:text-slate-300 space-y-1">
            <span>Workspace display name</span>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            />
          </label>
          <button
            type="submit"
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg text-white bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] cursor-pointer whitespace-nowrap"
          >
            {nameSaved ? <Check className="w-3.5 h-3.5" /> : null}
            {nameSaved ? 'Saved' : 'Update Name'}
          </button>
        </form>
      </section>

      {/* Appearance: Theme & Accent Color */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-5">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Appearance
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Personalize your workspace theme and accent color across all devices.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            onClick={() => updateProfileSettings({ theme: 'light' })}
            className={`flex items-center gap-3 p-3.5 rounded-xl border text-left cursor-pointer transition-colors ${
              profile?.theme !== 'dark'
                ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Sun className="w-5 h-5 text-amber-500 shrink-0" />
            <div>
              <p className="text-sm font-medium">Light Theme</p>
              <p className="text-xs text-slate-500">Clean white & light gray</p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => updateProfileSettings({ theme: 'dark' })}
            className={`flex items-center gap-3 p-3.5 rounded-xl border text-left cursor-pointer transition-colors ${
              profile?.theme === 'dark'
                ? 'border-[var(--accent-primary)] bg-[var(--accent-soft)]'
                : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
            }`}
          >
            <Moon className="w-5 h-5 text-indigo-400 shrink-0" />
            <div>
              <p className="text-sm font-medium">Dark Theme</p>
              <p className="text-xs text-slate-500">Low-glare night workspace</p>
            </div>
          </button>
        </div>

        <div className="space-y-2">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Accent color</span>
          <div className="flex flex-wrap items-center gap-3">
            {ACCENT_OPTIONS.map((opt) => {
              const active = (profile?.accentColor || 'blue') === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => updateProfileSettings({ accentColor: opt.id })}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-medium cursor-pointer ${
                    active
                      ? 'border-slate-900 dark:border-slate-100 bg-slate-50 dark:bg-slate-800'
                      : 'border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: opt.hex }} />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Language & Workspace Preferences */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
          Language & Workspace Preferences
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-300 space-y-1">
            <span>Interface language</span>
            <select
              value={profile?.language || 'en'}
              onChange={(e) => updateProfileSettings({ language: e.target.value as LanguageCode })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="en">English</option>
              <option value="es">Español</option>
              <option value="fr">Français</option>
              <option value="de">Deutsch</option>
            </select>
          </label>

          <label className="text-xs font-medium text-slate-600 dark:text-slate-300 space-y-1">
            <span>Default startup view</span>
            <select
              value={profile?.defaultView || 'dashboard'}
              onChange={(e) => updateProfileSettings({ defaultView: e.target.value as DefaultView })}
              className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900"
            >
              <option value="dashboard">Dashboard</option>
              <option value="documents">Documents</option>
              <option value="spreadsheets">Spreadsheets</option>
              <option value="tasks">Tasks</option>
              <option value="calendar">Calendar</option>
              <option value="notes">Notes</option>
              <option value="checklists">Checklists</option>
              <option value="files">File Manager</option>
            </select>
          </label>
        </div>

        <label className="flex items-center justify-between pt-2 cursor-pointer">
          <div>
            <p className="text-sm font-medium text-slate-800 dark:text-slate-200">Compact workspace spacing</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tighter padding for high-density desktop editing
            </p>
          </div>
          <input
            type="checkbox"
            checked={Boolean(profile?.compactMode)}
            onChange={(e) => updateProfileSettings({ compactMode: e.target.checked })}
            className="w-4 h-4 accent-[var(--accent-primary)]"
          />
        </label>
      </section>

      {/* Backup & Recovery */}
      <section className="bg-white dark:bg-[#111827] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-slate-100">
            Backup & Recovery
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Download a complete snapshot of all your DAYFLOW documents, spreadsheets, tasks, events, notes, checklists, and folders, or restore from an earlier backup file.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleDownloadBackup}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-medium text-white bg-[var(--accent-primary)] hover:bg-[var(--accent-hover)] cursor-pointer"
          >
            <Download className="w-4 h-4" />
            Download Full Backup (.json)
          </button>

          <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer">
            <Upload className="w-4 h-4" />
            <span>{restoring ? 'Restoring...' : 'Restore from Backup (.json)'}</span>
            <input
              type="file"
              accept="application/json,.json"
              onChange={handleRestoreFile}
              disabled={restoring}
              className="sr-only"
            />
          </label>
        </div>

        {restoreMessage && (
          <p className="text-xs text-emerald-700 dark:text-emerald-400 font-medium">{restoreMessage}</p>
        )}
        {restoreError && (
          <p className="text-xs text-red-600 dark:text-red-400 font-medium">{restoreError}</p>
        )}
      </section>
    </div>
  );
}
