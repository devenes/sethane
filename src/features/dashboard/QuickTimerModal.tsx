import React, { useId, useMemo, useRef, useState } from 'react';
import { Clock, Play, X } from 'lucide-react';
import { NumberStepper } from '../../components/common/NumberStepper';
import { calculateWorkoutSummary } from '../../engine/phase-resolver';
import type { SupportedLocale, WorkoutPlan } from '../../types';
import { useLightDismissDialog } from '../../utils/dialog';
import { formatHumanDuration } from '../../utils/format';
import { UI_STRINGS } from '../../utils/i18n';

interface QuickTimerModalProps {
  open: boolean;
  locale: SupportedLocale;
  onClose: () => void;
  onStartQuickWorkout: (workout: WorkoutPlan) => void;
}

const QUICK_PRESETS = [
  { label: 'Tabata', detail: '20/10 ×8', work: 20, rest: 10, rounds: 8 },
  { label: 'HIIT', detail: '35/15 ×6', work: 35, rest: 15, rounds: 6 },
  { label: 'Classic', detail: '40/20 ×5', work: 40, rest: 20, rounds: 5 },
  { label: 'Endure', detail: '45/15 ×4', work: 45, rest: 15, rounds: 4 },
] as const;

export const QuickTimerModal: React.FC<QuickTimerModalProps> = ({
  open,
  locale,
  onClose,
  onStartQuickWorkout,
}) => {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const workInputId = useId();
  const restInputId = useId();
  const roundsInputId = useId();
  const prepInputId = useId();

  const [workSeconds, setWorkSeconds] = useState(35);
  const [restSeconds, setRestSeconds] = useState(15);
  const [rounds, setRounds] = useState(6);
  const [prepareSeconds, setPrepareSeconds] = useState(5);

  const t = UI_STRINGS[locale].quickTimer;

  useLightDismissDialog(dialogRef, open);

  const previewSummary = useMemo(() => {
    const safeWork = Math.max(5, Math.min(600, workSeconds));
    const safeRest = Math.max(0, Math.min(600, restSeconds));
    const safeRounds = Math.max(1, Math.min(50, rounds));
    const safePrep = Math.max(0, Math.min(60, prepareSeconds));
    return calculateWorkoutSummary({
      id: 'quick-preview',
      name: 'Quick Preview',
      prepareSeconds: safePrep,
      warmupSeconds: 0,
      rounds: safeRounds,
      restBetweenRounds: safeRest,
      cooldownSeconds: 0,
      exercises: [{ exerciseId: 'jumping-jacks', workSeconds: safeWork, restSeconds: 0 }],
    });
  }, [prepareSeconds, restSeconds, rounds, workSeconds]);

  const launchWith = (w: number, r: number, rnd: number, prep: number) => {
    const safeWork = Math.max(5, Math.min(600, w));
    const safeRest = Math.max(0, Math.min(600, r));
    const safeRounds = Math.max(1, Math.min(50, rnd));
    const safePrep = Math.max(0, Math.min(60, prep));

    const quickWorkout: WorkoutPlan = {
      id: `quick-hiit-${Date.now()}`,
      name: `${safeRounds}× ${safeWork}s/${safeRest}s`,
      prepareSeconds: safePrep,
      warmupSeconds: 0,
      rounds: safeRounds,
      restBetweenRounds: safeRest,
      cooldownSeconds: 0,
      exercises: [
        {
          exerciseId: 'jumping-jacks',
          workSeconds: safeWork,
          restSeconds: 0,
        },
      ],
    };

    onClose();
    onStartQuickWorkout(quickWorkout);
  };

  const handleLaunch = (e: React.FormEvent) => {
    e.preventDefault();
    launchWith(workSeconds, restSeconds, rounds, prepareSeconds);
  };

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, unknown>)}
      aria-labelledby={titleId}
      onClose={onClose}
      data-testid="quick-timer-modal"
      className="surface-card rounded-2xl p-5 max-w-sm w-[calc(100%-2rem)] m-auto shadow-2xl"
    >
      <div className="flex items-center justify-between gap-3 mb-3.5">
        <h2 id={titleId} className="text-base font-extrabold m-0">
          {t.title}
        </h2>
        <button
          type="button"
          onClick={onClose}
          aria-label={t.cancel}
          className="surface-elevated p-1.5 rounded-lg cursor-pointer hover:border-[var(--brand-accent)] transition-colors"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>

      {/* 1-Tap Quick Presets */}
      <div className="grid grid-cols-4 gap-1.5 mb-4">
        {QUICK_PRESETS.map((p) => {
          const isSelected =
            workSeconds === p.work && restSeconds === p.rest && rounds === p.rounds;
          return (
            <button
              key={p.detail}
              type="button"
              aria-pressed={isSelected}
              onClick={() => {
                setWorkSeconds(p.work);
                setRestSeconds(p.rest);
                setRounds(p.rounds);
              }}
              className={`py-1.5 px-1 rounded-lg text-center cursor-pointer border transition-colors ${
                isSelected
                  ? 'border-[var(--brand-accent)] text-[var(--brand-accent)] surface-elevated'
                  : 'surface-elevated text-muted-token hover:text-[var(--text-primary)]'
              }`}
            >
              <div className="text-[10px] font-extrabold leading-tight">{p.label}</div>
              <div className="text-[10px] font-bold mono-readout leading-tight mt-0.5">
                {p.detail}
              </div>
            </button>
          );
        })}
      </div>

      <form onSubmit={handleLaunch} className="space-y-4">
        <div className="grid grid-cols-2 gap-3">
          <NumberStepper
            id={workInputId}
            label={t.workSeconds}
            value={workSeconds}
            min={5}
            max={600}
            step={5}
            locale={locale}
            onChange={setWorkSeconds}
          />
          <NumberStepper
            id={restInputId}
            label={t.restSeconds}
            value={restSeconds}
            min={0}
            max={600}
            step={5}
            locale={locale}
            onChange={setRestSeconds}
          />
          <NumberStepper
            id={roundsInputId}
            label={t.rounds}
            value={rounds}
            min={1}
            max={50}
            step={1}
            locale={locale}
            onChange={setRounds}
          />
          <NumberStepper
            id={prepInputId}
            label={t.prepareSeconds}
            value={prepareSeconds}
            min={0}
            max={60}
            step={5}
            locale={locale}
            onChange={setPrepareSeconds}
          />
        </div>

        {/* Live Total Duration Estimate */}
        <div
          data-testid="quick-timer-total"
          className="surface-elevated rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs"
        >
          <span className="text-muted-token font-semibold inline-flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-[var(--brand-accent)]" aria-hidden="true" />
            <span>{t.totalEstimate}</span>
          </span>
          <strong className="font-black mono-readout text-[var(--brand-accent)] text-sm">
            {formatHumanDuration(previewSummary.totalSeconds, locale)}
          </strong>
        </div>

        <div className="flex items-center justify-end gap-2 pt-0.5">
          <button
            type="button"
            onClick={onClose}
            className="surface-elevated px-3.5 py-2 rounded-lg text-xs font-semibold cursor-pointer"
          >
            {t.cancel}
          </button>
          <button
            type="submit"
            data-testid="quick-timer-launch"
            className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold px-4 py-2 rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
            <span>{t.launch}</span>
          </button>
        </div>
      </form>
    </dialog>
  );
};
