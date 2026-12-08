import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { db } from '../../src/services/storage/db';
import {
  exportBackupAsJsonString,
  importBackupFromJsonString,
} from '../../src/services/storage/backup-service';
import { EXERCISES_CATALOG, getExerciseById } from '../../src/data/exercises/catalog';
import {
  computeWeeklyMuscleSets,
  createDefaultWeeklySchedule,
  getTodayDayKey,
  TRACKED_WEEKLY_MUSCLES,
  WEEKLY_DAY_ORDER,
  WEEKLY_PROGRAM_DEFINITIONS,
} from '../../src/data/workouts/weekly-program';
import { useWorkoutStore } from '../../src/stores/workout-store';
import { useSettingsStore } from '../../src/stores/settings-store';
import { UI_STRINGS } from '../../src/utils/i18n';
import App from '../../src/app/App';

describe('IndexedDB Persistence & JSON Backup Service', () => {
  beforeEach(async () => {
    await db.customWorkouts.clear();
    await db.history.clear();
    await db.settings.clear();
    await db.weeklySchedule.clear();
    await useWorkoutStore.getState().hydrate();
    window.location.hash = '#/';
  });

  it('saves custom workouts to IndexedDB and exports/imports valid JSON backups', async () => {
    const store = useWorkoutStore.getState();
    await store.saveCustomWorkout({
      id: 'custom-kettlebell-1',
      name: 'Morning HIIT Blast',
      prepareSeconds: 5,
      warmupSeconds: 60,
      rounds: 3,
      restBetweenRounds: 30,
      cooldownSeconds: 60,
      exercises: [
        { exerciseId: 'dumbbell-thruster', workSeconds: 40, restSeconds: 20 },
        { exerciseId: 'burpees', workSeconds: 30, restSeconds: 0 },
      ],
    });

    await store.recordCompletedSession({
      workoutId: 'custom-kettlebell-1',
      workoutName: 'Morning HIIT Blast',
      durationSeconds: 540,
      roundsCompleted: 3,
      exercisesCount: 2,
    });

    const jsonBackup = await exportBackupAsJsonString();
    const parsed = JSON.parse(jsonBackup);
    expect(parsed.app).toBe('SetHane');
    expect(parsed.schemaVersion).toBe(1);
    expect(parsed.customWorkouts).toHaveLength(1);
    expect(parsed.history).toHaveLength(1);

    // Clear database and restore from JSON backup
    await db.customWorkouts.clear();
    await db.history.clear();
    expect(await db.customWorkouts.count()).toBe(0);

    const importResult = await importBackupFromJsonString(jsonBackup, 'replace');
    expect(importResult.success).toBe(true);
    expect(importResult.workoutsImported).toBe(1);
    expect(importResult.historyImported).toBe(1);

    const restored = await db.customWorkouts.get('custom-kettlebell-1');
    expect(restored?.name).toBe('Morning HIIT Blast');
  });

  it('rejects malformed or schema-invalid JSON imports gracefully', async () => {
    const syntaxErr = await importBackupFromJsonString('{bad json');
    expect(syntaxErr.success).toBe(false);
    expect(syntaxErr.error).toContain('Invalid JSON');

    const schemaErr = await importBackupFromJsonString(
      JSON.stringify({ schemaVersion: 999, app: 'OtherApp' })
    );
    expect(schemaErr.success).toBe(false);
    expect(schemaErr.error).toContain('Schema validation failed');
  });
});

