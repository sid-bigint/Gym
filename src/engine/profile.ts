/**
 * Works out what an exercise is from its name, equipment and target muscle: the movement, the grip,
 * the angle, which muscles it trains and what you need for it. Everything else in the engine
 * (plans, swaps, suggestions, search) is built on this.
 */
import { STAPLES } from './staples';

export type Muscle =
    | 'chest' | 'lats' | 'upper_back' | 'traps' | 'lower_back'
    | 'front_delts' | 'side_delts' | 'rear_delts'
    | 'biceps' | 'triceps' | 'forearms'
    | 'quads' | 'hamstrings' | 'glutes' | 'calves' | 'adductors' | 'abductors'
    | 'abs' | 'obliques';

export type Pattern =
    | 'horizontal_press' | 'incline_press' | 'decline_press' | 'dip' | 'fly'
    | 'vertical_pull' | 'row' | 'pullover' | 'shrug' | 'back_extension'
    | 'shoulder_press' | 'lateral_raise' | 'front_raise' | 'rear_delt' | 'upright_row' | 'rotator'
    | 'curl' | 'pushdown' | 'overhead_extension' | 'lying_extension' | 'kickback' | 'close_press' | 'wrist' | 'carry'
    | 'squat' | 'leg_press' | 'lunge' | 'leg_extension' | 'hinge' | 'hip_extension' | 'leg_curl'
    | 'calf' | 'abduction' | 'adduction'
    | 'core_brace' | 'crunch' | 'leg_raise' | 'rotation'
    | 'power' | 'cardio' | 'stretch' | 'skill' | 'other';

export type Grip = 'wide' | 'close' | 'neutral' | 'underhand' | 'standard';
export type Need =
    | 'barbell' | 'dumbbell' | 'cable' | 'machine' | 'kettlebell' | 'band'
    | 'bench' | 'pullup_bar' | 'dip_bars' | 'extras';

/** The part of an exercise the engine needs. Rows from the database fit this. */
export interface EngineExercise {
    id: number;
    name: string;
    muscleGroup: string;
    type: string;
    target?: string;
    isCustom?: boolean;
    images?: string[];
}

export interface Profile {
    pattern: Pattern;
    grip: Grip;
    unilateral: boolean;
    /** Share of a set each muscle gets, 1 = the muscle the exercise is for. */
    muscles: Partial<Record<Muscle, number>>;
    primary: Muscle | null;
    compound: boolean;
    /** 1 anyone, 2 some practice, 3 advanced. */
    level: 1 | 2 | 3;
    needs: Need[];
    /** 0-100, how sensible a default choice this is. */
    score: number;
    /** Held for seconds instead of counted in reps. */
    timed: boolean;
    /** What the "reps" number means. Steady cardio counts minutes. */
    unit: 'reps' | 'sec' | 'min';
    aliases: string[];
}

export const MUSCLE_LABEL: Record<Muscle, string> = {
    chest: 'Chest', lats: 'Lats', upper_back: 'Upper back', traps: 'Traps', lower_back: 'Lower back',
    front_delts: 'Front shoulders', side_delts: 'Side shoulders', rear_delts: 'Rear shoulders',
    biceps: 'Biceps', triceps: 'Triceps', forearms: 'Forearms',
    quads: 'Quads', hamstrings: 'Hamstrings', glutes: 'Glutes', calves: 'Calves',
    adductors: 'Inner thighs', abductors: 'Outer hips', abs: 'Abs', obliques: 'Obliques',
};

