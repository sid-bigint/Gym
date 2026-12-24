/** Finds what an exercise can be swapped for, and explains in plain words what the change does. */
import { cardioSwaps } from './cardio';
import { canDo } from './equipment';
import { EngineExercise, Grip, isTrainable, Muscle, Need, Pattern, Profile, profileOf } from './profile';

/** Movements that train nearly the same thing, best match first. */
const NEAR: Partial<Record<Pattern, Pattern[]>> = {
    horizontal_press: ['incline_press', 'decline_press', 'dip'],
    incline_press: ['horizontal_press', 'shoulder_press'],
    decline_press: ['horizontal_press', 'dip'],
    dip: ['decline_press', 'horizontal_press', 'close_press'],
    fly: ['horizontal_press', 'incline_press'],
    vertical_pull: ['pullover', 'row'],
    row: ['vertical_pull', 'rear_delt'],
    pullover: ['vertical_pull'],
    shoulder_press: ['incline_press', 'front_raise'],
    lateral_raise: ['upright_row'],
    front_raise: ['shoulder_press'],
    rear_delt: ['row'],
    upright_row: ['lateral_raise', 'shrug'],
    shrug: ['upright_row', 'carry'],
    pushdown: ['overhead_extension', 'lying_extension', 'kickback', 'close_press'],
    overhead_extension: ['lying_extension', 'pushdown', 'kickback'],
    lying_extension: ['overhead_extension', 'pushdown', 'kickback'],
    kickback: ['pushdown', 'overhead_extension'],
    close_press: ['dip', 'lying_extension', 'pushdown'],
    squat: ['leg_press', 'lunge'],
    leg_press: ['squat', 'lunge'],
    lunge: ['squat', 'leg_press'],
    leg_extension: ['leg_press', 'squat', 'lunge'],
    hinge: ['hip_extension', 'back_extension', 'leg_curl'],
    hip_extension: ['hinge', 'lunge'],
    leg_curl: ['hinge', 'hip_extension'],
    back_extension: ['hinge'],
    abduction: ['hip_extension'],
    core_brace: ['leg_raise', 'crunch', 'rotation'],
    crunch: ['leg_raise', 'core_brace', 'rotation'],
    leg_raise: ['crunch', 'core_brace'],
    rotation: ['core_brace', 'crunch'],
    wrist: ['carry'],
    carry: ['shrug', 'wrist'],
};

export const nearPatterns = (pattern: Pattern): Pattern[] => [pattern, ...(NEAR[pattern] ?? [])];

/** 0-1: how much two exercises load the same muscles. */
export function muscleOverlap(a: Profile, b: Profile): number {
    let dot = 0, aa = 0, bb = 0;
    for (const m of Object.keys(a.muscles) as Muscle[]) {
        const x = a.muscles[m] ?? 0;
        aa += x * x;
        dot += x * (b.muscles[m] ?? 0);
    }
    for (const m of Object.keys(b.muscles) as Muscle[]) bb += (b.muscles[m] ?? 0) ** 2;
    return aa && bb ? dot / Math.sqrt(aa * bb) : 0;
}

const LOADS: Need[] = ['barbell', 'dumbbell', 'cable', 'machine', 'kettlebell', 'band', 'extras'];
const loadOf = (p: Profile): Need | 'body' => LOADS.find(l => p.needs.includes(l)) ?? 'body';

/** Two exercises with the same key feel the same in the gym, so a list only needs one of them. */
export const flavour = (p: Profile) => `${p.pattern}|${loadOf(p)}|${p.grip}|${p.unilateral ? 1 : 0}`;

const PULLS: Pattern[] = ['vertical_pull', 'row'];
const PRESSES: Pattern[] = ['horizontal_press', 'incline_press', 'decline_press', 'shoulder_press', 'close_press'];

