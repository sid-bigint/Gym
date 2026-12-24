/** Every way to divide the week: the days, what each day trains, and who it suits. */
import type { Goal, Role } from './goals';
import type { Muscle, Pattern } from './profile';

export type Split =
    | 'full_body' | 'heavy_light' | 'upper_lower' | 'power_size' | 'push_pull_legs' | 'push_pull'
    | 'torso_limbs' | 'arnold' | 'body_part' | 'upper_focus' | 'lower_focus';
export type Level = 'beginner' | 'intermediate' | 'advanced';
export type Focus = 'chest' | 'back' | 'shoulders' | 'arms' | 'quads' | 'glutes' | 'hamstrings' | 'calves' | 'core';

export type Slot = [Pattern | Pattern[], Role];
/** Heavy days use strength reps, light days easy ones, whatever the goal is. */
export type DayStyle = 'heavy' | 'light';

export interface DayTemplate {
    name: string;
    /** A word or two for the little week overview. */
    short: string;
    focus: string;
    purpose: string;
    style?: DayStyle;
    /** Movements in order of importance: when time runs out, the end is cut. */
    slots: Slot[];
    /** What to finish with when pump work is on. */
    pump: Pattern[];
}

const ABS: Pattern[] = ['leg_raise', 'crunch'];
const day = (name: string, short: string, focus: string, purpose: string, slots: Slot[], pump: Pattern[], style?: DayStyle): DayTemplate =>
    ({ name, short, focus, purpose, slots, pump, style });
const m = (p: Pattern | Pattern[]): Slot => [p, 'main'];
const s = (p: Pattern | Pattern[]): Slot => [p, 'second'];
const x = (p: Pattern | Pattern[]): Slot => [p, 'small'];

