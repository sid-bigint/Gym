import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { LoggedSet, strengthTrend, Trend } from '../engine/trend';
import WorkoutSessionRepository from '../repositories/WorkoutSessionRepository';
import { useUserStore } from '../store/useUserStore';
import type { Exercise } from '../types';

const EVER = new Date(0).toISOString();

async function loadSets(ids?: number[]): Promise<(LoggedSet & { exerciseId: number })[]> {
    const userId = useUserStore.getState().user?.id;
    if (!userId) return [];
    const sets = await WorkoutSessionRepository.getRecentSets(userId, EVER, ids);
    return sets.map(s => ({ ...s, weight: Number(s.weight) || 0, reps: Number(s.reps) || 0 }));
}

/** The whole history of one exercise. null while loading. */
export function useStrengthTrend(exercise: Exercise | null | undefined, active = true): Trend | null {
    const [trend, setTrend] = useState<Trend | null>(null);
    const id = exercise?.id;
    useEffect(() => {
        setTrend(null);
        if (!exercise || !id || !active) return;
        let current = true;
        loadSets([id])
            .then(sets => { if (current) setTrend(strengthTrend(exercise, sets)); })
            .catch(e => {
                console.warn('Could not load the strength history', e);
                if (current) setTrend({ measure: 'max', points: [], best: null });
            });
        return () => { current = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id, active]);
    return trend;
}

export interface TrainedExercise { exercise: Exercise; trend: Trend }

/** Everything that was ever trained, most recent first. null while loading. */
export function useTrainedExercises(library: Exercise[]): TrainedExercise[] | null {
    const [list, setList] = useState<TrainedExercise[] | null>(null);
    useFocusEffect(useCallback(() => {
        if (library.length === 0) return;
        let current = true;
        loadSets().then(sets => {
            if (!current) return;
            const byExercise = new Map<number, LoggedSet[]>();
            for (const set of sets) byExercise.set(set.exerciseId, [...(byExercise.get(set.exerciseId) ?? []), set]);
            const trained = library.flatMap(exercise => {
                const own = byExercise.get(exercise.id);
                if (!own) return [];
                const trend = strengthTrend(exercise, own);
                return trend.points.length > 0 ? [{ exercise, trend }] : [];
            });
            const lastDate = (t: TrainedExercise) => t.trend.points[t.trend.points.length - 1].date;
            setList(trained.sort((a, b) => lastDate(b).localeCompare(lastDate(a)) || b.trend.points.length - a.trend.points.length));
        }).catch(e => {
            console.warn('Could not load the trained exercises', e);
            if (current) setList([]);
        });
        return () => { current = false; };
    }, [library]));
    return list;
}
