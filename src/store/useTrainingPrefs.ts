import AsyncStorage from '@react-native-async-storage/async-storage';
import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { EQUIPMENT } from '../engine/equipment';
import type { Focus, Goal, Level, Preference, SoreSpot, Split, Volume } from '../engine/planner';
import type { Need } from '../engine/profile';

/** How someone trains. The plan builder, Explore, the exercise picker and the swaps all use the same answers. */
export interface TrainingPrefs {
    equipment: Need[];
    level: Level;
    goal: Goal;
    days: number;
    minutes: number;
    split: Split | 'auto';
    focus: Focus[];
    avoid: SoreSpot[];
    /** Minutes of cardio at the end of a workout, 0 for none. */
    cardio: number;
    /** Finish with light, high-rep pump work. */
    pump: boolean;
    supersets: boolean;
    volume: Volume;
    prefer: Preference;
    /** Exercise ids that plans must include, and ids that are never suggested. */
    favourites: number[];
    never: number[];
    /** Ask how hard each set was. */
    askEffort: boolean;
    /** Colour of the body map. */
    mapColor: 'orange' | 'green';
    /** True once the user has answered, so screens know whether these are only defaults. */
    saved: boolean;
}

interface PrefsState extends TrainingPrefs {
    update: (prefs: Partial<TrainingPrefs>) => void;
}

export const useTrainingPrefs = create<PrefsState>()(persist(
    set => ({
        equipment: EQUIPMENT.map(e => e.value),
        level: 'beginner',
        goal: 'hypertrophy',
        days: 3,
        minutes: 60,
        split: 'auto',
        focus: [],
        avoid: [],
        cardio: 0,
        pump: false,
        supersets: false,
        volume: 'normal',
        prefer: 'any',
        favourites: [],
        never: [],
        askEffort: true,
        mapColor: 'orange',
        saved: false,
        update: prefs => set(prefs),
    }),
    { name: 'training-prefs', storage: createJSONStorage(() => AsyncStorage) }
));

export function useEquipmentSet(): ReadonlySet<Need> {
    const equipment = useTrainingPrefs(s => s.equipment);
    return useMemo(() => new Set(equipment), [equipment]);
}

/** Beginners are not offered advanced exercises. */
export const maxLevelFor = (level: Level): 1 | 2 | 3 => (level === 'advanced' ? 3 : 2);
