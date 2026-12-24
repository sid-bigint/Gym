import { endOfMonth, endOfWeek, format, startOfMonth, startOfWeek, subDays } from 'date-fns';
import { create } from 'zustand';
import { CloudSyncService } from '../services/cloudSyncService';
import { ActiveSet, ActiveWorkoutSession, Exercise, Routine, WorkoutLog, WorkoutStreak } from '../types';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { doseFor } from '../engine/planner';
import { Effort, NextSets, nextSets, rpeOf } from '../engine/effort';
import { profileOf } from '../engine/profile';
import { adviseLoad, LoadAdvice } from '../engine/progression';
import RoutineRepository, { RoutineExerciseInput } from '../repositories/RoutineRepository';
import { loadPastSessions } from '../services/trainingHistory';
import { useTrainingPrefs } from './useTrainingPrefs';
import WorkoutSessionRepository from '../repositories/WorkoutSessionRepository';

const DEFAULT_STREAK: WorkoutStreak = {
    current: 0,
    longest: 0,
    workoutsThisWeek: 0,
    workoutsThisMonth: 0,
    lastWorkoutDate: null,
    activeDays: [],
    todayCompleted: false,
};

function toDayKey(dateInput: string | Date) {
    return format(new Date(dateInput), 'yyyy-MM-dd');
}

function buildStreakStats(dates: string[], streakShields: number = 0): WorkoutStreak {
    if (dates.length === 0) {
        return DEFAULT_STREAK;
    }

    const uniqueDays = Array.from(new Set(dates.map(toDayKey))).sort((a, b) => b.localeCompare(a));
    const today = new Date();
    const todayKey = toDayKey(today);
    const parsedDays = uniqueDays.map((day) => new Date(`${day}T00:00:00`));
    const lastWorkoutDate = uniqueDays[0];
    const todayCompleted = uniqueDays.includes(todayKey);

    let current = 0;
    let shieldsRemaining = streakShields;
    let checkDate = new Date();
    if (!todayCompleted) {
        checkDate = subDays(new Date(), 1);
    }

    while (true) {
        const checkKey = toDayKey(checkDate);
        if (uniqueDays.includes(checkKey)) {
            current++;
            checkDate = subDays(checkDate, 1);
        } else if (shieldsRemaining > 0 && current > 0) {
            shieldsRemaining--;
            current++;
            checkDate = subDays(checkDate, 1);
        } else {
            break;
        }
    }

    let longest = 0;
    let running = 0;
    const weekStart = startOfWeek(today);
    const weekEnd = endOfWeek(today);
    const monthStart = startOfMonth(today);
    const monthEnd = endOfMonth(today);

    if (parsedDays.length > 0) {
        let iterDate = parsedDays[parsedDays.length - 1];
        const maxDate = new Date();
        while (iterDate <= maxDate) {
            const iterKey = toDayKey(iterDate);
            if (uniqueDays.includes(iterKey)) {
                running++;
                longest = Math.max(longest, running);
            } else {
                running = 0;
            }
            iterDate = new Date(iterDate.getTime() + 86400000);
        }
    }

    return {
        current,
        longest,
        workoutsThisWeek: parsedDays.filter((day) => day >= weekStart && day <= weekEnd).length,
        workoutsThisMonth: parsedDays.filter((day) => day >= monthStart && day <= monthEnd).length,
        lastWorkoutDate,
        activeDays: uniqueDays,
        todayCompleted,
    };
}

const ACTIVE_WORKOUT_KEY = '@active_workout';
let savingActiveWorkout = false;

interface ExercisePlan { exercise: Exercise; sets: number; reps: number; repsMax: number; restSeconds?: number; technique?: string | null }

