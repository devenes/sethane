import React, { useId, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CalendarDays, Plus } from 'lucide-react';
import { ExerciseDetailModal } from '../../components/common/ExerciseDetailModal';
import { WorkoutCard } from '../../components/common/WorkoutCard';
import { getExerciseById } from '../../data/exercises/catalog';
import { soundService } from '../../services/audio/sound-service';
import { useSettingsStore } from '../../stores/settings-store';
import { useWorkoutStore } from '../../stores/workout-store';
import type { Exercise, WorkoutPlan } from '../../types';
import { useLightDismissDialog } from '../../utils/dialog';
import { UI_STRINGS } from '../../utils/i18n';

type ProgramFilter = 'all' | 'bodyweight' | 'dumbbell' | 'low-impact';

function matchesProgramFilter(workout: WorkoutPlan, filter: ProgramFilter): boolean {
  if (filter === 'all') return true;
  const usesDumbbell = workout.exercises.some((item) =>
    getExerciseById(item.exerciseId)?.equipment.includes('dumbbells')
  );
  if (filter === 'dumbbell') return usesDumbbell;
  if (filter === 'bodyweight') return !usesDumbbell;
  if (filter === 'low-impact') return workout.id.includes('low-impact');
  return true;
}

export const WorkoutsPage: React.FC = () => {
  const navigate = useNavigate();
  const locale = useSettingsStore((s) => s.locale);
  const presets = useWorkoutStore((s) => s.presets);
  const customWorkouts = useWorkoutStore((s) => s.customWorkouts);
  const selectWorkoutForPlayer = useWorkoutStore((s) => s.selectWorkoutForPlayer);
  const setEditingWorkout = useWorkoutStore((s) => s.setEditingWorkout);
  const duplicateWorkout = useWorkoutStore((s) => s.duplicateWorkout);
  const deleteCustomWorkout = useWorkoutStore((s) => s.deleteCustomWorkout);

  const [programFilter, setProgramFilter] = useState<ProgramFilter>('all');
  const [pendingDelete, setPendingDelete] = useState<WorkoutPlan | null>(null);
  const [inspectedExercise, setInspectedExercise] = useState<Exercise | null>(null);
  const confirmDialogRef = useRef<HTMLDialogElement>(null);
  const confirmTitleId = useId();

  const t = UI_STRINGS[locale].workoutsPage;
  const td = UI_STRINGS[locale].dashboard;
  const tn = UI_STRINGS[locale].nav;

  useLightDismissDialog(confirmDialogRef, Boolean(pendingDelete));

  const filteredPresets = useMemo(
    () => presets.filter((w) => matchesProgramFilter(w, programFilter)),
    [presets, programFilter]
  );

  const handleStart = (workout: WorkoutPlan) => {
    soundService.unlock();
    selectWorkoutForPlayer(workout);
    navigate('/player');
  };

  const handleEdit = (workout: WorkoutPlan) => {
    setEditingWorkout(workout);
    navigate('/builder');
  };

  const handleConfirmDelete = async () => {
    if (!pendingDelete) return;
    await deleteCustomWorkout(pendingDelete.id);
    setPendingDelete(null);
  };

  const filterOptions: Array<{ id: ProgramFilter; label: string }> = [
    { id: 'all', label: t.filterAll },
    { id: 'bodyweight', label: t.filterBodyweight },
    { id: 'dumbbell', label: t.filterDumbbell },
    { id: 'low-impact', label: t.filterLowImpact },
  ];

  return (
    <div className="space-y-6">
      {/* Compact Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-baseline gap-2.5">
          <h1 className="text-xl sm:text-2xl font-black m-0">{t.title}</h1>
          <span className="text-xs mono-readout text-muted-token">
            {filteredPresets.length + customWorkouts.length}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/weekly"
            className="surface-card hover:border-[var(--brand-accent)] font-bold px-3 py-2 rounded-lg text-xs no-underline inline-flex items-center gap-1.5 transition-colors"
          >
            <CalendarDays className="w-3.5 h-3.5 text-[var(--brand-accent)]" aria-hidden="true" />
            <span>{tn.weekly}</span>
          </Link>

          <button
            type="button"
            onClick={() => {
              setEditingWorkout(null);
              navigate('/builder');
            }}
            className="bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold px-4 py-2 rounded-lg text-xs inline-flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{td.createCustomBtn}</span>
          </button>
        </div>
      </div>

      {/* Custom Workouts Section */}
      {customWorkouts.length > 0 && (
        <section className="space-y-2.5">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-muted-token m-0">
            {t.customHeading} ({customWorkouts.length})
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {customWorkouts.map((workout) => (
              <WorkoutCard
                key={workout.id}
                testId={`custom-workout-card-${workout.id}`}
                workout={workout}
                locale={locale}
                onStart={handleStart}
                onEdit={handleEdit}
                onDuplicate={(w) => void duplicateWorkout(w)}
                onDelete={(w) => setPendingDelete(w)}
                onInspectExercise={(ex) => setInspectedExercise(ex)}
              />
            ))}
          </div>
        </section>
      )}

      {/* Preset Workouts Section with 1-Tap Category Filter */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xs font-extrabold uppercase tracking-wider text-muted-token m-0">
            {t.presetsHeading} ({filteredPresets.length})
          </h2>

          <div role="search" className="flex flex-wrap gap-1" aria-label={t.presetsHeading}>
            {filterOptions.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setProgramFilter(opt.id)}
                aria-pressed={programFilter === opt.id}
                data-testid={`workouts-filter-${opt.id}`}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  programFilter === opt.id
                    ? 'bg-emerald-500 text-slate-950'
                    : 'surface-elevated text-muted-token hover:text-[var(--text-primary)]'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {filteredPresets.length === 0 ? (
          <div className="surface-card rounded-xl p-6 text-center space-y-2">
            <p className="text-xs text-muted-token font-semibold m-0">{t.noMatchingPrograms}</p>
            <button
              type="button"
              onClick={() => setProgramFilter('all')}
              className="surface-elevated hover:border-[var(--brand-accent)] px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer"
            >
              {t.filterAll}
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredPresets.map((workout) => (
              <WorkoutCard
                key={workout.id}
                workout={workout}
                locale={locale}
                onStart={handleStart}
                onInspectExercise={(ex) => setInspectedExercise(ex)}
              />
            ))}
          </div>
        )}
      </section>

      <ExerciseDetailModal
        exercise={inspectedExercise}
        locale={locale}
        onClose={() => setInspectedExercise(null)}
        onTrainSingle={(ex) => {
          soundService.unlock();
          setInspectedExercise(null);
          selectWorkoutForPlayer({
            id: `single-${ex.id}-${Date.now()}`,
            name: `${ex.name[locale]} (3×)`,
            prepareSeconds: 5,
            warmupSeconds: 0,
            rounds: 3,
            restBetweenRounds: ex.defaultRestSeconds,
            cooldownSeconds: 0,
            exercises: [
              {
                exerciseId: ex.id,
                workSeconds: ex.defaultWorkSeconds,
                restSeconds: 0,
              },
            ],
          });
          navigate('/player');
        }}
      />

      {/* Light-Dismissable Native Confirm Delete Dialog */}
      <dialog
        ref={confirmDialogRef}
        {...({ closedby: 'any' } as Record<string, unknown>)}
        aria-labelledby={confirmTitleId}
        onClose={() => setPendingDelete(null)}
        className="surface-card rounded-xl p-5 max-w-sm w-[calc(100%-2rem)] m-auto shadow-2xl"
      >
        <div className="space-y-3.5">
          <h2 id={confirmTitleId} className="text-base font-extrabold m-0">
            {t.confirmDeleteTitle}
          </h2>
          <p className="text-xs text-muted-token m-0">
            {t.confirmDeleteBody} ({pendingDelete?.name})
          </p>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setPendingDelete(null)}
              autoFocus
              className="surface-elevated px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer"
            >
              {t.cancelBtn}
            </button>
            <button
              type="button"
              onClick={() => void handleConfirmDelete()}
              className="bg-rose-500 hover:bg-rose-400 text-white font-bold px-3.5 py-2 rounded-lg text-xs cursor-pointer"
            >
              {t.confirmDeleteBtn}
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
};