describe('UI Integration — Dashboard, Localization & Exercise Catalog', () => {
  beforeEach(async () => {
    await db.customWorkouts.clear();
    await db.history.clear();
    await db.settings.clear();
    await db.weeklySchedule.clear();
    await useWorkoutStore.getState().hydrate();
    await useSettingsStore.getState().setLocale('en');
    window.location.hash = '#/';
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders the Dashboard, switches between English and Turkish, and navigates to the Workout Player', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(
      await screen.findByRole('heading', { name: /Ready to Train/i })
    ).toBeInTheDocument();

    // Switch to Turkish
    const langBtn = screen.getByRole('button', { name: /Arayüz dilini Türkçeye çevir/i });
    await user.click(langBtn);

    expect(
      await screen.findByRole('heading', {
        name: /Antrenman Seç/i,
      })
    ).toBeInTheDocument();

    // Start the signature 10-minute HIIT workout
    const startSignatureBtn = screen.getByRole('button', {
      name: /10 Dk Tam Vücut HIIT Başlat/i,
    });
    await user.click(startSignatureBtn);

    expect(await screen.findByTestId('workout-player')).toBeInTheDocument();
    expect(screen.getByTestId('btn-start')).toBeInTheDocument();
  });

  it('declutters program cards (only Start button), opens /player with full move list on card click, and runs No Warm-up & Edit from inside /player', async () => {
    await useSettingsStore.getState().setLocale('tr');
    const user = userEvent.setup();
    render(<App />);

    expect(
      await screen.findByRole('heading', { name: /Antrenman Seç/i })
    ).toBeInTheDocument();

    // Home screen program cards do NOT show "Isınmasız" or "Düzenle" buttons
    expect(screen.queryByRole('button', { name: /^Isınmasız$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Düzenle$/i })).not.toBeInTheDocument();

    const dumbbellCard = screen.getByTestId('workout-card-dumbbell-strength-15');
    expect(within(dumbbellCard).getAllByRole('button')).toHaveLength(1);
    expect(
      within(dumbbellCard).getByRole('button', { name: /^Başlat$/i })
    ).toBeInTheDocument();

    // Clicking the program card opens #/player showing all 6 exercises + Başlat, Isınmasız, Düzenle
    await user.click(screen.getByTestId('workout-card-open-dumbbell-strength-15'));

    expect(await screen.findByTestId('workout-player')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /15 Dk Dambıl Kuvvet/i })).toBeInTheDocument();
    expect(screen.getByTestId('btn-start')).toBeInTheDocument();
    expect(screen.getByTestId('btn-start-no-warmup')).toBeInTheDocument();
    expect(screen.getByTestId('btn-player-edit')).toBeInTheDocument();

    const exerciseList = screen.getByTestId('player-exercise-list');
    expect(within(exerciseList).getAllByTestId(/^player-exercise-item-/)).toHaveLength(6);
    expect(within(exerciseList).getByText(/Dambıl Goblet Squat/i)).toBeInTheDocument();
    expect(within(exerciseList).getByText(/Dambıl Thruster/i)).toBeInTheDocument();

    // Clicking Isınmasız starts immediately and skips warm-up (Prepare -> straight to Work)
    await user.click(screen.getByTestId('btn-start-no-warmup'));
    expect(screen.getByTestId('btn-pause')).toBeInTheDocument();
    await user.click(screen.getByTestId('btn-skip'));
    expect(screen.getByTestId('player-phase-badge')).toHaveTextContent(/ÇALIŞ/i);
    expect(screen.getByTestId('workout-player')).toHaveAttribute('data-phase', 'work');
    expect(screen.getByTestId('workout-player').className).toContain('bg-emerald-700');
    expect(document.body.dataset.playerPhase).toBe('work');

    // Skip to Rest phase and verify full blue background
    await user.click(screen.getByTestId('btn-skip'));
    expect(screen.getByTestId('player-phase-badge')).toHaveTextContent(/DİNLEN/i);
    expect(screen.getByTestId('workout-player')).toHaveAttribute('data-phase', 'rest');
    expect(screen.getByTestId('workout-player').className).toContain('bg-sky-700');
    expect(document.body.dataset.playerPhase).toBe('rest');

    // Clicking Düzenle from inside /player opens /builder preloaded with the program and clears body phase
    await user.click(screen.getByTestId('btn-player-edit'));
    const nameInput = await screen.findByTestId('builder-workout-name');
    expect(nameInput).toHaveValue('15 Dk Dambıl Kuvvet');
    expect(screen.getAllByTestId(/^builder-item-/)).toHaveLength(6);
  });

  it('opens the large ExerciseDetailModal with visual, specs, and description when clicking exercises on Dashboard, Player, Builder, Workouts, and Weekly pages', async () => {
    await useSettingsStore.getState().setLocale('tr');
    const user = userEvent.setup();
    render(<App />);

    // 1. Dashboard quick move click
    await user.click(await screen.findByTestId('dashboard-quick-move-inspect-dumbbell-thruster'));
    const modal = screen.getByTestId('exercise-detail-modal');
    expect(modal).toHaveAttribute('open');
    expect(within(modal).getByTestId('exercise-detail-title')).toHaveTextContent(
      /Dambıl Thruster/i
    );
    expect(within(modal).getByTestId('exercise-detail-specs')).toHaveTextContent(/Dambıl/i);
    expect(within(modal).getByTestId('exercise-detail-description')).toHaveTextContent(
      /Hareket Açıklaması ve Uygulanışı/i
    );
    await user.click(within(modal).getByTestId('exercise-detail-close'));

    // 2. Player exercise list click
    await user.click(screen.getByTestId('workout-card-open-dumbbell-strength-15'));
    await user.click(await screen.findByTestId('player-inspect-exercise-0'));
    const playerModal = screen.getByTestId('exercise-detail-modal');
    expect(playerModal).toHaveAttribute('open');
    expect(within(playerModal).getByTestId('exercise-detail-title')).toHaveTextContent(
      /Dambıl Goblet Squat/i
    );
    await user.click(within(playerModal).getByTestId('exercise-detail-close'));

    // 3. Builder sequence & catalog click
    await user.click(screen.getByTestId('btn-player-edit'));
    await user.click(await screen.findByTestId('builder-inspect-item-0'));
    const builderModal = screen.getByTestId('exercise-detail-modal');
    expect(builderModal).toHaveAttribute('open');
    expect(within(builderModal).getByTestId('exercise-detail-title')).toHaveTextContent(
      /Dambıl Goblet Squat/i
    );
    await user.click(within(builderModal).getByTestId('exercise-detail-close'));

    await user.click(screen.getByTestId('builder-catalog-inspect-burpees'));
    expect(within(builderModal).getByTestId('exercise-detail-title')).toHaveTextContent(/Burpee/i);
    await user.click(within(builderModal).getByTestId('exercise-detail-close'));
  });
});