export const DAYS = {
    // Push / pull / legs
    pushA: day('Push A', 'Push', 'Chest, shoulders, triceps', 'Heavy chest press first while you are fresh, then shoulders. Triceps come last because they already helped.',
        [m('horizontal_press'), s('shoulder_press'), s('incline_press'), x('lateral_raise'), x('pushdown'), x('fly'), x('overhead_extension'), x('lateral_raise')], ['fly', 'lateral_raise']),
    pushB: day('Push B', 'Push', 'Upper chest, shoulders, triceps', 'Starts with the upper chest this time, so both push days are different.',
        [m('incline_press'), s('shoulder_press'), s(['dip', 'horizontal_press']), x('lateral_raise'), x('overhead_extension'), x('fly'), x('pushdown'), x('lateral_raise')], ['lateral_raise', 'pushdown']),
    pullA: day('Pull A', 'Pull', 'Lats, upper back, biceps', 'Pull down first for a wide back, then row for thickness. Biceps last, because every pull uses them.',
        [m('vertical_pull'), s('row'), x('rear_delt'), x('curl'), s('row'), x('curl'), x('pullover'), x('shrug')], ['pullover', 'curl']),
    pullB: day('Pull B', 'Pull', 'Middle back, lats, biceps', 'Heavy rowing first this time, then a different grip on the pull-down.',
        [m('row'), s('vertical_pull'), x('curl'), x('rear_delt'), x('pullover'), x('curl'), x('shrug'), x('back_extension')], ['curl', 'rear_delt']),
    legsA: day('Legs A', 'Legs', 'Quads, hamstrings, calves', 'Squat first for the front of your legs, then the back of your legs, then calves and core.',
        [m('squat'), s('hinge'), s(['leg_press', 'lunge']), x('leg_curl'), x('calf'), x('leg_extension'), x('core_brace'), x('adduction')], ['leg_extension']),
    legsB: day('Legs B', 'Legs', 'Hamstrings, glutes, quads', 'Starts with the back of your legs and glutes, so both leg days are different.',
        [m('hinge'), s(['lunge', 'leg_press']), s('hip_extension'), x('leg_curl'), x('calf'), x(ABS), x('leg_extension'), x('abduction')], ['leg_curl', 'hip_extension']),
    legsC: day('Legs C', 'Legs', 'Quads, glutes, calves', 'Machines and single-leg work, so your back rests from the heavy squats and hinges.',
        [m('leg_press'), s('hip_extension'), s('lunge'), x('leg_curl'), x('leg_extension'), x('calf'), x('crunch'), x('abduction')], ['leg_extension']),

    // Upper body
    upperA: day('Upper A', 'Upper', 'Chest, back, shoulders, arms', 'Pushes and pulls take turns, so one side rests while the other works.',
        [m('horizontal_press'), m('row'), s('shoulder_press'), s('vertical_pull'), x('lateral_raise'), x('curl'), x('pushdown'), x('rear_delt')], ['lateral_raise', 'curl']),
    upperB: day('Upper B', 'Upper', 'Back, upper chest, shoulders, arms', 'Back leads this time, with an angled chest press and different grips.',
        [m('vertical_pull'), m('incline_press'), s('row'), x('lateral_raise'), x('overhead_extension'), x('curl'), x('rear_delt'), x('fly')], ['fly', 'pushdown']),
    upperC: day('Shoulders and arms', 'Arms', 'Shoulders, biceps, triceps', 'A lighter day for the muscles that make your shoulders and arms look bigger.',
        [m('shoulder_press'), s('vertical_pull'), x('lateral_raise'), x('curl'), x('overhead_extension'), x('rear_delt'), x('curl'), x('pushdown')], ['curl', 'pushdown']),
    mixed: day('Full body', 'Full', 'Second round for back, chest and legs', 'The big muscles get their second round of the week here, with other exercises than before.',
        [m('vertical_pull'), m('incline_press'), s(['lunge', 'leg_press']), x('leg_curl'), x('lateral_raise'), x('calf'), x(ABS), x('rear_delt')], ['lateral_raise', 'curl']),

    // Full body
    fullA: day('Full body A', 'Full', 'Squat, press, row', 'One big movement for legs, chest and back, then the smaller muscles.',
        [m('squat'), m('horizontal_press'), m('row'), x('leg_curl'), x('lateral_raise'), x('core_brace'), x('curl'), x('pushdown')], ['lateral_raise', 'curl']),
    fullB: day('Full body B', 'Full', 'Hinge, overhead press, pull-down', 'Hips and overhead work lead this time, so nothing is trained the same way twice in a row.',
        [m('hinge'), m('shoulder_press'), m('vertical_pull'), x(['leg_extension', 'lunge']), x('rear_delt'), x('calf'), x(ABS), x('overhead_extension')], ['fly', 'leg_extension']),
    fullC: day('Full body C', 'Full', 'Single leg, incline press, row', 'One leg at a time and an angled press, to fill in what the other days miss.',
        [m(['lunge', 'leg_press']), m('incline_press'), m('row'), s('hip_extension'), x('lateral_raise'), x('curl'), x('calf'), x('core_brace')], ['pushdown', 'lateral_raise']),
    fullD: day('Full body D', 'Full', 'Leg press, chest, pull-down', 'Machines and new grips, so your joints get a break from the heaviest lifts.',
        [m('leg_press'), m(['dip', 'horizontal_press']), m('vertical_pull'), x('leg_curl'), x('rear_delt'), x('curl'), x('overhead_extension'), x('calf')], ['curl', 'fly']),
    // Only two days a week: both days need a chest press.
    twoA: day('Full body A', 'Full', 'Squat, flat press, row', 'With two days, every big muscle has to be trained both times. This day squats, presses flat and rows.',
        [m('squat'), m('horizontal_press'), m('row'), x('leg_curl'), x('lateral_raise'), x('curl'), x('calf'), x('core_brace')], ['curl']),
    twoB: day('Full body B', 'Full', 'Hinge, incline press, pull-down', 'The same muscles from another side: hips, upper chest and lats.',
        [m('hinge'), m('incline_press'), m('vertical_pull'), x(['leg_extension', 'lunge']), x('rear_delt'), x('pushdown'), x(ABS), x('calf')], ['lateral_raise']),

    // Heavy, light, medium
    heavyDay: day('Heavy day', 'Heavy', 'Squat, bench, row', 'The hard day: few reps, heavy weights, long rests. Come rested.',
        [m('squat'), m('horizontal_press'), m('row'), x('core_brace'), x('curl')], ['curl'], 'heavy'),
    lightDay: day('Light day', 'Light', 'Leg press, incline press, pull-down', 'Easy weights and more reps. It keeps you moving while you recover from the heavy day.',
        [s('leg_press'), s('incline_press'), s('vertical_pull'), x('leg_curl'), x('lateral_raise'), x('pushdown'), x('calf')], ['lateral_raise'], 'light'),
    mediumDay: day('Medium day', 'Medium', 'Hinge, overhead press, pull-up', 'In between: solid weights on the lifts the heavy day leaves out.',
        [m('hinge'), m('shoulder_press'), m('vertical_pull'), s('lunge'), x('rear_delt'), x('curl'), x(ABS), x('calf')], ['fly']),

    // Power and size
    heavyUpper: day('Heavy upper', 'Heavy', 'Bench, row, press', 'Few reps with heavy weights. Rest as long as you need.',
        [m('horizontal_press'), m('row'), s('shoulder_press'), s('vertical_pull'), x('curl'), x('lying_extension')], ['curl'], 'heavy'),
    heavyLower: day('Heavy lower', 'Heavy', 'Squat and hip hinge', 'Squat as heavy as you can with good form, then a hip hinge. The rest stays short on purpose.',
        [m('squat'), s('hinge'), x('leg_curl'), x('calf'), x('core_brace'), x('leg_extension')], ['leg_extension'], 'heavy'),
    sizeUpper: day('Size upper', 'Size', 'Chest, back, shoulders, arms', 'More reps and shorter rests than the heavy day, to grow what you made strong.',
        [s('incline_press'), s('vertical_pull'), s('row'), x('fly'), x('lateral_raise'), x('curl'), x('pushdown'), x('rear_delt')], ['lateral_raise', 'fly']),
    sizeLower: day('Size lower', 'Size', 'Quads, glutes, hamstrings, calves', 'No heavy barbell today: legs work hard while your back recovers.',
        [s(['leg_press', 'lunge']), s('hip_extension'), s('lunge'), x('leg_curl'), x('leg_extension'), x('calf'), x(ABS)], ['leg_extension']),
    sizeBack: day('Back and shoulders', 'Back', 'Lats, middle back, side and rear shoulders', 'Everything behind you, for a wide look from the back.',
        [s('vertical_pull'), s('row'), x('pullover'), x('lateral_raise'), x('rear_delt'), s('row'), x('shrug')], ['pullover', 'rear_delt']),
    sizeChest: day('Chest and arms', 'Chest', 'Chest, biceps, triceps', 'Chest first, then biceps and triceps take turns.',
        [s('incline_press'), s('horizontal_press'), x('fly'), x('curl'), x('pushdown'), x('curl'), x('overhead_extension')], ['fly', 'curl']),

    // Push and pull with legs built in
    pushQuadsA: day('Push + quads A', 'Push', 'Chest, shoulders, triceps, quads', 'Everything that pushes: your chest and shoulders, and the front of your legs.',
        [m('horizontal_press'), m('squat'), s('shoulder_press'), x('leg_extension'), x('lateral_raise'), x('pushdown'), x('calf'), x('fly')], ['fly', 'leg_extension']),
    pushQuadsB: day('Push + quads B', 'Push', 'Upper chest, shoulders, triceps, quads', 'Leg press and an angled press lead, so it feels different from the first push day.',
        [m('incline_press'), m('leg_press'), s('lunge'), x('lateral_raise'), x('overhead_extension'), x('fly'), x('calf')], ['lateral_raise', 'pushdown']),
    pullHamsA: day('Pull + hamstrings A', 'Pull', 'Back, biceps, hamstrings, glutes', 'Everything that pulls: your back and biceps, and the back of your legs.',
        [m('hinge'), m('vertical_pull'), s('row'), x('leg_curl'), x('rear_delt'), x('curl'), x(ABS)], ['pullover', 'curl']),
    pullHamsB: day('Pull + hamstrings B', 'Pull', 'Back, biceps, glutes', 'Rowing and hip thrusts lead, which is easier on your lower back than the first pull day.',
        [m('row'), m('hip_extension'), s('vertical_pull'), x('leg_curl'), x('curl'), x('rear_delt'), x('core_brace')], ['curl', 'leg_curl']),

    // Torso and limbs
    torsoA: day('Torso A', 'Torso', 'Chest, back, shoulders', 'Chest and back take turns. Your arms get a day of their own, so nothing holds them back there.',
        [m('horizontal_press'), m('row'), s('shoulder_press'), s('vertical_pull'), x('lateral_raise'), x('fly'), x('rear_delt')], ['fly', 'pullover']),
    torsoB: day('Torso B', 'Torso', 'Lats, upper chest, shoulders', 'Lats and upper chest lead this time.',
        [m('vertical_pull'), m('incline_press'), s('row'), s(['dip', 'horizontal_press']), x('lateral_raise'), x('rear_delt'), x('pullover')], ['lateral_raise', 'pullover']),
    limbsA: day('Arms and legs A', 'Limbs', 'Quads, hamstrings, biceps, triceps', 'Legs first, then fresh arms: they did not help with any press or row today.',
        [m('squat'), s('hinge'), x('curl'), x('pushdown'), x('leg_curl'), x('calf'), x('curl'), x(ABS)], ['curl', 'pushdown']),
    limbsB: day('Arms and legs B', 'Limbs', 'Glutes, quads, triceps, biceps', 'Leg press and hip work, then a second round for your arms.',
        [m('leg_press'), s('hip_extension'), x('overhead_extension'), x('curl'), x('leg_curl'), x('calf'), x('pushdown'), x('core_brace')], ['leg_extension', 'curl']),

    // Arnold
    chestBackA: day('Chest and back A', 'Chest + back', 'Chest, lats, middle back', 'Press, then pull. One side rests while the other works, which gives a big upper body pump.',
        [m('horizontal_press'), m('vertical_pull'), s('incline_press'), s('row'), x('fly'), x('pullover'), x('crunch')], ['fly', 'pullover']),
    chestBackB: day('Chest and back B', 'Chest + back', 'Middle back, upper chest, lats', 'Rowing and the angled press lead this time.',
        [m('row'), m('incline_press'), s('vertical_pull'), s(['dip', 'horizontal_press']), x('fly'), x('pullover'), x('leg_raise')], ['pullover', 'fly']),
    delArmsA: day('Shoulders and arms A', 'Shoulders + arms', 'Shoulders, biceps, triceps', 'One heavy press, then sides, rears and arms.',
        [m('shoulder_press'), x('lateral_raise'), x('curl'), x('overhead_extension'), x('rear_delt'), x('curl'), x('pushdown'), x('wrist')], ['lateral_raise', 'curl']),
    delArmsB: day('Shoulders and arms B', 'Shoulders + arms', 'Triceps, biceps, side and rear shoulders', 'Heavy triceps lead this time, and your shoulders get the lighter work.',
        [s('close_press'), s('shoulder_press'), x('curl'), x('lateral_raise'), x('rear_delt'), x('curl'), x('overhead_extension')], ['pushdown', 'lateral_raise']),

    // One area per day
    chest: day('Chest', 'Chest', 'Chest and triceps', 'Flat press for weight, angled press for the upper chest, then flyes to finish.',
        [m('horizontal_press'), s('incline_press'), x('fly'), s('dip'), x('pushdown'), x('fly'), x('overhead_extension')], ['fly']),
    back: day('Back', 'Back', 'Lats, middle back, biceps', 'Width first, thickness second, biceps last.',
        [m('vertical_pull'), s('row'), s('row'), x('pullover'), x('curl'), x('rear_delt'), x('shrug')], ['pullover', 'curl']),
    shoulders: day('Shoulders', 'Shoulders', 'Front, side and rear shoulders', 'One heavy press, then most of the work for the side and rear, which presses miss.',
        [m('shoulder_press'), x('lateral_raise'), x('rear_delt'), x('lateral_raise'), x('shrug'), x(ABS), x('rear_delt')], ['lateral_raise']),
    arms: day('Arms', 'Arms', 'Biceps and triceps', 'One heavy triceps press, then biceps and triceps take turns.',
        [s('close_press'), x('curl'), x('overhead_extension'), x('curl'), x('pushdown'), x('curl'), x('wrist')], ['curl', 'pushdown']),

    // Glutes and legs first
    glutesA: day('Glutes and hamstrings', 'Glutes', 'Glutes, hamstrings, hips', 'Hip thrusts first, when you can push the most weight. Then the back of your legs.',
        [m('hip_extension'), s('hinge'), s('lunge'), x('leg_curl'), x('abduction'), x('calf'), x(ABS)], ['abduction', 'hip_extension']),
    glutesB: day('Quads and glutes', 'Quads', 'Quads, glutes, calves', 'Squats first, then more glute work from another angle.',
        [m('squat'), s('hip_extension'), s('leg_press'), x('leg_extension'), x('abduction'), x('calf'), x('core_brace')], ['leg_extension', 'abduction']),
    glutesC: day('Glute finisher', 'Glutes', 'Glutes and hips', 'Lighter weights and more reps, one leg at a time. No heavy barbell.',
        [s('lunge'), s('hip_extension'), x('leg_curl'), x('abduction'), x('leg_extension'), x('calf')], ['abduction'], 'light'),
} satisfies Record<string, DayTemplate>;