/** Sets, reps and rest for an exercise that was added on the spot. */
export function planFor(exercise: Exercise): ExercisePlan {
    const { goal, level } = useTrainingPrefs.getState();
    if (profileOf(exercise).unit === 'min') {
        const minutes = useTrainingPrefs.getState().cardio || 10;
        return { exercise, sets: 1, reps: minutes, repsMax: minutes };
    }
    const dose = doseFor(exercise, profileOf(exercise).compound ? 'second' : 'small', goal, level);
    return { exercise, sets: 3, reps: dose.repsMin, repsMax: dose.repsMax, restSeconds: dose.restSeconds };
}

/** Fills in today's weights and reps from what was done before. */
async function prepareSets(plans: ExercisePlan[]): Promise<{ sets: ActiveSet[]; advice: Record<number, LoadAdvice> }> {
    const past = await loadPastSessions(plans.map(p => p.exercise.id)).catch(e => {
        console.error('Could not load earlier sets', e);
        return new Map() as Awaited<ReturnType<typeof loadPastSessions>>;
    });
    const sets: ActiveSet[] = [];
    const advice: Record<number, LoadAdvice> = {};
    for (const { exercise, sets: count, reps, repsMax, restSeconds, technique } of plans) {
        const history = past.get(exercise.id) ?? [];
        const today = adviseLoad(exercise, history, { sets: count, min: reps, max: repsMax });
        advice[exercise.id] = today;
        const before = history[0]?.sets ?? [];
        const top = Math.max(0, ...before.map(s => s.weight));
        for (let i = 0; i < count; i++) {
            const same = before[i];
            // Warm-ups and lighter build-up sets stay as they were; the advice is for the heavy sets.
            const buildUp = same && (same.type === 'Warmup' || same.weight < top * 0.9);
            sets.push({
                exerciseId: exercise.id,
                exerciseName: exercise.name,
                exerciseImage: exercise.images?.[0] || null,
                setNumber: i + 1,
                weight: buildUp ? String(same.weight) : today.weight === null ? '' : String(today.weight),
                reps: String(buildUp ? same.reps : today.reps),
                completed: false,
                type: same?.type === 'Warmup' ? 'Warmup' : 'Normal',
                repsMin: reps,
                repsMax,
                restSeconds,
                technique,
            });
        }
    }
    return { sets, advice };
}

interface RoutineAnalytics {
    lastPerformed: string;
    avgDuration: number;
}

interface WorkoutState {
    routines: Routine[];
    routineAnalytics: Record<string, RoutineAnalytics>;
    exercises: Exercise[];
    history: WorkoutLog[];
    streak: WorkoutStreak;
    isLoading: boolean;
    activeWorkout: ActiveWorkoutSession | null;

    loadRoutines: () => Promise<void>;
    loadExercises: () => Promise<void>;
    loadHistory: (limit?: number, offset?: number, append?: boolean) => Promise<void>;
    addExercise: (exercise: { name: string; muscleGroup: string; type?: string; instructions?: string[]; images?: string[] }) => Promise<Exercise>;
    createRoutine: (name: string, exercises: RoutineExerciseInput[], programId?: string) => Promise<void>;
    /** Saves all days of a program together: either every day is added or none. */
    createProgram: (programId: string, days: { name: string; exercises: RoutineExerciseInput[] }[]) => Promise<void>;
    updateRoutine: (id: number, name: string, exercises: RoutineExerciseInput[]) => Promise<void>;
    deleteRoutine: (id: number) => Promise<void>;
    togglePinRoutine: (id: number) => Promise<void>;
    deleteExercise: (id: number) => Promise<void>;

    saveWorkoutLog: (routineId: number | null, routineName: string, duration: number, notes: string, sets: any[], customDate?: Date) => Promise<number>;
    /** Refreshes history and streak, and hands out XP and badges. Runs after the workout is already stored. */
    afterWorkoutSaved: (minutes: number, volume: number) => Promise<void>;
    deleteWorkoutLog: (id: number) => Promise<void>;