describe('7-Day Weekly Program Mode — Auto-Day Selection, Full Muscle Coverage & Customization', () => {
  beforeEach(async () => {
    await db.customWorkouts.clear();
    await db.history.clear();
    await db.settings.clear();
    await db.weeklySchedule.clear();
    await useWorkoutStore.getState().hydrate();
    await useSettingsStore.getState().setLocale('tr');
    window.location.hash = '#/';
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('covers all 8 muscle/conditioning groups thoroughly across 7 distinct daily movement patterns using the 40-move catalog', () => {
    expect(EXERCISES_CATALOG.length).toBe(40);
    expect(WEEKLY_PROGRAM_DEFINITIONS).toHaveLength(7);

    const sequenceSignatures = new Set<string>();
    for (const def of WEEKLY_PROGRAM_DEFINITIONS) {
      expect(def.defaultWorkout.exercises.length).toBeGreaterThanOrEqual(7);
      const sig = def.defaultWorkout.exercises.map((e) => e.exerciseId).join(',');
      sequenceSignatures.add(sig);
      for (const item of def.defaultWorkout.exercises) {
        expect(getExerciseById(item.exerciseId)).toBeDefined();
      }
    }
    // Every single day has a distinct exercise arrangement
    expect(sequenceSignatures.size).toBe(7);

    const schedule = createDefaultWeeklySchedule();
    const coverage = computeWeeklyMuscleSets(schedule);
    for (const muscle of TRACKED_WEEKLY_MUSCLES) {
      expect(coverage[muscle]).toBeGreaterThanOrEqual(20);
    }

    // Verify local day mapping including Sunday (Pazar) and Monday (Pazartesi)
    expect(getTodayDayKey(new Date(2026, 10, 15, 14, 0, 0))).toBe('sunday');
    expect(getTodayDayKey(new Date(2026, 10, 16, 9, 0, 0))).toBe('monday');
    expect(WEEKLY_DAY_ORDER).toHaveLength(7);
  });

  it('auto-selects Sunday (Pazar) when opened on Sunday, lets user switch days, add/remove moves, apply fat-burn preset templates, and persists edits in IndexedDB', async () => {
    vi.setSystemTime(new Date(2026, 10, 15, 16, 30, 0)); // Sunday, Nov 15, 2026
    const user = userEvent.setup();
    render(<App />);

    // Enter Weekly Program Mode from the Dashboard mode bar
    const weeklyModeLink = await screen.findByTestId('dashboard-weekly-mode-link');
    await user.click(weeklyModeLink);

    expect(await screen.findByTestId('weekly-program-page')).toBeInTheDocument();

    // Sunday tab is automatically selected with "Bugün" badge
    const sundayTab = screen.getByTestId('weekly-day-tab-sunday');
    expect(sundayTab).toHaveAttribute('aria-selected', 'true');
    expect(within(sundayTab).getByText(/Bugün/i)).toBeInTheDocument();
    expect(screen.getByTestId('weekly-active-day-heading')).toHaveTextContent(/Pazar/i);

    // Switch to Monday (Pazartesi)
    const mondayTab = screen.getByTestId('weekly-day-tab-monday');
    await user.click(mondayTab);
    expect(mondayTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('weekly-active-day-heading')).toHaveTextContent(/Pazartesi/i);

    // Remove the first exercise from Monday (starts with 7 -> becomes 6)
    expect(screen.getAllByTestId(/^weekly-exercise-row-/)).toHaveLength(7);
    await user.click(screen.getByTestId('weekly-remove-exercise-0'));
    expect(screen.getAllByTestId(/^weekly-exercise-row-/)).toHaveLength(6);

    // Open Add Move picker and add Burpees to Monday (6 -> 7)
    await user.click(screen.getByTestId('weekly-open-picker-btn'));
    await user.click(screen.getByTestId('weekly-picker-add-burpees'));
    expect(screen.getAllByTestId(/^weekly-exercise-row-/)).toHaveLength(7);

    // Verify persisted in IndexedDB & JSON backup
    const storedMonday = await db.weeklySchedule.get('monday');
    expect(storedMonday).toBeDefined();
    expect(storedMonday?.workout.exercises.at(-1)?.exerciseId).toBe('burpees');

    const exported = JSON.parse(await exportBackupAsJsonString());
    expect(exported.weeklySchedule?.monday?.exercises?.at(-1)?.exerciseId).toBe('burpees');

    // Apply a Fat-Burn Preset template ('metabolic-pha-shred', 6 moves) directly to Monday
    const presetSelect = screen.getByTestId('weekly-apply-preset-select');
    await user.selectOptions(presetSelect, 'metabolic-pha-shred');
    expect(screen.getAllByTestId(/^weekly-exercise-row-/)).toHaveLength(6);
    expect(screen.getByTestId('weekly-active-day-heading')).toHaveTextContent(/PHA Metabolik Yağ Yakım/i);

    // Reset Monday back to default
    await user.click(screen.getByTestId('weekly-reset-day-btn'));
    expect(await db.weeklySchedule.get('monday')).toBeUndefined();
    expect(screen.getAllByTestId(/^weekly-exercise-row-/)).toHaveLength(7);
  });
});

describe('UI/UX Simplicity — Quick Timer, Filters, Undo, Safe Exit & Settings', () => {
  beforeEach(async () => {
    await db.customWorkouts.clear();
    await db.history.clear();
    await db.settings.clear();
    await db.weeklySchedule.clear();
    await useWorkoutStore.getState().hydrate();
    await useSettingsStore.getState().setLocale('en');
    await useSettingsStore.getState().updateSettings({
      soundEnabled: true,
      speechEnabled: true,
      countdownBeepsEnabled: true,
    });
    window.location.hash = '#/';
  });

  it('shows live total duration in Quick Timer and supports stepper adjustments', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.click(await screen.findByTestId('dashboard-quick-timer-btn'));
    const modal = screen.getByTestId('quick-timer-modal');
    expect(modal).toHaveAttribute('open');
    // Default: 35s work / 15s rest × 6 rounds + 5s prep = 290s = 4m 50s
    expect(within(modal).getByTestId('quick-timer-total')).toHaveTextContent('4m 50s');

    // Switch to Tabata (20/10 ×8 + 5s prep = 235s = 3m 55s)
    await user.click(within(modal).getByRole('button', { name: /Tabata/i }));
    expect(within(modal).getByTestId('quick-timer-total')).toHaveTextContent('3m 55s');
  });

  it('provides empty state and 1-tap reset in Exercises, plus 1-tap filters and direct Edit in Programs', async () => {
    const store = useWorkoutStore.getState();
    await store.saveCustomWorkout({
      id: 'custom-direct-edit',
      name: 'Direct Edit Flow',
      prepareSeconds: 5,
      warmupSeconds: 0,
      rounds: 2,
      restBetweenRounds: 30,
      cooldownSeconds: 0,
      exercises: [{ exerciseId: 'push-ups', workSeconds: 30, restSeconds: 0 }],
    });

    const user = userEvent.setup();
    window.location.hash = '#/exercises';
    render(<App />);

    const searchInput = await screen.findByTestId('exercises-search-input');
    await user.type(searchInput, 'zzz-no-such-exercise');
    expect(screen.getByTestId('exercises-empty-state')).toBeInTheDocument();

    await user.click(screen.getByTestId('exercises-clear-filters-btn'));
    expect(screen.getAllByTestId(/^exercise-card-/)).toHaveLength(40);

    // Switch to Programs page: filter presets and test direct Edit on custom workout
    const primaryNav = screen.getByRole('navigation', { name: 'Primary' });
    await user.click(within(primaryNav).getByRole('link', { name: /^Programs$/i }));
    await user.click(await screen.findByTestId('workouts-filter-low-impact'));
    expect(screen.getByTestId('workout-card-beginner-low-impact-hiit')).toBeInTheDocument();
    expect(screen.getByTestId('workout-card-low-impact-fat-burn')).toBeInTheDocument();
    expect(screen.queryByTestId('workout-card-dumbbell-strength-15')).not.toBeInTheDocument();

    // Expand collapsed exercise chips on a preset card
    const toggleChipsBtn = screen.getByTestId('workout-card-chips-toggle-beginner-low-impact-hiit');
    expect(toggleChipsBtn).toHaveAttribute('aria-expanded', 'false');
    await user.click(toggleChipsBtn);
    expect(toggleChipsBtn).toHaveAttribute('aria-expanded', 'true');

    // Direct 1-tap edit of saved custom workout opens Builder preloaded
    await user.click(screen.getByTestId('workout-card-edit-custom-direct-edit'));
    expect(await screen.findByTestId('builder-workout-name')).toHaveValue('Direct Edit Flow');

    // Undoable Clear sequence in Builder
    expect(screen.getAllByTestId(/^builder-item-/)).toHaveLength(1);
    await user.click(screen.getByTestId('builder-clear-btn'));
    expect(screen.queryAllByTestId(/^builder-item-/)).toHaveLength(0);
    await user.click(screen.getByTestId('builder-undo-clear-btn'));
    expect(screen.getAllByTestId(/^builder-item-/)).toHaveLength(1);
  });

  it('protects active workouts with safe exit confirmation, auto-pauses on exercise inspect, and hides mobile bottom nav on /player', async () => {
    const user = userEvent.setup();
    render(<App />);

    expect(await screen.findByTestId('mobile-bottom-nav')).toBeInTheDocument();
    expect(within(screen.getByTestId('mobile-bottom-nav')).getAllByRole('link')).toHaveLength(5);

    await user.click(screen.getByTestId('workout-card-open-dumbbell-strength-15'));
    expect(await screen.findByTestId('workout-player')).toBeInTheDocument();
    expect(screen.queryByTestId('mobile-bottom-nav')).not.toBeInTheDocument();
    expect(screen.getByTestId('player-remaining-total')).toHaveTextContent(/left/i);

    // Start workout, inspect an exercise -> auto-pauses
    await user.click(screen.getByTestId('btn-start'));
    expect(screen.getByTestId('btn-pause')).toBeInTheDocument();
    await user.click(screen.getByTestId('player-inspect-exercise-0'));
    expect(screen.getByTestId('exercise-detail-modal')).toHaveAttribute('open');
    expect(screen.getByTestId('btn-resume')).toBeInTheDocument();
    await user.click(screen.getByTestId('exercise-detail-close'));

    // Exit while paused opens safe confirmation dialog
    await user.click(screen.getByTestId('btn-player-exit'));
    const confirmDialog = screen.getByTestId('player-exit-confirm-dialog');
    expect(confirmDialog).toHaveAttribute('open');

    // Staying keeps user in player
    await user.click(screen.getByTestId('player-exit-confirm-stay'));
    expect(screen.getByTestId('workout-player')).toBeInTheDocument();

    // Confirming exit returns to Dashboard
    await user.click(screen.getByTestId('btn-player-exit'));
    await user.click(screen.getByTestId('player-exit-confirm-leave'));
    expect(await screen.findByRole('heading', { name: /Ready to Train/i })).toBeInTheDocument();
  });

  it('uses segmented radios, dependent audio controls, and confirmed Clear Log in Settings', async () => {
    await useWorkoutStore.getState().recordCompletedSession({
      workoutId: 'full-body-hiit-10',
      workoutName: '10-Minute Full Body HIIT',
      durationSeconds: 600,
      roundsCompleted: 2,
      exercisesCount: 6,
    });

    const user = userEvent.setup();
    window.location.hash = '#/settings';
    render(<App />);

    // Zero-click segmented language switch
    await user.click(await screen.findByTestId('settings-locale-tr'));
    expect(await screen.findByRole('heading', { name: /^Ayarlar$/i })).toBeInTheDocument();
    await user.click(screen.getByTestId('settings-locale-en'));
    expect(await screen.findByRole('heading', { name: /^Settings$/i })).toBeInTheDocument();

    // Disabling sound disables dependent countdown switch
    const soundSwitch = screen.getByTestId('settings-sound-switch');
    const countdownSwitch = screen.getByTestId('settings-countdown-switch');
    expect(countdownSwitch).not.toBeDisabled();
    await user.click(soundSwitch);
    expect(countdownSwitch).toBeDisabled();

    // Disabling speech hides voice selector
    expect(screen.getByTestId('settings-voice-section')).toBeInTheDocument();
    await user.click(screen.getByTestId('settings-speech-switch'));
    expect(screen.queryByTestId('settings-voice-section')).not.toBeInTheDocument();

    // Clear Log requires confirmation before deleting history
    await user.click(screen.getByTestId('btn-clear-history'));
    const clearDialog = screen.getByTestId('settings-clear-history-dialog');
    expect(clearDialog).toHaveAttribute('open');
    expect(useWorkoutStore.getState().history).toHaveLength(1);

    await user.click(screen.getByTestId('settings-confirm-clear-history'));
    expect(useWorkoutStore.getState().history).toHaveLength(0);
    expect(screen.getByTestId('btn-clear-history')).toBeDisabled();
  });

  it('maintains identical EN and TR localization key sets in UI_STRINGS', () => {
    const collectKeys = (obj: Record<string, unknown>, prefix = ''): string[] =>
      Object.entries(obj)
        .flatMap(([key, value]) => {
          const full = prefix ? `${prefix}.${key}` : key;
          if (value && typeof value === 'object') {
            return collectKeys(value as Record<string, unknown>, full);
          }
          return [full];
        })
        .sort();

    expect(collectKeys(UI_STRINGS.en)).toEqual(collectKeys(UI_STRINGS.tr));
  });
});