const PATTERN_MUSCLES: Partial<Record<Pattern, Partial<Record<Muscle, number>>>> = {
    horizontal_press: { chest: 1, triceps: 0.5, front_delts: 0.5 },
    incline_press: { chest: 1, front_delts: 0.6, triceps: 0.5 },
    decline_press: { chest: 1, triceps: 0.5, front_delts: 0.3 },
    dip: { chest: 0.8, triceps: 0.8, front_delts: 0.4 },
    fly: { chest: 1, front_delts: 0.2 },
    vertical_pull: { lats: 1, biceps: 0.5, upper_back: 0.4, forearms: 0.2 },
    row: { upper_back: 1, lats: 0.7, biceps: 0.5, rear_delts: 0.4 },
    pullover: { lats: 1, chest: 0.2, triceps: 0.1 },
    shrug: { traps: 1, forearms: 0.3 },
    back_extension: { lower_back: 1, glutes: 0.5, hamstrings: 0.4 },
    shoulder_press: { front_delts: 1, side_delts: 0.5, triceps: 0.5 },
    lateral_raise: { side_delts: 1, traps: 0.2 },
    front_raise: { front_delts: 1 },
    rear_delt: { rear_delts: 1, upper_back: 0.4 },
    upright_row: { side_delts: 0.8, traps: 0.8, biceps: 0.3 },
    rotator: { rear_delts: 0.4 },
    curl: { biceps: 1, forearms: 0.3 },
    pushdown: { triceps: 1 },
    overhead_extension: { triceps: 1 },
    lying_extension: { triceps: 1 },
    kickback: { triceps: 1 },
    close_press: { triceps: 1, chest: 0.6, front_delts: 0.4 },
    wrist: { forearms: 1 },
    carry: { forearms: 1, traps: 0.6, obliques: 0.5 },
    squat: { quads: 1, glutes: 0.7, adductors: 0.3, lower_back: 0.2 },
    leg_press: { quads: 1, glutes: 0.6 },
    lunge: { quads: 0.9, glutes: 0.9, hamstrings: 0.3, adductors: 0.2 },
    leg_extension: { quads: 1 },
    hinge: { hamstrings: 1, glutes: 0.9, lower_back: 0.6, forearms: 0.2 },
    hip_extension: { glutes: 1, hamstrings: 0.4 },
    leg_curl: { hamstrings: 1 },
    calf: { calves: 1 },
    abduction: { abductors: 1, glutes: 0.4 },
    adduction: { adductors: 1 },
    core_brace: { abs: 1, obliques: 0.5 },
    crunch: { abs: 1 },
    leg_raise: { abs: 1, obliques: 0.2 },
    rotation: { obliques: 1, abs: 0.6 },
};

const COMPOUND = new Set<Pattern>([
    'horizontal_press', 'incline_press', 'decline_press', 'dip', 'vertical_pull', 'row', 'shoulder_press',
    'close_press', 'upright_row', 'squat', 'leg_press', 'lunge', 'hinge', 'hip_extension', 'power',
]);

const STRETCH = /\bstretch|\bpose\b|toe touch|circles\b|pelvic tilt|^roller (?!body saw|reverse crunch)|sphinx|facing dog|hug k|cat stretch|spine twist|balance board|90\/90|dorsiflexion|exercise ball hug|arm ups|runners/;
const POWER = /\bclean\b|snatch|\bjerk\b|thruster|\bswing\b|high pull|get up|tire flip|sledge|\bslam\b|push press|jump|\bhops?\b|plyo|clap push|depth|quick feet|medicine ball (?!close|supine)|speed squat|chest (pass|push)/;
const SKILL = /planche|maltese|(front|back) lever|\bflag\b|muscle[- ]?up|skin the cat|l-sit|v-sit|stalder|impossible|one arm chin|korean|handstand(?! push)|rope climb|one hand pull/;

