/** Picks the cardio that ends a workout, so it helps the training instead of getting in its way. */
import { canDo } from './equipment';
import type { Goal } from './goals';
import { EngineExercise, isTrainable, Muscle, Need, profileOf } from './profile';

interface Traits {
    /** Plain name, the library names are odd ("Walking On Stepmill"). */
    label: string;
    base: number;
    /** 0-2: pounding on the joints, work for tired legs, work for a tired back. */
    impact: number;
    legs: number;
    back: number;
}

const CARDIO: Record<string, Traits> = {
    'Walking On Incline Treadmill': { label: 'incline walk', base: 12, impact: 0.5, legs: 1, back: 0 },
    'Stationary Bike Walk': { label: 'bike', base: 11, impact: 0, legs: 0.7, back: 0 },
    'Walk Elliptical Cross Trainer': { label: 'elliptical', base: 10, impact: 0, legs: 0.8, back: 0 },
    'Rowing, Stationary': { label: 'rower', base: 9, impact: 0, legs: 1.4, back: 2 },
    'Walking On Stepmill': { label: 'stairs', base: 7, impact: 0.8, legs: 2, back: 0 },
    'Run': { label: 'run', base: 4, impact: 2, legs: 1.6, back: 0.3 },
    'Brisk Walk': { label: 'walk', base: 4, impact: 0, legs: 0.2, back: 0 },
};

export const CARDIO_MINUTES = [5, 10, 15, 20];
/** Cardio may take at most a third of the workout: the lifting comes first. */
export const cardioFits = (cardio: number, minutes: number) => cardio <= minutes / 3;

export interface CardioBlock<T extends EngineExercise = EngineExercise> {
    exercise: T;
    minutes: number;
    pace: 'easy' | 'intervals';
    how: string;
    why: string;
}

export interface CardioOptions {
    have: ReadonlySet<Need>;
    minutes: number;
    goal: Goal;
    avoid?: readonly string[];
    /** What the workout trained before the cardio. */
    lifted: readonly EngineExercise[];
    /** Cardio already used on other days, for variety. */
    used?: readonly number[];
}

const share = (lifted: readonly EngineExercise[], muscles: Muscle[]) => {
    const trained = lifted.map(profileOf).filter(isTrainable);
    return trained.length === 0 ? 0 : trained.filter(p => p.primary && muscles.includes(p.primary)).length / trained.length;
};

export const isCardioBlock = (e: EngineExercise) => profileOf(e).unit === 'min';

export function pickCardio<T extends EngineExercise>(library: readonly T[], options: CardioOptions): CardioBlock<T> | null {
    const { have, minutes, goal, avoid = [], lifted, used = [] } = options;
    if (minutes <= 0) return null;
    const legs = share(lifted, ['quads', 'hamstrings', 'glutes', 'calves', 'adductors', 'abductors']);
    const back = share(lifted, ['lats', 'upper_back', 'lower_back', 'traps', 'biceps']);
    const knees = avoid.includes('knees');
    const lowerBack = avoid.includes('lower_back');

    let best: { exercise: T; traits: Traits; score: number } | null = null;
    for (const exercise of library) {
        const traits = CARDIO[exercise.name];
        if (!traits || !canDo(profileOf(exercise), have)) continue;
        if ((knees && traits.impact >= 0.8) || (lowerBack && traits.back >= 2)) continue;
        const score = traits.base
            - traits.legs * legs * 9
            - traits.back * back * 7
            - (knees ? traits.impact * 8 : 0)
            - used.filter(id => id === exercise.id).length * 3
            + (goal === 'endurance' ? traits.impact + traits.back * 1.5 : 0);
        if (!best || score > best.score) best = { exercise, traits, score };
    }
    if (!best) return null;

    const { exercise, traits } = best;
    const legDay = legs >= 0.6;
    // Hard intervals cost recovery, so they are for people training their fitness, away from leg day.
    const pace = !legDay && !knees && minutes >= 10 && (goal === 'endurance' || ((goal === 'general_fitness' || goal === 'cut') && used.length % 2 === 1)) ? 'intervals' : 'easy';
    const how = pace === 'intervals'
        ? '1 minute fast, 1 minute easy, repeat. Last 2 minutes easy'
        : 'Steady pace: you can still talk in full sentences';
    const why = legDay ? `Easy ${traits.label}: loosens tired legs`
        : back >= 0.6 ? `${cap(traits.label)}: your back and arms can rest`
        : pace === 'intervals' ? `${cap(traits.label)} intervals: builds your fitness fast`
        : goal === 'cut' ? `${cap(traits.label)}: burns extra energy and is easy to recover from`
        : goal !== 'endurance' && goal !== 'general_fitness' ? `${cap(traits.label)}: good for your heart without slowing muscle growth`
        : `${cap(traits.label)}: steady work for your heart`;
    return { exercise, minutes, pace, how, why };
}

const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** Other cardio with the same clock, for the swap sheet. */
export function cardioSwaps<T extends EngineExercise>(from: EngineExercise, library: readonly T[], have: ReadonlySet<Need>, exclude: ReadonlySet<number>) {
    return library
        .filter(e => e.id !== from.id && !exclude.has(e.id) && CARDIO[e.name] && canDo(profileOf(e), have))
        .sort((a, b) => CARDIO[b.name].base - CARDIO[a.name].base)
        .map(e => {
            const t = CARDIO[e.name];
            const reason = t.impact >= 2 ? 'Burns the most, but harder on knees and ankles'
                : t.back >= 2 ? 'Works your legs, back and arms together'
                : t.legs >= 2 ? 'The hardest one for your legs'
                : t.legs <= 0.3 ? 'The gentlest option, good for recovery'
                : t.impact === 0 ? 'Easy on your knees' : 'Simple and easy to pace';
            return { exercise: e, reason };
        });
}
