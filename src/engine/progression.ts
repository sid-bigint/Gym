/**
 * Decides today's weight from what happened last time ("double progression"): first reach the top of
 * the rep range on every set, then add a little weight and start again at the bottom.
 */
import { EngineExercise, profileOf } from './profile';

/** rpe: how hard it was, 1-10, when the user said so. */
export interface PastSet { weight: number; reps: number; type?: string | null; rpe?: number | null }
export interface PastSession { daysAgo: number; sets: PastSet[] }

export type LoadStatus = 'first' | 'up' | 'hold' | 'lighter' | 'back';

export interface LoadAdvice {
    status: LoadStatus;
    /** null: nothing to base a weight on yet. */
    weight: number | null;
    reps: number;
    note: string;
    /** No progress over several workouts: time to try another version. */
    stuck: boolean;
}

export const estimatedMax = (weight: number, reps: number) => weight * (1 + Math.min(reps, 20) / 30);

const LOWER = new Set(['squat', 'hinge', 'leg_press', 'hip_extension', 'calf']);

/** The smallest sensible jump in weight for this kind of equipment. */
export function stepFor(exercise: EngineExercise, weight: number): number {
    const p = profileOf(exercise);
    if (p.needs.includes('kettlebell')) return 4;
    if (p.needs.includes('dumbbell')) return weight < 10 ? 1 : 2;
    if (LOWER.has(p.pattern) && weight >= 40) return 5;
    return weight < 15 ? 1.25 : 2.5;
}

export const kg = (n: number) => `${Math.round(n * 100) / 100} kg`;
const roundTo = (value: number, step: number) => Math.max(step, Math.round(value / step) * step);
const working = (s: PastSession) => {
    const done = s.sets.filter(x => x.type !== 'Warmup' && x.type !== 'Drop' && x.reps > 0);
    const top = Math.max(0, ...done.map(x => x.weight));
    return done.filter(x => x.weight >= top * 0.9);
};

/** `past` newest first. */
export function adviseLoad(exercise: EngineExercise, past: PastSession[], target: { sets: number; min: number; max: number }): LoadAdvice {
    const { timed, needs, unit: counts } = profileOf(exercise);
    const unit = counts === 'min' ? 'minutes' : timed ? 'seconds' : 'reps';
    const min = Math.max(1, target.min);
    const max = Math.max(min, target.max);
    const sessions = past.map(s => ({ daysAgo: s.daysAgo, sets: working(s) })).filter(s => s.sets.length > 0);
    const goal = min === max ? `${min}` : `${min}-${max}`;

    if (sessions.length === 0) {
        const loaded = needs.some(n => ['barbell', 'dumbbell', 'cable', 'machine', 'kettlebell'].includes(n));
        const note = counts === 'min' ? 'Steady pace: you should still be able to talk'
            : loaded ? 'First time: pick a weight that leaves you about 2 reps in reserve'
            : timed ? 'First time: stop when your form starts to slip'
            : 'First time: stop when you could do about 2 more';
        return { status: 'first', weight: null, reps: min, stuck: false, note };
    }

    const last = sessions[0];
    const weight = Math.max(...last.sets.map(s => s.weight));
    const lowest = Math.min(...last.sets.map(s => s.reps));
    const lastText = `${weight > 0 ? `${kg(weight)} x ` : ''}${last.sets.map(s => s.reps).slice(0, 5).join(', ')}`;
    const best = sessions.map(s => Math.max(...s.sets.map(x => (weight > 0 ? estimatedMax(x.weight, x.reps) : x.reps))));
    const stuck = sessions.length >= 4 && Math.max(best[0], best[1], best[2]) <= best[3] * 1.005;

    if (weight <= 0) {
        // Cardio length is part of the plan; it should not creep up by itself.
        if (counts === 'min') return { status: 'hold', weight: 0, reps: min, stuck: false, note: `Last time ${last.sets[0].reps} minutes. Same time, try to cover a little more distance` };
        const step = timed ? 5 : 1;
        const top = lowest >= max && last.sets.length >= Math.min(target.sets, 2);
        return {
            status: top ? 'up' : 'hold', weight: 0, stuck,
            reps: top ? lowest + step : Math.max(min, Math.min(max, lowest + step)),
            note: top ? `Last time ${lastText}. Too easy now: add ${unit} or a harder version` : `Last time ${lastText}. Aim for one step more`,
        };
    }

    const step = stepFor(exercise, weight);
    if (last.daysAgo > 21) {
        const eased = roundTo(weight * 0.9, step);
        return { status: 'back', weight: eased, reps: min, stuck: false, note: `${Math.round(last.daysAgo / 7)} weeks since last time (${lastText}). Start a little lighter` };
    }
    const rated = last.sets.filter(s => s.rpe).map(s => s.rpe!);
    const effort = rated.length > 0 ? rated.reduce((a, b) => a + b, 0) / rated.length : null;
    const enoughSets = last.sets.length >= Math.min(target.sets, 2);
    if (enoughSets && lowest >= max) {
        // Every rep, but nothing left: make it solid before adding weight.
        if (effort !== null && effort >= 9.5) {
            return { status: 'hold', weight, reps: max, stuck, note: `Last time ${lastText}, but it took everything. Same weight once more, until it feels a bit easier` };
        }
        const easy = effort !== null && effort <= 6.5 && step * 2 <= weight * 0.1;
        const next = weight + (easy ? step * 2 : step);
        return { status: 'up', weight: next, reps: min, stuck: false, note: `Last time ${lastText}. ${easy ? 'You got every rep and it was easy' : 'You got every rep'}, so go up to ${kg(next)}` };
    }
    if (enoughSets && lowest >= min && effort !== null && effort <= 6.5) {
        const next = weight + step;
        return { status: 'up', weight: next, reps: min, stuck: false, note: `Last time ${lastText}, and it felt easy. Go up to ${kg(next)}` };
    }
    const failedTwice = sessions.length >= 2
        && sessions.slice(0, 2).every(s => Math.min(...s.sets.map(x => x.reps)) < min)
        && Math.max(...sessions[1].sets.map(s => s.weight)) >= weight;
    if (failedTwice) {
        const lighter = Math.min(weight - step, roundTo(weight * 0.9, step));
        if (lighter > 0) return { status: 'lighter', weight: lighter, reps: max, stuck, note: `Under ${min} ${unit} twice at ${kg(weight)}. Drop to ${kg(lighter)} and build back up` };
    }
    return {
        status: 'hold', weight, stuck,
        reps: Math.max(min, Math.min(max, lowest + 1)),
        note: `Last time ${lastText}. Same weight, aim for ${goal} on every set`,
    };
}