export type DayKey = keyof typeof DAYS;
export const dayTemplate = (key: string): DayTemplate => DAYS[key as DayKey];

export interface SplitInfo {
    label: string;
    hint: string;
    icon: string;
    /** Weeks by number of training days. */
    weeks: Partial<Record<number, DayKey[]>>;
    /** The lowest level this is sensible for. */
    from: Level;
    goals?: Goal[];
    /** Muscles this split is about: they get extra sets. */
    focus?: Focus[];
    /** Said openly when picked. */
    note?: (days: number) => string | undefined;
}

export const SPLITS: Record<Split, SplitInfo> = {
    full_body: {
        label: 'Full body', hint: 'Every muscle, every workout', icon: 'body', from: 'beginner', goals: ['general_fitness', 'cut', 'endurance'],
        weeks: { 2: ['twoA', 'twoB'], 3: ['fullA', 'fullB', 'fullC'], 4: ['fullA', 'fullB', 'fullC', 'fullD'], 5: ['fullA', 'fullB', 'fullC', 'fullD', 'mixed'] },
    },
    heavy_light: {
        label: 'Heavy / Light / Medium', hint: 'Full body with one hard day', icon: 'pulse', from: 'beginner', goals: ['strength', 'powerbuilding'],
        weeks: { 3: ['heavyDay', 'lightDay', 'mediumDay'] },
    },
    upper_lower: {
        label: 'Upper / Lower', hint: 'Upper body one day, legs the next', icon: 'swap-vertical', from: 'beginner', goals: ['hypertrophy', 'cut', 'strength'],
        weeks: { 2: ['upperA', 'legsA'], 3: ['upperA', 'legsA', 'mixed'], 4: ['upperA', 'legsA', 'upperB', 'legsB'], 5: ['upperA', 'legsA', 'upperB', 'legsB', 'upperC'], 6: ['upperA', 'legsA', 'upperB', 'legsB', 'upperC', 'legsC'] },
        note: days => (days === 2 ? 'With 2 days, each muscle is trained only once a week. Full body trains everything twice.' : undefined),
    },
    power_size: {
        label: 'Power + Size', hint: 'Heavy days and muscle days (PHUL / PHAT)', icon: 'flash', from: 'intermediate', goals: ['powerbuilding', 'strength', 'bulk'],
        weeks: { 4: ['heavyUpper', 'heavyLower', 'sizeUpper', 'sizeLower'], 5: ['heavyUpper', 'heavyLower', 'sizeBack', 'sizeLower', 'sizeChest'] },
    },
    push_pull_legs: {
        label: 'Push / Pull / Legs', hint: 'Muscles that work together train together', icon: 'git-branch', from: 'beginner', goals: ['bulk', 'hypertrophy', 'powerbuilding'],
        weeks: { 3: ['pushA', 'pullA', 'legsA'], 4: ['pushA', 'pullA', 'legsA', 'mixed'], 5: ['pushA', 'pullA', 'legsA', 'upperB', 'legsB'], 6: ['pushA', 'pullA', 'legsA', 'pushB', 'pullB', 'legsB'] },
        note: days => (days === 3 ? 'With 3 days, each muscle is trained about once a week. Full body would train everything more often.' : undefined),
    },
    push_pull: {
        label: 'Push / Pull', hint: 'Two kinds of days, legs included in both', icon: 'repeat', from: 'intermediate', goals: ['hypertrophy', 'cut', 'bulk'],
        weeks: { 2: ['pushQuadsA', 'pullHamsA'], 4: ['pushQuadsA', 'pullHamsA', 'pushQuadsB', 'pullHamsB'] },
        note: days => (days === 2 ? 'With 2 days, each muscle is trained only once a week. Full body trains everything twice.' : undefined),
    },
    torso_limbs: {
        label: 'Torso / Limbs', hint: 'Fresh arms: they get their own days with legs', icon: 'accessibility', from: 'intermediate', goals: ['hypertrophy', 'bulk'],
        weeks: { 3: ['torsoA', 'limbsA', 'mixed'], 4: ['torsoA', 'limbsA', 'torsoB', 'limbsB'] },
    },
    arnold: {
        label: 'Arnold split', hint: 'Chest + back, shoulders + arms, legs', icon: 'trophy', from: 'intermediate', goals: ['bulk', 'hypertrophy'],
        weeks: { 3: ['chestBackA', 'delArmsA', 'legsA'], 4: ['chestBackA', 'delArmsA', 'legsA', 'mixed'], 5: ['chestBackA', 'legsA', 'delArmsA', 'chestBackB', 'legsB'], 6: ['chestBackA', 'delArmsA', 'legsA', 'chestBackB', 'delArmsB', 'legsB'] },
        note: days => (days === 3 ? 'With 3 days, each muscle is trained about once a week. This split shines with 6 days.' : undefined),
    },
    body_part: {
        label: 'One muscle a day', hint: 'The classic bro split', icon: 'calendar', from: 'intermediate', goals: ['bulk'],
        weeks: { 4: ['chest', 'back', 'legsA', 'delArmsA'], 5: ['chest', 'back', 'legsA', 'shoulders', 'arms'], 6: ['chest', 'back', 'legsA', 'shoulders', 'arms', 'legsB'] },
        note: () => 'Each muscle gets one big day a week. That works, but twice a week usually builds muscle faster.',
    },
    upper_focus: {
        label: 'Upper body focus', hint: 'More chest, back and arms, legs once', icon: 'arrow-up-circle', from: 'beginner', focus: ['chest', 'back'],
        weeks: { 3: ['upperA', 'legsA', 'upperB'], 4: ['pushA', 'pullA', 'legsA', 'upperB'], 5: ['pushA', 'pullA', 'legsA', 'chestBackB', 'delArmsA'] },
        note: () => 'Legs get one day a week here. That keeps them, but they will grow slower than your upper body.',
    },
    lower_focus: {
        label: 'Glutes and legs focus', hint: 'More glute, quad and hamstring days', icon: 'arrow-down-circle', from: 'beginner', focus: ['glutes'],
        weeks: { 3: ['glutesA', 'upperA', 'glutesB'], 4: ['glutesA', 'upperA', 'glutesB', 'upperB'], 5: ['glutesA', 'upperA', 'glutesB', 'upperB', 'glutesC'] },
        note: days => (days === 3 ? 'Your upper body gets one day a week here. A fourth day would give it a second one.' : undefined),
    },
};