function gripReason(to: Grip, p: Profile): string | null {
    if (PULLS.includes(p.pattern)) {
        return {
            close: 'Closer grip: a longer pull, and your biceps help more',
            wide: 'Wider grip: less arm help, more work for your upper back',
            neutral: 'Palms facing each other: usually easier on shoulders and wrists',
            underhand: 'Palms facing you: your biceps help more',
            standard: 'Regular overhand grip: less biceps, more back',
        }[to];
    }
    if (p.pattern === 'curl') {
        return {
            close: 'Closer grip: a slightly different angle for the biceps',
            wide: 'Different hand position: brings in the forearms or inner biceps',
            neutral: 'Palms facing in: adds forearms and the side of your upper arm',
            underhand: null,
            standard: 'Palms up: the most direct biceps work',
        }[to];
    }
    if (PRESSES.includes(p.pattern)) {
        return {
            close: 'Closer hands: more triceps',
            wide: 'Wider hands: a bit more chest or shoulder, less triceps',
            neutral: 'Palms facing in: usually easier on the shoulders',
            underhand: 'Underhand grip: shifts work to the upper chest',
            standard: 'Regular grip: the best place to go heavier',
        }[to];
    }
    return null;
}

const ANGLE_REASON: Partial<Record<Pattern, string>> = {
    incline_press: 'Incline angle: more upper chest and front shoulders',
    horizontal_press: 'Flat angle: the whole chest works, and you can go heavier',
    decline_press: 'Downward angle: more lower chest, less shoulder',
    dip: 'Dips: lower chest and triceps together',
    fly: 'Chest without your triceps getting tired first',
    vertical_pull: 'Pulling down: more lats, for a wider back',
    row: 'Rowing: more middle back',
    pullover: 'Lats without your arms giving out first',
    squat: 'Squatting: quads and glutes together',
    leg_press: 'Leg press: heavy leg work with your back supported',
    lunge: 'One leg at a time: evens out left and right',
    leg_extension: 'Quads on their own, without your back or glutes',
    hinge: 'Hip hinge: hamstrings and glutes through a long stretch',
    hip_extension: 'Glutes, with little stress on your back',
    leg_curl: 'Hamstrings on their own, by bending the knee',
    overhead_extension: 'Arms overhead: stretches the long part of the triceps',
    pushdown: 'Pushdown: easy to do well and gentle on the elbows',
    lying_extension: 'Lying extension: heavier triceps work',
    close_press: 'Close press: the heaviest option for triceps',
    core_brace: 'Holding still: teaches your core to stay tight',
    leg_raise: 'Moves your legs instead of your chest: more lower abs',
    crunch: 'Curling up: direct ab work you can make heavier',
    rotation: 'Adds turning, for the sides of your waist',
};

const LOAD_REASON: Record<Need | 'body', string> = {
    barbell: 'Barbell: easiest to keep adding weight',
    dumbbell: 'Dumbbells: each side works on its own',
    cable: 'Cable: steady tension the whole way',
    machine: 'Machine: stable, so you can push hard safely',
    kettlebell: 'Kettlebell version of the same movement',
    band: 'Band: light and easy to do anywhere',
    extras: 'Same movement with different kit',
    bench: '', pullup_bar: '', dip_bars: '',
    body: 'Body weight only, no kit needed',
};

/** How different two grips feel. Going from wide to close changes more than wide to regular. */
const GRIP_CONTRAST: Record<Grip, Partial<Record<Grip, number>>> = {
    wide: { close: 3, neutral: 2, underhand: 2 },
    close: { wide: 3, underhand: 2, neutral: 1 },
    standard: { close: 3, neutral: 2, wide: 2, underhand: 1 },
    neutral: { wide: 3, underhand: 2, standard: 1 },
    underhand: { wide: 3, neutral: 2, standard: 1 },
};
export const gripContrast = (from: Grip, to: Grip) => GRIP_CONTRAST[from][to] ?? 0;

const ONE_DUMBBELL: Pattern[] = ['squat', 'calf', 'pullover', 'crunch', 'rotation'];