function patternOf(n: string, target: string, category: string, type: string): Pattern {
    if (STRETCH.test(n)) return 'stretch';
    if (target === 'cardiovascular system' || category.startsWith('cardio')) return 'cardio';
    if (SKILL.test(n)) return 'skill';
    if (POWER.test(n)) return 'power';
    if (/farmers? (walk|carry)|suitcase|overhead carry/.test(n)) return 'carry';
    if (/wrist|finger curl|gripper|hand squeeze|plate pinch|pronation|supination/.test(n)) return 'wrist';
    // Two exercises glued together are poor building blocks for a plan.
    if (/(squat|lunge|step[- ]up).*(curl|press\b|extension|row)|curl.*(press|squat|lunge)|squat to|squat row/.test(n) && type !== 'machine' && !/hack|leg press|squatting row/.test(n)) return 'other';

    const pull = /pull[- ]?ups?\b|chin[- ]?ups?\b|\bchin\b|pull ?down/;
    const pushUp = /push[- ]?ups?\b/;

    switch (target) {
        case 'serratus anterior': return 'other';
        case 'pectorals':
            if (/pullover/.test(n)) return 'pullover';
            if (/\bfl(y|yes)\b|cross-?over|inner chest|svend|squeeze|breeding|lateral bent/.test(n)) return 'fly';
            if (/\bdips?\b/.test(n)) return 'dip';
            if (pushUp.test(n)) return /decline|pike/.test(n) ? 'incline_press' : /incline/.test(n) ? 'decline_press' : 'horizontal_press';
            if (/bike|wipers|push and pull/.test(n)) return 'other';
            return /incline/.test(n) ? 'incline_press' : /decline/.test(n) ? 'decline_press' : /press|bench/.test(n) ? 'horizontal_press' : 'other';
        case 'lats':
            if (/pullover|straight arm|incline pushdown/.test(n)) return 'pullover';
            if (pull.test(n)) return 'vertical_pull';
            return /\brow\b/.test(n) ? 'row' : 'other';
        case 'upper back':
            if (pull.test(n)) return 'vertical_pull';
            if (/rear delt|rear fly|y-raise/.test(n)) return 'rear_delt';
            return /\brow\b/.test(n) ? 'row' : 'other';
        case 'traps': return /shrug/.test(n) ? 'shrug' : 'other';
        case 'spine':
            if (/deadlift/.test(n)) return 'hinge';
            return /extension|superman/.test(n) ? 'back_extension' : 'other';
        case 'delts':
            if (/rotation|cuban/.test(n)) return 'rotator';
            if (/rear|revers(e|)[ -]fly|t-raise|face pull|pull apart|anti gravity/.test(n)) return 'rear_delt';
            if (/upright row/.test(n)) return 'upright_row';
            if (/front|forward/.test(n)) return 'front_raise';
            if (/lateral|side lying one hand|full can|iron cross/.test(n)) return 'lateral_raise';
            if (/press|shoulder$/.test(n)) return 'shoulder_press';
            return /raise/.test(n) ? 'lateral_raise' : 'other';
        case 'biceps':
            if (pull.test(n)) return 'vertical_pull';
            return /curl/.test(n) ? 'curl' : 'other';
        case 'triceps':
            if (/handstand/.test(n)) return 'shoulder_press';
            if (/\bdips?\b/.test(n)) return 'dip';
            if (pushUp.test(n)) return /side|lower arms/.test(n) ? 'other' : 'close_press';
            if (/pushdown/.test(n)) return 'pushdown';
            if (/kickback|rear drive/.test(n)) return 'kickback';
            if (/overhead|french|behind neck|(seated|standing).*extension/.test(n) && !/bent over/.test(n)) return 'overhead_extension';
            if (/extension|skull|elbow press|tate|lying back/.test(n)) return 'lying_extension';
            return /press/.test(n) ? 'close_press' : 'other';
        case 'calves': return /reverse|toe raise/.test(n) ? 'other' : /calf|calves/.test(n) ? 'calf' : 'other';
        case 'abductors': return 'abduction';
        case 'adductors': return 'adduction';
        case 'abs':
            if (/crunch|sit[- ]?up|curl-up|cocoon|otis/.test(n) && !/twist|side|oblique|cross|reverse|bicycle/.test(n)) return 'crunch';
            if (/pallof|roll(er)?out|plank|dead bug|bird dog|hollow|fallout|body saw|shoulder tap|power point/.test(n)) return 'core_brace';
            if (/twist|russian|windmill|oblique|side|landmine|air bike|bicycle|elbow|cross|heel|wood|lift|180|windshield|carry/.test(n)) return 'rotation';
            if (/raise|reverse crunch|toes to|pike|pull[- ]in|v-up|knife|butt-ups|bottoms|dragon/.test(n)) return 'leg_raise';
            return 'other';
    }

    // Legs
    if (/leg extension|sissy/.test(n)) return 'leg_extension';
    if (/leg curl|femoral|glute-ham|prone hamstring|hamstring curl|platform slide/.test(n)) return 'leg_curl';
    if (/leg press|one leg press|leg wide press/.test(n)) return 'leg_press';
    if (/abduct|monster walk/.test(n)) return 'abduction';
    if (/lunge|split squat|step-?up|cossack|curtsey/.test(n)) return 'lunge';
    if (/deadlift|good morning|rack pull|pull through/.test(n)) return 'hinge';
    if (/squat|pistol|wall sit/.test(n)) return 'squat';
    if (/bridge|thrust|hip lift|lying lifting|hip extension|reverse hyper|kickback/.test(n)) return 'hip_extension';
    return customPattern(n, category);
}