export const SPLIT_ORDER = Object.keys(SPLITS) as Split[];
export const SPLIT_LABEL = Object.fromEntries(SPLIT_ORDER.map(k => [k, SPLITS[k].label])) as Record<Split, string>;
export const splitDays = (split: Split) => Object.keys(SPLITS[split].weeks).map(Number);
export const splitFits = (split: Split, days: number) => !!SPLITS[split].weeks[days];

/** The muscle a movement is mainly for, before a real exercise is chosen. */
export const PRIMARY: Partial<Record<Pattern, Muscle>> = {
    horizontal_press: 'chest', incline_press: 'chest', fly: 'chest', dip: 'chest', vertical_pull: 'lats', row: 'upper_back', pullover: 'lats',
    shoulder_press: 'front_delts', lateral_raise: 'side_delts', rear_delt: 'rear_delts', curl: 'biceps',
    pushdown: 'triceps', overhead_extension: 'triceps', close_press: 'triceps', lying_extension: 'triceps',
    squat: 'quads', leg_press: 'quads', lunge: 'quads', leg_extension: 'quads', hinge: 'hamstrings', leg_curl: 'hamstrings', hip_extension: 'glutes', calf: 'calves',
    core_brace: 'abs', crunch: 'abs', leg_raise: 'abs', rotation: 'obliques', abduction: 'abductors', adduction: 'adductors',
};

