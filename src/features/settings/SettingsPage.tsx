import React, { useEffect, useId, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronDown,
  Download,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import { soundService } from '../../services/audio/sound-service';
import { speechService } from '../../services/speech/speech-service';
import {
  exportBackupAsJsonString,
  importBackupFromJsonString,
} from '../../services/storage/backup-service';
import { useSettingsStore } from '../../stores/settings-store';
import { useWorkoutStore } from '../../stores/workout-store';
import type { SupportedLocale, ThemeMode } from '../../types';
import { useLightDismissDialog } from '../../utils/dialog';
import { UI_STRINGS } from '../../utils/i18n';

export const SettingsPage: React.FC = () => {
  const locale = useSettingsStore((s) => s.locale);
  const theme = useSettingsStore((s) => s.theme);
  const soundEnabled = useSettingsStore((s) => s.soundEnabled);
  const speechEnabled = useSettingsStore((s) => s.speechEnabled);
  const countdownBeepsEnabled = useSettingsStore((s) => s.countdownBeepsEnabled);
  const wakeLockEnabled = useSettingsStore((s) => s.wakeLockEnabled);
  const preferredVoiceURI = useSettingsStore((s) => s.preferredVoiceURI);
  const soundVolume = useSettingsStore((s) => s.soundVolume);
  const setLocale = useSettingsStore((s) => s.setLocale);
  const setTheme = useSettingsStore((s) => s.setTheme);
  const updateSettings = useSettingsStore((s) => s.updateSettings);
  const hydrateSettings = useSettingsStore((s) => s.hydrate);
  const hydrateWorkouts = useWorkoutStore((s) => s.hydrate);
  const history = useWorkoutStore((s) => s.history);
  const clearHistory = useWorkoutStore((s) => s.clearHistory);

  const t = UI_STRINGS[locale].settings;
  const td = UI_STRINGS[locale].dashboard;

  const voiceSelectId = useId();
  const clearDialogTitleId = useId();
  const clearDialogRef = useRef<HTMLDialogElement>(null);
  const mergeFileInputRef = useRef<HTMLInputElement>(null);
  const replaceFileInputRef = useRef<HTMLInputElement>(null);

  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useLightDismissDialog(clearDialogRef, clearConfirmOpen);

  useEffect(() => {
    const loadVoices = () => {
      setVoices(speechService.getVoicesForLocale(locale));
    };
    loadVoices();
    return speechService.subscribeVoicesChanged(loadVoices);
  }, [locale]);

  const handleTestAudio = () => {
    soundService.unlock();
    soundService.playWorkStart(soundVolume);
    speechService.speak(
      locale === 'tr' ? 'Ses testi hazır.' : 'Audio check ready.',
      { locale, voiceURI: preferredVoiceURI, volume: soundVolume }
    );
  };

  const handleExportBackup = async () => {
    const jsonString = await exportBackupAsJsonString();
    const blob = new Blob([jsonString], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sethane-backup-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (
    event: React.ChangeEvent<HTMLInputElement>,
    mode: 'merge' | 'replace'
  ) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const rawText = await file.text();
    const result = await importBackupFromJsonString(rawText, mode);
    if (result.success) {
      await hydrateSettings();
      await hydrateWorkouts();
      setStatusMessage({
        type: 'success',
        text: `${t.importSuccess} (${result.workoutsImported})`,
      });
    } else {
      setStatusMessage({
        type: 'error',
        text: result.error ?? 'Import failed.',
      });
    }
  };

  const handleConfirmClearHistory = async () => {
    await clearHistory();
    setClearConfirmOpen(false);
    setStatusMessage({ type: 'success', text: t.historyCleared });
  };

  const languageOptions: Array<{ value: SupportedLocale; label: string }> = [
    { value: 'tr', label: 'Türkçe' },
    { value: 'en', label: 'English' },
  ];

  const themeOptions: Array<{ value: ThemeMode; label: string }> = [
    { value: 'system', label: t.themeSystem },
    { value: 'light', label: t.themeLight },
    { value: 'dark', label: t.themeDark },
  ];

  return (
    <div className="space-y-4 max-w-2xl">
      <h1 className="text-xl sm:text-2xl font-black m-0">{t.title}</h1>

      {statusMessage && (
        <div
          role={statusMessage.type === 'error' ? 'alert' : 'status'}
          data-testid="settings-status-banner"
          className={`rounded-xl px-3.5 py-2.5 text-xs font-bold flex items-center gap-2 border ${
            statusMessage.type === 'success'
              ? 'bg-emerald-500/15 border-emerald-500/40 text-[var(--brand-accent)]'
              : 'bg-rose-500/15 border-rose-500/40 text-rose-400'
          }`}
        >
          {statusMessage.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
          )}
          <span>{statusMessage.text}</span>
        </div>
      )}

      {/* Appearance & Localization — Zero-Click Segmented Radio Controls */}
      <section className="surface-card rounded-xl p-4 space-y-4">
        <h2 className="text-xs font-extrabold uppercase tracking-wider text-muted-token m-0">
          {t.appearanceHeading}
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <fieldset
            data-testid="settings-locale-select"
            className="border-0 p-0 m-0 space-y-1.5"
          >
            <legend className="text-xs font-bold mb-1.5">{t.languageLabel}</legend>
            <div className="grid grid-cols-2 gap-1.5">
              {languageOptions.map((opt) => (
                <label
                  key={opt.value}
                  data-testid={`settings-locale-${opt.value}`}
                  className="segmented-radio-label surface-elevated rounded-lg px-3 py-2 text-xs font-bold text-center cursor-pointer transition-colors hover:border-[var(--brand-accent)] inline-flex items-center justify-center"
                >
                  <input
                    type="radio"
                    name="sethane-locale"
                    value={opt.value}
                    checked={locale === opt.value}
                    onChange={() => void setLocale(opt.value)}
                    className="sr-only-input"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <fieldset
            data-testid="settings-theme-select"
            className="border-0 p-0 m-0 space-y-1.5"
          >
            <legend className="text-xs font-bold mb-1.5">{t.themeLabel}</legend>
            <div className="grid grid-cols-3 gap-1.5">
              {themeOptions.map((opt) => (
                <label
                  key={opt.value}
                  data-testid={`settings-theme-${opt.value}`}
                  className="segmented-radio-label surface-elevated rounded-lg px-2.5 py-2 text-xs font-bold text-center cursor-pointer transition-colors hover:border-[var(--brand-accent)] inline-flex items-center justify-center"
                >
                  <input
                    type="radio"
                    name="sethane-theme"
                    value={opt.value}
                    checked={theme === opt.value}
                    onChange={() => void setTheme(opt.value)}
                    className="sr-only-input"
                  />
                  <span>{opt.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>
      </section>

      {/* Audio & Screen Preferences */}
      <section className="surface-card rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-muted-token m-0">
            {t.audioHeading}
          </h2>
          <button
            type="button"
            onClick={handleTestAudio}
            className="surface-elevated hover:border-[var(--brand-accent)] px-2.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Volume2 className="w-3.5 h-3.5 text-[var(--brand-accent)]" aria-hidden="true" />
            <span>{t.testAudioBtn}</span>
          </button>
        </div>

        <div className="space-y-2">
          <label className="surface-elevated rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer">
            <span className="text-xs font-semibold">{t.soundToggle}</span>
            <input
              type="checkbox"
              role="switch"
              data-testid="settings-sound-switch"
              checked={soundEnabled}
              onChange={(e) => void updateSettings({ soundEnabled: e.target.checked })}
              className="toggle-switch"
            />
          </label>

          <label
            className={`surface-elevated rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-3 transition-opacity ${
              soundEnabled ? 'cursor-pointer' : 'opacity-55 cursor-not-allowed'
            }`}
          >
            <div className="space-y-0.5">
              <div className="text-xs font-semibold">{t.countdownToggle}</div>
              {!soundEnabled && (
                <div className="text-[11px] text-muted-token">{t.requiresSoundHint}</div>
              )}
            </div>
            <input
              type="checkbox"
              role="switch"
              data-testid="settings-countdown-switch"
              checked={countdownBeepsEnabled}
              disabled={!soundEnabled}
              onChange={(e) => void updateSettings({ countdownBeepsEnabled: e.target.checked })}
              className="toggle-switch"
            />
          </label>

          <label className="surface-elevated rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer">
            <span className="text-xs font-semibold">{t.speechToggle}</span>
            <input
              type="checkbox"
              role="switch"
              data-testid="settings-speech-switch"
              checked={speechEnabled}
              onChange={(e) => void updateSettings({ speechEnabled: e.target.checked })}
              className="toggle-switch"
            />
          </label>

          {speechEnabled && (
            <div className="pl-2 pt-0.5 pb-1" data-testid="settings-voice-section">
              <label htmlFor={voiceSelectId} className="block text-xs font-bold mb-1">
                {t.voiceSelectLabel}
              </label>
              <select
                id={voiceSelectId}
                value={
                  preferredVoiceURI && voices.some((v) => v.voiceURI === preferredVoiceURI)
                    ? preferredVoiceURI
                    : ''
                }
                onChange={(e) =>
                  void updateSettings({ preferredVoiceURI: e.target.value || null })
                }
                className="surface-elevated w-full px-3 py-2 rounded-lg text-xs font-semibold"
              >
                <option value="">{t.voiceAuto}</option>
                {voices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </div>
          )}

          <label className="surface-elevated rounded-lg px-3.5 py-2.5 flex items-center justify-between gap-3 cursor-pointer">
            <span className="text-xs font-semibold">{t.wakeLockToggle}</span>
            <input
              type="checkbox"
              role="switch"
              checked={wakeLockEnabled}
              onChange={(e) => void updateSettings({ wakeLockEnabled: e.target.checked })}
              className="toggle-switch"
            />
          </label>
        </div>
      </section>

      {/* Local Data Backup (Export / Import JSON) */}
      <section className="surface-card rounded-xl p-4 space-y-3">
        <div className="space-y-1">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-muted-token m-0">
            {t.backupHeading}
          </h2>
          <p className="text-xs text-muted-token m-0">{t.backupActionsHint}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void handleExportBackup()}
            data-testid="btn-export-json"
            className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold px-3.5 py-2 rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.exportBtn}</span>
          </button>

          <input
            ref={mergeFileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleImportFile(e, 'merge')}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => mergeFileInputRef.current?.click()}
            data-testid="btn-import-merge"
            className="surface-elevated hover:border-[var(--brand-accent)] font-bold px-3 py-2 rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.importMergeBtn}</span>
          </button>

          <input
            ref={replaceFileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={(e) => void handleImportFile(e, 'replace')}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => replaceFileInputRef.current?.click()}
            className="surface-elevated hover:border-[var(--brand-accent)] font-bold px-3 py-2 rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Upload className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.importReplaceBtn}</span>
          </button>
        </div>

        <details className="disclosure text-xs text-muted-token pt-0.5">
          <summary className="inline-flex items-center gap-1.5 font-semibold select-none">
            <ChevronDown className="disclosure-chevron w-3.5 h-3.5" aria-hidden="true" />
            <span>{t.backupDetailsSummary}</span>
          </summary>
          <p className="m-0 pt-2 leading-relaxed">{t.backupDescription}</p>
        </details>
      </section>

      {/* Session History / Destructive Action Separated Safely */}
      <section className="surface-card rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-0.5">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-muted-token m-0">
            {t.dangerZoneHeading}
          </h2>
          <p className="text-xs text-muted-token m-0 mono-readout">
            {history.length > 0
              ? `${history.length} ${td.statsSessionsShort}`
              : t.historyCountEmpty}
          </p>
        </div>

        <button
          type="button"
          disabled={history.length === 0}
          onClick={() => setClearConfirmOpen(true)}
          data-testid="btn-clear-history"
          className="surface-elevated hover:border-rose-500/50 disabled:opacity-45 disabled:cursor-not-allowed text-rose-500 font-bold px-3 py-2 rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{t.clearHistoryBtn}</span>
        </button>
      </section>

      {/* Light-Dismissable Native Confirm Clear History Dialog */}
      <dialog
        ref={clearDialogRef}
        {...({ closedby: 'any' } as Record<string, unknown>)}
        aria-labelledby={clearDialogTitleId}
        onClose={() => setClearConfirmOpen(false)}
        data-testid="settings-clear-history-dialog"
        className="surface-card rounded-2xl p-5 max-w-sm w-[calc(100%-2rem)] m-auto shadow-2xl"
      >
        <div className="space-y-3.5">
          <h2 id={clearDialogTitleId} className="text-base font-extrabold m-0">
            {t.confirmClearHistoryTitle}
          </h2>
          <p className="text-xs text-muted-token m-0">{t.confirmClearHistoryBody}</p>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setClearConfirmOpen(false)}
              autoFocus
              className="surface-elevated px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer"
            >
              {t.cancelBtn}
            </button>
            <button
              type="button"
              onClick={() => void handleConfirmClearHistory()}
              data-testid="settings-confirm-clear-history"
              className="bg-rose-500 hover:bg-rose-400 text-white font-bold px-3.5 py-2 rounded-lg text-xs cursor-pointer transition-colors"
            >
              {t.confirmClearBtn}
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
};