/** Exercises the user made have no target muscle, only a category and whatever name they typed. */
function customPattern(n: string, category: string): Pattern {
    if (category === 'core') return /twist|side/.test(n) ? 'rotation' : /raise/.test(n) ? 'leg_raise' : /plank|hold/.test(n) ? 'core_brace' : 'crunch';
    if (category === 'chest') return patternOf(n, 'pectorals', '', '') === 'other' ? 'horizontal_press' : patternOf(n, 'pectorals', '', '');
    if (category === 'back') return /shrug/.test(n) ? 'shrug' : /pull ?(up|down)|chin/.test(n) ? 'vertical_pull' : /deadlift/.test(n) ? 'hinge' : /extension/.test(n) ? 'back_extension' : 'row';
    if (category === 'shoulders') return patternOf(n, 'delts', '', '') === 'other' ? 'shoulder_press' : patternOf(n, 'delts', '', '');
    if (category === 'arms') return /tri|push ?down|extension|skull|kick|dip/.test(n) ? (patternOf(n, 'triceps', '', '') === 'other' ? 'pushdown' : patternOf(n, 'triceps', '', '')) : 'curl';
    if (category === 'legs') return /calf|calves/.test(n) ? 'calf' : /curl/.test(n) ? 'leg_curl' : /extension/.test(n) ? 'leg_extension' : /press/.test(n) ? 'leg_press' : 'other';
    return 'other';
}

function gripOf(n: string, pattern: Pattern): Grip {
    if (/pro lat bar/.test(n)) return 'wide';
    if (/reverse[- ]grip|revers grip|underhand|chin[- ]?up|supinated|biceps pull-?up/.test(n)) return 'underhand';
    if (/neutral|parallel|hammer|palms?[- ]in|twin handle/.test(n)) return 'neutral';
    if (/\bclose|narrow|v-bar|diamond|inner/.test(n)) return 'close';
    if (/wide/.test(n)) return 'wide';
    if (/rope/.test(n) && (pattern === 'curl' || pattern === 'row' || pattern === 'vertical_pull')) return 'neutral';
    if (/\breverse\b/.test(n) && pattern === 'curl') return 'wide'; // overhand curl; labelled separately
    return 'standard';
}

function needsOf(n: string, type: string, pattern: Pattern): Need[] {
    const needs = new Set<Need>();
    const byType: Record<string, Need> = {
        barbell: 'barbell', dumbbell: 'dumbbell', cable: 'cable', machine: 'machine', kettlebell: 'kettlebell', band: 'band',
    };
    if (byType[type]) needs.add(byType[type]);
    if (type === 'other') needs.add('extras');
    if (/ball|bosu|suspended|\bring\b|strap|wheel|arm blaster|step ?box|on box/.test(n)) needs.add('extras');
    if (type === 'cable' || type === 'machine') return [...needs];

    if (/pull[- ]?up|chin[- ]?up|\bchin\b|hanging|toes to bar|windshield/.test(n) || (pattern === 'skill' && /lever|muscle|skin/.test(n))) needs.add('pullup_bar');
    if (/inverted row|captains chair|parallel bars|\bflag\b/.test(n)) needs.add('dip_bars');
    if (pattern === 'dip' && !/bench|floor|elbow/.test(n)) needs.add('dip_bars');
    if (type !== 'bodyweight' && /bench|incline|decline|preacher|hyperextension|glute-ham|spider|hip thrust|dragon/.test(n) && !/resistance band|push[- ]?up/.test(n)) needs.add('bench');
    if (type === 'bodyweight' && /hyperextension|glute-ham|decline (sit|crunch)|flat bench|on bench|dragon/.test(n)) needs.add('bench');
    if (type === 'dumbbell' && (pattern === 'fly' || pattern === 'pullover' || /lying(?!.*floor)|split squat|step-?up|femoral/.test(n))) needs.add('bench');
    return [...needs];
}

const ODD = /v\. ?\d|\(fe?male\)|\(male\)|\bpov\b|#\d+|exercise ball|stability ball|bosu|arm blaster|stork|bowling|on knees|behind (the )?(head|neck)|guillotine|variation|_|jefferson|zercher|bradford|skier|partner|throw down|twisting|bent press|frankenstein|rotational|one arm.*side/;

function levelOf(n: string, type: string, pattern: Pattern): 1 | 2 | 3 {
    if (pattern === 'skill' || /pistol|one arm (dip|push|pull|chin)|single arm push|archer|handstand|dragon|toes to bar|windshield|glute-ham|inverse leg curl|overhead squat|snatch|clean|jerk|get up|clap|side plank hip/.test(n)) return 3;
    if (/assisted|kneeling|knees|incline push/.test(n)) return 1;
    if (pattern === 'dip' || (pattern === 'vertical_pull' && (type === 'bodyweight' || type === 'other'))) return /bench|floor/.test(n) ? 1 : 2;
    if (type === 'barbell' && (pattern === 'squat' || pattern === 'hinge' || pattern === 'row' || pattern === 'power')) return 2;
    return /hanging|roll(er)?out|single leg|one leg|weighted/.test(n) ? 2 : 1;
}