const AREAS: { label: string; muscles: Muscle[] }[] = [
    { label: 'chest', muscles: ['chest'] }, { label: 'back', muscles: ['lats', 'upper_back'] }, { label: 'quads', muscles: ['quads'] },
    { label: 'hamstrings and glutes', muscles: ['hamstrings', 'glutes'] },
];

/** How many days a week the big muscles are trained, on average. */
export function weeklyFrequency(split: Split, days: number): number {
    const keys = SPLITS[split].weeks[days] ?? [];
    const hits = AREAS.map(area => keys.filter(key => dayTemplate(key).slots.slice(0, 6).some(([p]) => [p].flat().some(q => area.muscles.includes(PRIMARY[q] as Muscle)))).length);
    return hits.reduce((a, b) => a + b, 0) / AREAS.length;
}

const LEVEL: Record<Level, number> = { beginner: 0, intermediate: 1, advanced: 2 };
export type Fit = 'best' | 'good' | 'ok';
export interface SplitChoice { split: Split; fit: Fit; score: number; reasons: string[] }

export interface SplitWish { days: number; level: Level; goal: Goal; focus?: Focus[] }

const LEG_FOCUS: Focus[] = ['glutes', 'quads', 'hamstrings'];
const UPPER_FOCUS: Focus[] = ['chest', 'back', 'shoulders', 'arms'];

