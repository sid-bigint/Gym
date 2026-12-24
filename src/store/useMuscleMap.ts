import { subDays } from 'date-fns';
import { useFocusEffect } from 'expo-router';
import { useCallback, useMemo } from 'react';
import { create } from 'zustand';
import { DAYS, MapSet, MuscleMap, muscleMap, WEEKS } from '../engine/muscleMap';
import type { Muscle } from '../engine/profile';
import { SorenessRepository } from '../repositories/SorenessRepository';
import WorkoutSessionRepository from '../repositories/WorkoutSessionRepository';
import { CloudSyncService } from '../services/cloudSyncService';
import type { Exercise } from '../types';
import { useTrainingPrefs } from './useTrainingPrefs';
import { useUserStore } from './useUserStore';
import { useWorkoutStore } from './useWorkoutStore';

interface MapState {
    /** null until the first load */
    sets: MapSet[] | null;
    sore: Partial<Record<Muscle, string>>;
    loadedAt: number;
    load: () => Promise<void>;
    setSore: (muscle: Muscle, sore: boolean) => Promise<void>;
}

const useMapStore = create<MapState>(set => ({
    sets: null,
    sore: {},
    loadedAt: 0,
    load: async () => {
        const userId = useUserStore.getState().user?.id;
        if (!userId) return;
        const [rows, sore] = await Promise.all([
            WorkoutSessionRepository.getRecentSets(userId, subDays(new Date(), DAYS * WEEKS).toISOString()),
            SorenessRepository.getSore(userId),
        ]);
        set({ sets: rows.map(r => ({ ...r, reps: Number(r.reps) || 0 })), sore, loadedAt: Date.now() });
    },
    setSore: async (muscle, sore) => {
        const userId = useUserStore.getState().user?.id;
        if (!userId) return;
        await SorenessRepository.mark(userId, muscle, sore);
        set({ sore: await SorenessRepository.getSore(userId), loadedAt: Date.now() });
        CloudSyncService.scheduleBackup('muscle-sore');
    },
}));

export const setSore = (muscle: Muscle, sore: boolean) => useMapStore.getState().setSore(muscle, sore);
export const reloadMuscleMap = () => useMapStore.getState().load();

/** The body map for the current user. Reloads whenever the screen comes back into view. map is null while loading. */
export function useMuscleMap(): { map: MuscleMap<Exercise> | null; now: number; trained: boolean } {
    const { sets, sore, loadedAt } = useMapStore();
    const library = useWorkoutStore(s => s.exercises);
    // Right after the app starts the profile may still be loading.
    const userId = useUserStore(s => s.user?.id);
    const { level, goal, volume, focus } = useTrainingPrefs();
    useFocusEffect(useCallback(() => {
        if (!userId) return;
        reloadMuscleMap().catch(e => console.warn('Could not load the body map', e));
        if (useWorkoutStore.getState().exercises.length === 0) useWorkoutStore.getState().loadExercises();
    }, [userId]));
    const byId = useMemo(() => new Map(library.map(e => [e.id, e])), [library]);
    const map = useMemo(
        () => (sets && byId.size > 0 ? muscleMap(sets, byId, { level, goal, volume, focus }, sore, loadedAt) : null),
        [sets, byId, level, goal, volume, focus, sore, loadedAt]
    );
    return { map, now: loadedAt, trained: !!sets && sets.length > 0 };
}