/** Why you might do `to` instead of `from`. */
export function explainChange(from: Profile, to: Profile): string {
    if (from.pattern !== to.pattern) return ANGLE_REASON[to.pattern] ?? 'Trains the same muscles in a different way';
    if (from.grip !== to.grip) {
        const reason = gripReason(to.grip, to);
        if (reason) return reason;
    }
    if (!from.unilateral && to.unilateral) return 'One side at a time: evens out left and right';
    if (loadOf(from) !== loadOf(to)) {
        // One dumbbell held with both hands, so "each side on its own" would be wrong.
        if (loadOf(to) === 'dumbbell' && ONE_DUMBBELL.includes(to.pattern)) return 'Dumbbell: quick to set up, no rack needed';
        return LOAD_REASON[loadOf(to)];
    }
    return 'A small change to keep it fresh';
}

export type SwapKind = 'variation' | 'equipment' | 'similar';

export interface Swap<T extends EngineExercise = EngineExercise> {
    exercise: T;
    kind: SwapKind;
    reason: string;
    /** 0-100 */
    match: number;
}

export interface SwapOptions {
    have: ReadonlySet<Need>;
    excludeIds?: Iterable<number>;
    limit?: number;
    /** Leave out exercises above this level. */
    maxLevel?: 1 | 2 | 3;
}

/**
 * Exercises that can take the place of `exercise`, best first and all different from each other:
 *  - variation: same movement and kit, another grip or one side at a time
 *  - equipment: same movement with other kit
 *  - similar:   another movement for the same muscles
 */
export function findSwaps<T extends EngineExercise>(exercise: EngineExercise, library: readonly T[], options: SwapOptions): Swap<T>[] {
    const from = profileOf(exercise);
    if (from.unit === 'min') {
        return cardioSwaps(exercise, library, options.have, new Set(options.excludeIds ?? []))
            .slice(0, options.limit ?? 8).map(s => ({ ...s, kind: 'similar' as const, match: 85 }));
    }
    if (!isTrainable(from)) return [];
    const near = nearPatterns(from.pattern);
    const skip = new Set(options.excludeIds ?? []);
    const limit = options.limit ?? 8;

    const scored: { swap: Swap<T>; score: number; key: string }[] = [];
    for (const candidate of library) {
        if (candidate.id === exercise.id || skip.has(candidate.id)) continue;
        const to = profileOf(candidate);
        const distance = near.indexOf(to.pattern);
        if (distance < 0 || !isTrainable(to) || !canDo(to, options.have)) continue;
        if (to.level > (options.maxLevel ?? 3) || (to.level === 3 && from.level < 3)) continue;

        const same = distance === 0;
        const kind: SwapKind = !same ? 'similar' : loadOf(from) === loadOf(to) ? 'variation' : 'equipment';
        const overlap = muscleOverlap(from, to);
        if (overlap < 0.55) continue;
        // The closest substitute wins; between equals, the one people know.
        const lighter = loadOf(from) !== 'body' && ['body', 'band'].includes(loadOf(to));
        const match = overlap * 60 + (same ? 30 : 14 - distance * 4) + (from.compound === to.compound ? 6 : 0) + (from.unilateral === to.unilateral ? 4 : 0)
            - (loadOf(from) === loadOf(to) ? 0 : lighter ? 12 : 5) - (from.grip === to.grip ? 0 : 3);
        if (match < 45) continue;
        scored.push({
            swap: { exercise: candidate, kind, reason: explainChange(from, to), match: Math.round(Math.min(98, match)) },
            score: match * 0.6 + to.score * 0.7 + (same ? gripContrast(from.grip, to.grip) * 2 : 0),
            key: flavour(to),
        });
    }
    scored.sort((a, b) => b.score - a.score || a.swap.exercise.name.localeCompare(b.swap.exercise.name));

    const seen = new Set<string>([flavour(from)]);
    const result: Swap<T>[] = [];
    const perKind: Record<SwapKind, number> = { variation: 0, equipment: 0, similar: 0 };
    for (const { swap, key } of scored) {
        if (seen.has(key) || perKind[swap.kind] >= Math.ceil(limit / 2)) continue;
        seen.add(key);
        perKind[swap.kind]++;
        result.push(swap);
        if (result.length >= limit) break;
    }
    return result;
}