    startWorkout: (routineId: number | null) => Promise<void>;
    /** Adds an exercise with a few sets, weights filled in from last time. */
    addActiveExercise: (exercise: Exercise) => Promise<void>;
    swapActiveExercise: (fromId: number, exercise: Exercise) => Promise<void>;
    removeActiveExercise: (exerciseId: number) => void;
    /** Brings back a workout that was running when Android closed the app, and keeps saving it from then on. */
    restoreActiveWorkout: () => Promise<void>;
    updateActiveSet: (index: number, field: 'weight' | 'reps' | 'type', value: string) => void;
    toggleActiveSet: (index: number) => void;
    /** Stores how hard a set was and adapts the open sets of the same exercise. */
    rateActiveSet: (index: number, effort: Effort) => NextSets | null;
    addActiveSet: (exerciseId: number, exerciseName: string) => void;
    removeActiveSet: (index: number) => void;
    finishActiveWorkout: (notes?: string) => Promise<number | null>;
    cancelActiveWorkout: () => void;
    getWorkoutHistory: (limit?: number, offset?: number) => Promise<any[]>;
    getExerciseHistory: (exerciseId: number) => Promise<any[]>;
    loadStreak: () => Promise<void>;
}

export const useWorkoutStore = create<WorkoutState>((set, get) => ({
    routines: [],
    routineAnalytics: {},
    exercises: [],
    history: [],
    streak: DEFAULT_STREAK,
    isLoading: false,
    activeWorkout: null,

    loadExercises: async () => {
        try {
            const exercises = await RoutineRepository.getExercises();
            set({ exercises });
        } catch (e) {
            console.error("Failed to load exercises", e);
        }
    },

    addExercise: async (exercise) => {
        try {
            const { useUserStore } = require('./useUserStore');
            const userId = useUserStore.getState().user?.id || null;
            const newEx = await RoutineRepository.insertExercise(exercise, userId);
            set(state => ({ exercises: [...state.exercises, newEx] }));
            CloudSyncService.scheduleBackup('exercise-created');
            return newEx;
        } catch (e) {
            console.error("Failed to add exercise", e);
            throw e;
        }
    },

    loadRoutines: async () => {
        set({ isLoading: true });
        try {
            const { useUserStore } = require('./useUserStore');
            const userId = useUserStore.getState().user?.id;
            if (!userId) {
                set({ routines: [], isLoading: false });
                return;
            }
            const { routines, analytics } = await RoutineRepository.getRoutinesWithExercises(userId);
            set({ routines, routineAnalytics: analytics });
        } catch (e) {
            console.error("Failed to load routines", e);
        } finally {
            set({ isLoading: false });
        }
    },

    createRoutine: async (name, exerciseList, programId) => {
        try {
            const { useUserStore } = require('./useUserStore');
            const userId = useUserStore.getState().user?.id;
            if (!userId) {
                throw new Error('No user profile yet');
            }
            await RoutineRepository.insertRoutine(
                String(name || 'New Routine'),
                exerciseList,
                programId || null,
                userId
            );
            await get().loadRoutines();
            CloudSyncService.scheduleBackup('routine-created');
        } catch (e) {
            console.error("Failed to create routine", e);
            throw e;
        }
    },

    createProgram: async (programId, days) => {
        const { useUserStore } = require('./useUserStore');
        const userId = useUserStore.getState().user?.id;
        if (!userId) throw new Error('No user profile yet');
        const added: number[] = [];
        try {
            for (const day of days) added.push(await RoutineRepository.insertRoutine(day.name, day.exercises, programId, userId));
        } catch (e) {
            for (const id of added) await RoutineRepository.removeRoutine(id).catch(() => {});
            throw e;
        }
        await get().loadRoutines();
        CloudSyncService.scheduleBackup('program-created');
    },

    updateRoutine: async (id, name, exerciseList) => {
        try {
            const safeId = parseInt(String(id), 10);
            if (isNaN(safeId)) {
                console.error("Invalid routine ID for update:", id);
                return;
            }
            await RoutineRepository.updateRoutine(safeId, String(name || 'Routine'), exerciseList);
            await get().loadRoutines();
            CloudSyncService.scheduleBackup('routine-updated');
        } catch (e) {
            console.error("Failed to update routine", e);
            throw e;
        }
    },

    deleteRoutine: async (id) => {
        const snapshot = get().routines;
        set(state => ({ routines: state.routines.filter(r => r.id !== id) }));
        try {
            await RoutineRepository.removeRoutine(Number(id));
            CloudSyncService.scheduleBackup('routine-deleted');
        } catch (e) {
            set({ routines: snapshot });
            console.error("Failed to delete routine", e);
            throw e;
        }
    },

    togglePinRoutine: async (id) => {
        const snapshot = get().routines;
        set(state => ({
            routines: state.routines.map(r => r.id === id ? { ...r, isPinned: !r.isPinned } : r),
        }));
        try {
            const routine = snapshot.find(r => r.id === id);
            if (!routine) return;
            await RoutineRepository.setPinned(id, !routine.isPinned);
        } catch (e) {
            set({ routines: snapshot });
            console.error("Failed to toggle pin on routine", e);
            throw e;
        }
    },

    deleteExercise: async (id) => {
        try {
            await RoutineRepository.removeExercise(Number(id));
            await get().loadExercises();
            CloudSyncService.scheduleBackup('exercise-deleted');
        } catch (e) {
            console.error("Failed to delete exercise", e);
            throw e;
        }
    },

    deleteWorkoutLog: async (id: number) => {
        const snapshot = get().history;
        set(state => ({ history: state.history.filter((h: any) => h.id !== id) }));
        try {
            await WorkoutSessionRepository.deleteSession(id);
            await get().loadStreak();
            CloudSyncService.scheduleBackup('workout-deleted');
        } catch (e) {
            set({ history: snapshot });
            console.error("Failed to delete workout log", e);
            throw e;
        }
    },

    saveWorkoutLog: async (routineId: number | null, routineName: string, duration: number, notes: string, sets: any[], customDate?: Date) => {
        try {
            const { useUserStore } = require('./useUserStore');
            const userStore = useUserStore.getState();
            const userId = userStore.user?.id || null;

            const safeDuration = Number(duration) || 0;
            const safeNotes = notes ? String(notes) : '';
            const safeDate = customDate ? customDate.toISOString() : new Date().toISOString();
            const safeName = routineName?.trim() || 'Quick Workout';

            const sessionId = await WorkoutSessionRepository.saveSession({
                name: safeName,
                durationSeconds: safeDuration,
                notes: safeNotes,
                date: safeDate,
                userId: userId || null,
                sets: sets
                    .filter(s => {
                        const eid = Number(s.exerciseId);
                        return eid && !isNaN(eid) && eid > 0;
                    })
                    .map(s => ({
                        exerciseId: Number(s.exerciseId),
                        exerciseName: s.exerciseName,
                        weight: isNaN(Number(s.weight)) ? 0 : Number(s.weight),
                        reps: isNaN(Number(s.reps)) ? 0 : Number(s.reps),
                        rpe: s.rpe ? Number(s.rpe) : null,
                        type: s.type || 'Normal',
                    })),
            });

            // The workout is stored now. Lists, streak and badges follow on their own, so none of them can keep the user waiting.
            const volume = sets.reduce((sum, x) => sum + (Number(x.weight) || 0) * (Number(x.reps) || 0), 0);
            get().afterWorkoutSaved(safeDuration / 60, volume).catch(e => console.warn('Could not update streak and badges', e));

            return sessionId;
        } catch (e) {
            console.error("Failed to save workout session", e);
            throw e;
        }
    },

    afterWorkoutSaved: async (minutes, volume) => {
        CloudSyncService.scheduleBackup('workout-saved');
        const history = await get().getWorkoutHistory(10);
        set({ history });
        await get().loadStreak();
        const { GamificationService } = require('../services/GamificationService');
        await GamificationService.evaluateWorkoutBadges({ duration: minutes, volume }, history.length);
    },

    startWorkout: async (routineId) => {
        const routine = routineId ? get().routines.find(r => r.id === routineId) : undefined;
        const plans = (routine?.exercises ?? []).map(re => ({
            exercise: re.exercise,
            sets: re.sets || 3,
            reps: re.reps || 10,
            repsMax: re.repsMax || re.reps || 10,
            restSeconds: re.restSeconds ?? undefined,
            technique: re.technique,
        }));
        const { sets, advice } = await prepareSets(plans);
        set({
            activeWorkout: {
                startTime: Date.now(),
                routineId,
                routineName: routine?.name ?? 'Quick Workout',
                activeSets: sets,
                isRunning: true,
                advice,
            },
        });
    },

    addActiveExercise: async (exercise) => {
        const present = get().activeWorkout?.activeSets.some(s => s.exerciseId === exercise.id);
        if (!get().activeWorkout || present) return;
        const { sets, advice } = await prepareSets([planFor(exercise)]);
        const { activeWorkout } = get();
        if (!activeWorkout || activeWorkout.activeSets.some(s => s.exerciseId === exercise.id)) return;
        set({
            activeWorkout: {
                ...activeWorkout,
                activeSets: [...activeWorkout.activeSets, ...sets],
                advice: { ...activeWorkout.advice, ...advice },
            },
        });
    },

    swapActiveExercise: async (fromId, exercise) => {
        const old = get().activeWorkout?.activeSets.filter(s => s.exerciseId === fromId) ?? [];
        const open = old.filter(s => !s.completed).length;
        if (open === 0) return;
        const { technique, repsMin, repsMax, restSeconds } = old[0];
        const plan = { ...planFor(exercise), sets: open, restSeconds, technique };
        // A pump finisher stays light, whichever exercise it is done with.
        if (technique === 'pump' && repsMin && repsMax) Object.assign(plan, { reps: repsMin, repsMax });
        const { sets, advice } = await prepareSets([plan]);
        const { activeWorkout } = get();
        if (!activeWorkout || activeWorkout.activeSets.some(s => s.exerciseId === exercise.id)) return;
        // Sets that are already done stay where they are; only the open ones change.
        const activeSets: ActiveSet[] = [];
        let placed = false;
        const lastDone = activeWorkout.activeSets.map(s => s.exerciseId === fromId && s.completed).lastIndexOf(true);
        activeWorkout.activeSets.forEach((s, i) => {
            const isOpen = s.exerciseId === fromId && !s.completed;
            if (!isOpen) activeSets.push(s);
            if (!placed && (lastDone >= 0 ? i === lastDone : isOpen)) {
                activeSets.push(...sets);
                placed = true;
            }
        });
        set({ activeWorkout: { ...activeWorkout, activeSets, advice: { ...activeWorkout.advice, ...advice } } });
    },

    removeActiveExercise: (exerciseId) => {
        const { activeWorkout } = get();
        if (!activeWorkout) return;
        set({ activeWorkout: { ...activeWorkout, activeSets: activeWorkout.activeSets.filter(s => s.exerciseId !== exerciseId) } });
    },

    restoreActiveWorkout: async () => {
        try {
            const saved = await AsyncStorage.getItem(ACTIVE_WORKOUT_KEY);
            if (saved && !get().activeWorkout) {
                const workout = JSON.parse(saved) as ActiveWorkoutSession;
                if (Date.now() - workout.startTime < 12 * 60 * 60 * 1000 && workout.activeSets.length > 0) set({ activeWorkout: workout });
                else await AsyncStorage.removeItem(ACTIVE_WORKOUT_KEY);
            }
        } catch (e) {
            console.warn('Could not restore the running workout', e);
        }
        if (!savingActiveWorkout) {
            savingActiveWorkout = true;
            useWorkoutStore.subscribe((state, before) => {
                if (state.activeWorkout === before.activeWorkout) return;
                const write = state.activeWorkout
                    ? AsyncStorage.setItem(ACTIVE_WORKOUT_KEY, JSON.stringify(state.activeWorkout))
                    : AsyncStorage.removeItem(ACTIVE_WORKOUT_KEY);
                write.catch(e => console.warn('Could not save the running workout', e));
            });
        }
    },

    updateActiveSet: (index, field, value) => {
        const { activeWorkout } = get();
        if (!activeWorkout) return;
        const newSets = [...activeWorkout.activeSets];
        newSets[index] = { ...newSets[index], [field]: value, ...(field === 'type' ? {} : { auto: false }) };
        set({ activeWorkout: { ...activeWorkout, activeSets: newSets } });
    },

    toggleActiveSet: (index) => {
        const { activeWorkout } = get();
        if (!activeWorkout) return;
        const newSets = [...activeWorkout.activeSets];
        const done = { ...newSets[index], completed: !newSets[index].completed };
        if (!done.completed) done.effort = undefined;
        newSets[index] = done;
        // The first set with a weight fills in the empty ones after it, so it is typed only once.
        if (done.completed && done.weight !== '' && done.type !== 'Warmup') {
            newSets.forEach((s, i) => {
                if (i > index && s.exerciseId === done.exerciseId && !s.completed && s.weight === '') newSets[i] = { ...s, weight: done.weight, auto: true };
            });
        }
        set({ activeWorkout: { ...activeWorkout, activeSets: newSets } });
    },

    rateActiveSet: (index, effort) => {
        const { activeWorkout, exercises } = get();
        const rated = activeWorkout?.activeSets[index];
        const exercise = exercises.find(e => e.id === rated?.exerciseId);
        if (!activeWorkout || !rated || !exercise) return null;
        const reps = Number(rated.reps) || 0;
        const next = nextSets(exercise, { weight: Number(rated.weight) || 0, reps }, effort, { min: rated.repsMin ?? reps, max: rated.repsMax ?? reps });
        const activeSets = activeWorkout.activeSets.map((s, i) => {
            if (i === index) return { ...s, effort };
            // Only sets the user has not touched: the same weight as the rated one, or one the app filled in.
            const untouched = s.auto || s.weight === '' || Number(s.weight) === Number(rated.weight);
            if (s.exerciseId !== rated.exerciseId || s.completed || s.type !== 'Normal' || !untouched) return s;
            return { ...s, weight: next.weight === null ? s.weight : String(next.weight), reps: String(next.reps), auto: true };
        });
        set({ activeWorkout: { ...activeWorkout, activeSets } });
        return next;
    },

    addActiveSet: (exerciseId, exerciseName) => {
        const { activeWorkout } = get();
        if (!activeWorkout) return;
        const sets = [...activeWorkout.activeSets];
        let lastIndex = -1;
        let lastSetNumber = 0;
        for (let i = sets.length - 1; i >= 0; i--) {
            if (sets[i].exerciseId === exerciseId) {
                lastIndex = i;
                lastSetNumber = sets[i].setNumber;
                break;
            }
        }
        const newSet: ActiveSet = {
            exerciseId,
            exerciseName,
            exerciseImage: lastIndex >= 0
                ? sets[lastIndex].exerciseImage
                : get().exercises.find(e => e.id === exerciseId)?.images?.[0],
            setNumber: lastSetNumber + 1,
            weight: lastIndex >= 0 ? sets[lastIndex].weight : '0',
            reps: lastIndex >= 0 ? sets[lastIndex].reps : '10',
            completed: false,
            type: 'Normal',
            repsMin: lastIndex >= 0 ? sets[lastIndex].repsMin : undefined,
            repsMax: lastIndex >= 0 ? sets[lastIndex].repsMax : undefined,
            restSeconds: lastIndex >= 0 ? sets[lastIndex].restSeconds : undefined,
            technique: lastIndex >= 0 ? sets[lastIndex].technique : undefined,
        };
        if (lastIndex >= 0) {
            sets.splice(lastIndex + 1, 0, newSet);
        } else {
            sets.push(newSet);
        }
        set({ activeWorkout: { ...activeWorkout, activeSets: sets } });
    },

    removeActiveSet: (index) => {
        const { activeWorkout } = get();
        if (!activeWorkout) return;
        const setToRemove = activeWorkout.activeSets[index];
        const sets = activeWorkout.activeSets.filter((_, i) => i !== index);
        let currentSetNum = 1;
        const updatedSets = sets.map(s => {
            if (s.exerciseId === setToRemove.exerciseId) {
                return { ...s, setNumber: currentSetNum++ };
            }
            return s;
        });
        set({ activeWorkout: { ...activeWorkout, activeSets: updatedSets } });
    },

    finishActiveWorkout: async (notes = '') => {
        const { activeWorkout, saveWorkoutLog } = get();
        if (!activeWorkout) return null;
        const duration = Math.floor((Date.now() - activeWorkout.startTime) / 1000);
        const completedSets = activeWorkout.activeSets.filter(s => s.completed);
        const workoutId = await saveWorkoutLog(
            activeWorkout.routineId,
            activeWorkout.routineName,
            duration,
            notes,
            completedSets.map(s => ({
                exerciseId: s.exerciseId,
                exerciseName: s.exerciseName,
                weight: Number(s.weight) || 0,
                reps: Number(s.reps) || 0,
                type: s.type || 'Normal',
                rpe: rpeOf(s.effort),
            }))
        );
        set({ activeWorkout: null });
        return workoutId;
    },

    cancelActiveWorkout: () => {
        set({ activeWorkout: null });
    },

    getWorkoutHistory: async (limit = 10, offset = 0) => {
        try {
            const { useUserStore } = require('./useUserStore');
            const userId = useUserStore.getState().user?.id;
            if (!userId) return [];
            return WorkoutSessionRepository.getHistoryPage(userId, limit, offset);
        } catch (e) {
            console.error("Failed to get history", e);
            return [];
        }
    },

    loadHistory: async (limit = 10, offset = 0, append = false) => {
        const history = await get().getWorkoutHistory(limit, offset);
        if (append) {
            const currentHistory = get().history;
            const existingIds = new Set(currentHistory.map(h => h.id));
            const newHistory = history.filter(h => !existingIds.has(h.id));
            set({ history: [...currentHistory, ...newHistory] });
        } else {
            set({ history });
        }
    },

    loadStreak: async () => {
        try {
            const { useUserStore } = require('./useUserStore');
            const userStore = useUserStore.getState();
            const userId = userStore.user?.id;
            if (!userId) {
                set({ streak: DEFAULT_STREAK });
                return;
            }

            const dates = await WorkoutSessionRepository.getWorkoutDates(userId);
            const streakShields = userStore.user?.streakShields || 0;
            const streak = buildStreakStats(dates, streakShields);
            set({ streak });

            try {
                const { GamificationService } = require('../services/GamificationService');
                const todayStr = format(new Date(), 'yyyy-MM-dd');
                const yesterdayStr = format(subDays(new Date(), 1), 'yyyy-MM-dd');

                if (streakShields > 0 && streak.current > 0 && !dates.includes(todayStr) && !dates.includes(yesterdayStr)) {
                    const consumed = await GamificationService.consumeStreakShield(yesterdayStr);
                    if (consumed) {
                        setTimeout(() => get().loadStreak(), 500);
                    }
                }
                await GamificationService.checkStreakShields(streak.current);
            } catch (e) { }
        } catch (e) {
            console.error("Failed to load streak", e);
            set({ streak: DEFAULT_STREAK });
        }
    },

    getExerciseHistory: async (exerciseId: number) => {
        try {
            return WorkoutSessionRepository.getExerciseHistory(exerciseId);
        } catch (e) {
            console.error("Failed to get exercise history", e);
            return [];
        }
    },
}));
