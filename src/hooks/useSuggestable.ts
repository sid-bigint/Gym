import { useMemo } from 'react';
import { useTrainingPrefs } from '../store/useTrainingPrefs';
import { useWorkoutStore } from '../store/useWorkoutStore';

/** The library without the exercises the user never wants to see suggested. */
export function useSuggestable() {
    const library = useWorkoutStore(s => s.exercises);
    const never = useTrainingPrefs(s => s.never);
    return useMemo(() => (never.length === 0 ? library : library.filter(e => !never.includes(e.id))), [library, never]);
}