/** Every split that works with this many days, the most suitable first. */
export function rankSplits({ days, level, goal, focus = [] }: SplitWish): SplitChoice[] {
    const ranked = SPLIT_ORDER.filter(split => splitFits(split, days)).map(split => {
        const info = SPLITS[split];
        const often = weeklyFrequency(split, days);
        const reasons: string[] = [];
        // Twice a week per muscle is the big one. More than that adds little.
        let score = Math.min(often, 2) * 30 - Math.max(0, often - 3) * 4;
        reasons.push(often >= 1.9 ? 'Big muscles twice a week' : often >= 1.4 ? 'Most muscles more than once a week' : 'Each muscle about once a week');

        if (LEVEL[level] < LEVEL[info.from]) score -= 16;
        else if (level === 'beginner' && info.from === 'beginner') {
            score += split === 'full_body' ? 12 : split === 'upper_lower' ? 9 : 3;
            if (split === 'full_body' || split === 'upper_lower') reasons.push('Easy to learn');
        }
        if (split === 'full_body') score += days <= 3 ? 10 : days >= 5 ? -14 : 0; // 5 days leaves little rest between leg work
        if (split === 'push_pull_legs' && days === 6) score += 4;
        if (info.goals?.includes(goal)) {
            score += 10 - info.goals.indexOf(goal) * 2;
            reasons.push('Suits your goal');
        }
        if (split === 'lower_focus') score += focus.some(f => LEG_FOCUS.includes(f)) ? 22 : -14;
        if (split === 'upper_focus') score += focus.length > 0 && focus.every(f => UPPER_FOCUS.includes(f)) ? 14 : -10;
        if (focus.includes('arms') && ['torso_limbs', 'arnold'].includes(split)) score += 6;
        if (split.endsWith('focus') && score > 60) reasons.push('Matches the muscles you picked');
        return { split, score, reasons };
    }).sort((a, b) => b.score - a.score);
    const top = ranked[0]?.score ?? 0;
    return ranked.map((r, i) => ({ ...r, fit: i === 0 ? 'best' as const : r.score >= top - 18 ? 'good' as const : 'ok' as const }));
}

export const bestSplit = (wish: SplitWish): Split => rankSplits(wish)[0]?.split ?? 'full_body';
