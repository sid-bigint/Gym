/** "How hard was that set?" One tap after a set, and the sets that follow adapt to it. */
import { EngineExercise, profileOf } from './profile';
import { kg, stepFor } from './progression';

export type Effort = 'easy' | 'good' | 'hard' | 'max';

/** The number is stored as RPE, the usual 1-10 scale: 10 means nothing was left. */
export const EFFORTS: { value: Effort; label: string; hint: string; rpe: number }[] = [
    { value: 'easy', label: 'Easy', hint: '4 or more', rpe: 6 },
    { value: 'good', label: 'Good', hint: '2 or 3', rpe: 7.5 },
    { value: 'hard', label: 'Hard', hint: '1 more', rpe: 9 },
    { value: 'max', label: 'Max', hint: 'None', rpe: 10 },
];

export const effortLabel = (effort: Effort) => EFFORTS.find(e => e.value === effort)!.label;
export const rpeOf = (effort?: Effort | null) => EFFORTS.find(e => e.value === effort)?.rpe ?? null;

export interface NextSets {
    /** null: leave the weight alone (body weight, or none was filled in). */
    weight: number | null;
    reps: number;
    note: string;
    /** Seconds of rest on top of the normal rest. */
    extraRest: number;
}

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** What the remaining sets should be after a set that was rated. Always worked out from that set, so changing your mind is fine. */
export function nextSets(exercise: EngineExercise, done: { weight: number; reps: number }, effort: Effort, target: { min: number; max: number }): NextSets {
    const { timed } = profileOf(exercise);
    const min = Math.max(1, target.min);
    const max = Math.max(min, target.max);
    const { weight, reps } = done;
    const missed = reps < min;

    if (weight <= 0) {
        const step = timed ? 5 : 2;
        const unit = timed ? 'seconds' : 'reps';
        const next = effort === 'easy' ? reps + step : effort === 'max' ? Math.max(1, reps - step) : reps;
        const note = {
            easy: `That was easy. Go for ${next} ${unit} next`,
            good: `Just right. Do the same again`,
            hard: `Good work. The same again, or ${timed ? 'a few seconds' : 'one rep'} less is fine`,
            max: `All out. Aim for ${next} ${unit} next and rest a little longer`,
        }[effort];
        return { weight: null, reps: next, note, extraRest: effort === 'max' ? 30 : 0 };
    }

    const step = stepFor(exercise, weight);
    if (effort === 'easy') {
        // Easy with every rep done: a bigger jump, as long as it stays below 10%.
        const jump = reps >= max && step * 2 <= weight * 0.1 ? step * 2 : step;
        const next = weight + jump;
        return { weight: next, reps: clamp(reps - 2, min, max), note: `That was easy. Next sets go up to ${kg(next)}`, extraRest: 0 };
    }
    if (effort === 'good') return { weight, reps: clamp(reps, min, max), note: `Just right. Stay at ${kg(weight)}`, extraRest: 0 };
    if (effort === 'hard' && !missed) return { weight, reps: clamp(reps - 1, min, max), note: `Good working weight. One rep less next set is fine`, extraRest: 0 };
    if (missed) {
        // Far below the goal means the weight is really off, not just a tired set.
        const drop = Math.max(step, reps <= min * 0.6 ? Math.round((weight * 0.1) / step) * step : step);
        const next = Math.max(step, weight - drop);
        if (next < weight) return { weight: next, reps: min, note: `A bit too heavy today. Next sets go down to ${kg(next)}`, extraRest: 30 };
    }
    const next = clamp(reps - 2, min, max);
    return { weight, reps: next, note: `All out. Rest a little longer and aim for ${next}`, extraRest: 30 };
}