function build(ex: EngineExercise): Profile {
    const n = ex.name.toLowerCase();
    const type = (ex.type || '').toLowerCase();
    const target = (ex.target || '').toLowerCase();
    const category = (ex.muscleGroup || '').toLowerCase();
    const pattern = target ? patternOf(n, target, category, type) : patternOf(n, 'none', category, type);

    const muscles = { ...(PATTERN_MUSCLES[pattern] || {}) };
    if (pattern === 'dip') {
        if (target === 'triceps') Object.assign(muscles, { triceps: 1, chest: 0.5 });
        else Object.assign(muscles, { chest: 1, triceps: 0.7 });
    }
    if (pattern === 'close_press' && target === 'pectorals') Object.assign(muscles, { chest: 1 });
    // The clearly quad- and glute-led deadlifts and squats.
    if (pattern === 'hinge' && /barbell deadlift|trap bar|sumo|rack pull|lever deadlift|smith deadlift|^dumbbell deadlift/.test(n)) Object.assign(muscles, { glutes: 1, hamstrings: 0.8, quads: 0.4, lower_back: 0.7 });
    if (pattern === 'squat' && /front|goblet|hack/.test(n)) Object.assign(muscles, { glutes: 0.6, lower_back: 0.1 });
    if (pattern === 'curl' && (/hammer|reverse|zottman/.test(n))) Object.assign(muscles, { forearms: 0.6 });
    if (pattern === 'vertical_pull' && /chin|underhand|reverse|close|biceps/.test(n)) Object.assign(muscles, { biceps: 0.7 });
    if (pattern === 'row' && /dumbbell incline row|lever|cable seated|inverted/.test(n)) muscles.lower_back = 0;
    else if (pattern === 'row' && /bent[- ]over|pendlay/.test(n) && !/one arm/.test(n)) muscles.lower_back = 0.4;

    const list = (Object.entries(muscles) as [Muscle, number][]).sort((a, b) => b[1] - a[1]);
    const staple = STAPLES[ex.name];
    const odd = ODD.test(n);
    const usable = !['stretch', 'skill', 'other'].includes(pattern);
    const score = staple ? staple.score
        : ex.isCustom ? 45
        : !usable ? 0
        : Math.max(5, (odd ? 12 : 34) - Math.max(0, n.length - 26) * 0.5);

    const minutes = pattern === 'cardio' && (type === 'machine' || /^(run|run \(equipment\)|brisk walk|short stride run)$/.test(n));
    const timed = minutes || /plank(?!.*(twist|tap|jump))|\bhold\b|wall sit|l-sit|v-sit|carry|farmers walk|plate pinch/.test(n) || pattern === 'stretch' || (pattern === 'cardio' && !/burpee|jump(?! rope)|jack|wall ball|mountain/.test(n));
    return {
        pattern,
        grip: gripOf(n, pattern),
        unilateral: /one arm|single[- ](arm|leg)|one leg|one hand|unilateral|split squat|alternat|lunge|step-?up|contralateral|concentration|one-legged|standing hip extension|glute kickback/.test(n),
        muscles,
        primary: list[0]?.[0] ?? null,
        compound: COMPOUND.has(pattern),
        level: levelOf(n, type, pattern),
        needs: needsOf(n, type, pattern),
        score,
        timed,
        unit: minutes ? 'min' : timed ? 'sec' : 'reps',
        aliases: staple?.aliases ?? [],
    };
}

const cache = new Map<string, Profile>();

/** Classifying is cheap, but the lists ask for 1,300 of them at a time. */
export function profileOf(ex: EngineExercise): Profile {
    const key = `${ex.name}|${ex.type}|${ex.target ?? ''}|${ex.muscleGroup}|${ex.isCustom ? 1 : 0}`;
    let profile = cache.get(key);
    if (!profile) {
        profile = build(ex);
        cache.set(key, profile);
    }
    return profile;
}

/** Good enough to be offered: a strength exercise that is not a stretch, skill or odd combination. */
export const isTrainable = (p: Profile) =>
    !['stretch', 'skill', 'other', 'cardio', 'power', 'rotator'].includes(p.pattern) && p.primary !== null;

const GRIP_LABEL: Record<Grip, string> = {
    wide: 'wide grip', close: 'close grip', neutral: 'palms-facing grip', underhand: 'underhand grip', standard: 'regular grip',
};

export const gripLabel = (ex: EngineExercise, p = profileOf(ex)) =>
    p.pattern === 'curl' && p.grip === 'wide' && /reverse/i.test(ex.name) ? 'overhand grip' : GRIP_LABEL[p.grip];
