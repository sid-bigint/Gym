import { differenceInCalendarDays, subDays } from 'date-fns';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Muscle, profileOf } from '../engine/profile';
import type { PastSession } from '../engine/progression';
import { EMPTY_HISTORY, TrainingHistory } from '../engine/session';
import WorkoutSessionRepository, { RecentSet } from '../repositories/WorkoutSessionRepository';
import type { Exercise } from '../types';

const currentUserId = (): number | undefined => {
    const { useUserStore } = require('../store/useUserStore');
    return useUserStore.getState().user?.id;
};

const daysAgo = (date: string) => Math.max(0, differenceInCalendarDays(new Date(), new Date(date)));

/** What was trained in the last five weeks, for the suggestions. */
export async function loadTrainingHistory(library: Exercise[]): Promise<TrainingHistory> {
    const userId = currentUserId();
    if (!userId || library.length === 0) return EMPTY_HISTORY;
    const sets = await WorkoutSessionRepository.getRecentSets(userId, subDays(new Date(), 35).toISOString());
    const byId = new Map(library.map(e => [e.id, e]));
    const sessions = new Map<number, Set<number>>();
    const history: TrainingHistory = { exercises: new Map(), muscles: {} };
    for (const set of sets) {
        const exercise = byId.get(set.exerciseId);
        if (!exercise || set.type === 'Warmup') continue;
        const days = daysAgo(set.date);
        const seen = sessions.get(set.exerciseId) ?? new Set<number>();
        seen.add(set.sessionId);
        sessions.set(set.exerciseId, seen);
        const known = history.exercises.get(set.exerciseId);
        history.exercises.set(set.exerciseId, { daysAgo: Math.min(days, known?.daysAgo ?? days), sessions: seen.size });
        const { muscles } = profileOf(exercise);
        for (const m of Object.keys(muscles) as Muscle[]) {
            if ((muscles[m] ?? 0) >= 0.5) history.muscles[m] = Math.min(days, history.muscles[m] ?? days);
        }
    }
    return history;
}

/** The last few workouts of each exercise, newest first. */
export async function loadPastSessions(exerciseIds: number[]): Promise<Map<number, PastSession[]>> {
    const result = new Map<number, PastSession[]>();
    const userId = currentUserId();
    const ids = [...new Set(exerciseIds)];
    if (!userId || ids.length === 0) return result;
    const sets = await WorkoutSessionRepository.getRecentSets(userId, subDays(new Date(), 180).toISOString(), ids);
    const lastSession = new Map<number, number>();
    for (const set of sets as RecentSet[]) {
        const list = result.get(set.exerciseId) ?? [];
        if (lastSession.get(set.exerciseId) !== set.sessionId) {
            if (list.length >= 5) continue;
            list.push({ daysAgo: daysAgo(set.date), sets: [] });
            lastSession.set(set.exerciseId, set.sessionId);
        }
        list[list.length - 1].sets.push({ weight: Number(set.weight) || 0, reps: Number(set.reps) || 0, type: set.type, rpe: set.rpe });
        result.set(set.exerciseId, list);
    }
    return result;
}

/** Reloads whenever the screen comes back into view. */
export function useTrainingHistory(library: Exercise[]): TrainingHistory {
    const [history, setHistory] = useState<TrainingHistory>(EMPTY_HISTORY);
    useFocusEffect(useCallback(() => {
        let active = true;
        loadTrainingHistory(library)
            .then(h => { if (active) setHistory(h); })
            .catch(e => console.warn('Could not load training history', e));
        return () => { active = false; };
    }, [library]));
    return history;
}
