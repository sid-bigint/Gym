/**
 * Checks the workout engine against the real exercise library.
 * Run with: npx tsx scripts/test-engine.ts
 */
import assert from 'node:assert/strict';
import { alwaysBehind, behind, bestFor, lastText, MAIN_MUSCLES, MAP_ORDER, MapSet, missing, muscleMap, muscleNames, nextExercise, readyText, shown, soreSwaps, todayTip, workoutMuscles, workoutNote } from '../src/engine/muscleMap';
import { test } from 'node:test';
import data from '../src/data/exerciseData.json';
import { PREDEFINED_BUNDLES } from '../src/data/exploreBundles';
import { EXTRA_EXERCISES } from '../src/data/extraExercises';
import { cardioFits, pickCardio } from '../src/engine/cardio';
import { Effort, nextSets, rpeOf } from '../src/engine/effort';
import { canDo, EQUIPMENT_PRESETS } from '../src/engine/equipment';
import { GOAL_ORDER, GOALS } from '../src/engine/goals';
import { buildPlan, extraItem, Focus, FOCUS_MUSCLES, Goal, Level, PlanParams, Preference, rebuildDay, SoreSpot, Split, swapItem, Volume, withDay } from '../src/engine/planner';
import { DAYS, rankSplits, SPLIT_ORDER, splitDays, SPLITS } from '../src/engine/splits';
import { isTrainable, Need, profileOf } from '../src/engine/profile';
import { adaptProgram, exerciseByName, rankPrograms } from '../src/engine/programs';
import { adviseLoad, PastSession } from '../src/engine/progression';
import { searchExercises } from '../src/engine/search';
import { reviewSession, suggestNext, TrainingHistory } from '../src/engine/session';
import { explainChange, findSwaps, flavour } from '../src/engine/similar';
import { STAPLES } from '../src/engine/staples';
import { axisTicks, direction, LoggedSet, strengthTrend, within } from '../src/engine/trend';

const library = [...data.exercises, ...EXTRA_EXERCISES].map((e, i) => ({
    id: i + 1, name: e.name, muscleGroup: e.category, type: e.type, target: e.target,
}));
const find = (name: string) => {
    const e = library.find(x => x.name === name);
    assert.ok(e, `missing: ${name}`);
    return e;
};
const kit = (id: string) => new Set<Need>(EQUIPMENT_PRESETS.find(p => p.id === id)!.needs);
const gym = kit('gym');
const base: PlanParams = { split: 'auto', days: 4, have: gym, minutes: 60, level: 'intermediate', goal: 'hypertrophy' };

test('every curated exercise exists and can be used', () => {
    for (const name of Object.keys(STAPLES)) {
        const p = profileOf(find(name));
        assert.ok(isTrainable(p) || ['cardio', 'power', 'rotator'].includes(p.pattern), `${name} is ${p.pattern}`);
    }
});

test('movements, grips and kit are recognised', () => {
    const expect: [string, string, string, Need[]][] = [
        ['Cable Pulldown (pro Lat Bar)', 'vertical_pull', 'wide', ['cable']],
        ['Cable Lateral Pulldown With V-Bar', 'vertical_pull', 'close', ['cable']],
        ['Chin-Up', 'vertical_pull', 'underhand', ['pullup_bar']],
        ['Barbell Bench Press', 'horizontal_press', 'standard', ['barbell', 'bench']],
        ['Dumbbell Hammer Curl', 'curl', 'neutral', ['dumbbell']],
        ['Barbell Romanian Deadlift', 'hinge', 'standard', ['barbell']],
        ['Lever Lying Leg Curl', 'leg_curl', 'standard', ['machine']],
        ['Push-Up', 'horizontal_press', 'standard', []],
        ['Plank', 'core_brace', 'standard', []],
    ];
    for (const [name, pattern, grip, needs] of expect) {
        const p = profileOf(find(name));
        assert.deepEqual([p.pattern, p.grip, p.needs], [pattern, grip, needs], name);
    }
    assert.equal(profileOf(find('Exercise Ball Lat Stretch')).pattern, 'stretch');
});

test('plans hold up for hundreds of different people', () => {
    const splits: (Split | 'auto')[] = ['auto', ...SPLIT_ORDER];
    const volumes: Volume[] = ['normal', 'less', 'more'];
    const prefers: Preference[] = ['any', 'free', 'machines'];
    const kits: ReadonlySet<Need>[] = [gym, kit('home'), kit('none'), new Set<Need>(['band']), new Set<Need>(['kettlebell']), new Set<Need>(['barbell', 'bench']), new Set<Need>(['machine', 'cable'])];
    const levels: Level[] = ['beginner', 'intermediate', 'advanced'];
    const focuses: Focus[][] = [[], ['back'], ['glutes', 'arms'], ['core'], ['calves', 'chest']];
    const sore: SoreSpot[][] = [[], ['knees'], ['shoulders'], ['lower_back'], ['elbows'], ['knees', 'shoulders', 'lower_back', 'elbows']];
    for (let i = 0; i < 420; i++) {
        const params: PlanParams = {
            split: splits[i % 12], days: 2 + (i % 5 + Math.floor(i / 5)) % 5, have: kits[i % 7], minutes: [30, 45, 60, 75, 90][Math.floor(i / 3) % 5],
            level: levels[Math.floor(i / 2) % 3], goal: GOAL_ORDER[Math.floor(i / 5) % 7], pump: i % 2 === 0, supersets: i % 3 === 0, volume: volumes[Math.floor(i / 4) % 3], prefer: prefers[Math.floor(i / 9) % 3], focus: focuses[Math.floor(i / 4) % 5], avoid: sore[Math.floor(i / 11) % 6], cardio: [0, 5, 10, 15, 20][Math.floor(i / 6) % 5], seed: i % 9,
        };
        const plan = buildPlan(library, params);
        const label = JSON.stringify({ ...params, have: [...params.have] });
        assert.ok(plan.days.length === params.days, `${plan.days.length} days for ${label}`);
        for (const day of plan.days) {
            const ids = day.items.map(x => x.exercise.id);
            assert.equal(new Set(ids).size, ids.length, `twice in one day: ${label}`);
            assert.ok(day.items.length >= 2 && day.items.length <= 10, `${day.items.length} exercises in ${day.name}: ${label}`);
            assert.ok(day.minutes <= params.minutes + 6, `${day.minutes} min in ${day.name}: ${label}`);
            if (params.cardio) assert.ok(day.cardio && day.cardio.minutes <= params.cardio && cardioFits(day.cardio.minutes, params.minutes) && canDo(profileOf(day.cardio.exercise), params.have), `cardio: ${label}`);
            else assert.equal(day.cardio, undefined);
            day.items.forEach((item, k) => {
                if (item.superset) assert.ok([day.items[k - 1], day.items[k + 1]].filter(x => x?.superset === item.superset).length === 1, `lonely superset: ${label}`);
            });
            assert.ok(day.items.filter(x => x.technique === 'pump').length <= (params.pump ? 1 : 0), label);
            for (const item of day.items) {
                const p = profileOf(item.exercise);
                assert.ok(canDo(p, params.have), `${item.exercise.name} needs ${p.needs}: ${label}`);
                assert.ok(isTrainable(p) && p.score >= 40, `${item.exercise.name}: ${label}`);
                assert.ok(!(params.level === 'beginner' && p.level === 3), `${item.exercise.name} for a beginner`);
                assert.ok(item.sets >= 2 && item.sets <= 6 && item.repsMin <= item.repsMax && item.restSeconds >= 30);
                if (params.avoid!.includes('knees')) assert.ok(!['lunge', 'leg_extension'].includes(p.pattern), item.exercise.name);
                if (params.avoid!.includes('shoulders')) assert.ok(!['dip', 'upright_row'].includes(p.pattern), item.exercise.name);
                if (params.avoid!.includes('lower_back')) assert.ok((p.muscles.lower_back ?? 0) < 0.4, item.exercise.name);
            }
        }
    }
});

test('every split works on every number of days it offers', () => {
    for (const split of SPLIT_ORDER) {
        for (const days of splitDays(split)) {
            const plan = buildPlan(library, { ...base, split, days });
            assert.equal(plan.split, split);
            assert.equal(plan.days.length, days);
            assert.equal(new Set(plan.days.map(d => d.key)).size, days, `${split} ${days}: a day comes back`);
            for (const day of plan.days) assert.ok(day.purpose.length > 20 && day.focus.length > 5, day.key);
            // Two days cannot do everything; splits that favour one half say so in their note.
            if (days < 4 || SPLITS[split].focus) continue;
            const low = plan.week.filter(w => w.status === 'low').map(w => `${w.muscle} ${w.sets}/${w.target}`);
            assert.deepEqual(low, [], `${split} ${days} days`);
        }
    }
});

test('every day template is used and has a finisher', () => {
    const used = new Set(SPLIT_ORDER.flatMap(s => Object.values(SPLITS[s].weeks).flat()));
    for (const [key, day] of Object.entries(DAYS)) {
        assert.ok(used.has(key as never), `${key} is never used`);
        assert.ok(day.pump.length > 0 && day.slots.length >= 5, key);
    }
});

test('the recommended split makes sense', () => {
    const best = (days: number, level: Level, goal: Goal = 'hypertrophy', focus: Focus[] = []) => rankSplits({ days, level, goal, focus })[0].split;
    assert.equal(best(2, 'beginner'), 'full_body');
    assert.equal(best(3, 'beginner'), 'full_body');
    assert.equal(best(4, 'beginner'), 'upper_lower');
    assert.equal(best(6, 'intermediate', 'bulk'), 'push_pull_legs');
    assert.equal(best(4, 'intermediate', 'strength'), 'power_size');
    assert.equal(best(4, 'beginner', 'hypertrophy', ['glutes']), 'lower_focus');
    for (const days of [2, 3, 4, 5, 6]) for (const level of ['beginner', 'intermediate', 'advanced'] as Level[]) for (const goal of GOAL_ORDER) {
        const list = rankSplits({ days, level, goal });
        assert.ok(list.length >= 3 && list[0].fit === 'best' && list.every(x => x.reasons.length > 0));
        assert.notEqual(list[0].split, 'body_part');
    }
});

test('goals really change the plan', () => {
    const plan = (goal: Goal, extra: Partial<PlanParams> = {}) => buildPlan(library, { ...base, minutes: 75, split: 'upper_lower', goal, ...GOALS[goal].defaults, ...extra });
    const sets = (goal: Goal) => plan(goal).week.reduce((sum, w) => sum + w.sets, 0);
    assert.ok(sets('bulk') > sets('hypertrophy') && sets('hypertrophy') > sets('cut'), `${sets('bulk')} ${sets('hypertrophy')} ${sets('cut')}`);

    const bulk = plan('bulk');
    assert.ok(bulk.days.every(d => d.items[d.items.length - 1].technique === 'pump' && d.items[d.items.length - 1].repsMin >= 15), 'bulk ends with a pump');
    const cut = plan('cut');
    assert.ok(cut.days.every(d => d.cardio && d.items.some(i => i.superset)), 'cut has cardio and supersets');
    assert.ok(cut.days.every(d => d.items[0].repsMax <= 10), 'cut keeps the first lift heavy');
    assert.ok(plan('strength').days[0].items[0].repsMax <= 6 && plan('strength').days[0].items[0].restSeconds >= 180);
    assert.ok(plan('endurance').days[0].items[0].repsMin >= 12);
    assert.ok(!plan('bulk', { pump: false }).days.some(d => d.items.some(i => i.technique)), 'pump can be switched off');
});

test('the pump finisher uses sensible kit', () => {
    for (const split of SPLIT_ORDER) for (const day of buildPlan(library, { ...base, split, days: splitDays(split)[0], goal: 'bulk', pump: true }).days) {
        for (const item of day.items.filter(i => i.technique)) {
            assert.ok(!profileOf(item.exercise).needs.some(n => n === 'band' || n === 'barbell'), `${day.key}: ${item.exercise.name}`);
        }
    }
});

test('supersets pair muscles that do not tire each other', () => {
    const plan = buildPlan(library, { ...base, supersets: true });
    const single = buildPlan(library, base);
    for (const day of plan.days) {
        const pairs = day.items.filter(i => i.superset);
        assert.ok(pairs.length >= 2, day.key);
        for (const a of pairs) {
            const b = pairs.find(x => x !== a && x.superset === a.superset)!;
            assert.notEqual(profileOf(a.exercise).primary, profileOf(b.exercise).primary);
            assert.equal(a.sets, b.sets);
        }
    }
    const total = (p: typeof plan) => p.days.reduce((sum, d) => sum + d.minutes, 0);
    assert.ok(total(plan) < total(single), 'supersets save time');
    // Taking one half away leaves a normal exercise behind.
    const i = plan.days[0].items.findIndex(x => x.superset);
    const left = withDay(plan, 0, plan.days[0].items.filter((_, k) => k !== i), base).days[0].items;
    assert.ok(left.filter(x => x.superset).length % 2 === 0);
});

test('own choices are respected', () => {
    const free = buildPlan(library, { ...base, prefer: 'free' }).days.flatMap(d => d.items);
    const machines = buildPlan(library, { ...base, prefer: 'machines' }).days.flatMap(d => d.items);
    const share = (items: typeof free) => items.filter(i => profileOf(i.exercise).needs.some(n => n === 'machine' || n === 'cable')).length / items.length;
    assert.ok(share(machines) > 0.75 && share(free) < 0.4, `${share(machines)} ${share(free)}`);

    const sets = (volume: Volume) => buildPlan(library, { ...base, minutes: 75, volume }).week.reduce((s, w) => s + w.sets, 0);
    assert.ok(sets('less') < sets('normal') && sets('normal') < sets('more'));

    const favourites = ['Dumbbell Arnold Press', 'Barbell Preacher Curl', 'Chest Dip', 'Barbell Front Squat', 'Farmers Walk'].map(n => find(n).id);
    for (const split of ['upper_lower', 'full_body', 'push_pull_legs'] as Split[]) {
        const ids = buildPlan(library, { ...base, split, includeIds: favourites }).days.flatMap(d => d.items.map(i => i.exercise.id));
        for (const id of favourites) assert.equal(ids.filter(x => x === id).length, 1, `${split}: ${library[id - 1].name}`);
    }
    const never = buildPlan(library, base).days.flatMap(d => d.items.map(i => i.exercise.id));
    assert.ok(!buildPlan(library, { ...base, excludeIds: new Set(never) }).days.some(d => d.items.some(i => never.includes(i.exercise.id))));

    const plan = buildPlan(library, base);
    const added = withDay(plan, 0, [...plan.days[0].items, extraItem(find('Farmers Walk'), base)], base);
    assert.equal(added.days[0].items.length, plan.days[0].items.length + 1);
    assert.ok(added.days[0].minutes > plan.days[0].minutes);
});

test('a normal gym plan reaches the weekly target for every big muscle', () => {
    for (const days of [3, 4, 5, 6]) {
        const plan = buildPlan(library, { ...base, days });
        const low = plan.week.filter(w => w.status === 'low').map(w => w.muscle);
        assert.deepEqual(low, [], `${days} days`);
    }
});

test('the same movement on two days gets a different exercise', () => {
    const plan = buildPlan(library, { ...base, days: 6, split: 'push_pull_legs', minutes: 75 });
    const names = plan.days.flatMap(d => d.items.map(i => i.exercise.name));
    assert.ok(new Set(names).size >= names.length - 2, 'too many repeats');
    const pulldowns = plan.days.flatMap(d => d.items).filter(i => profileOf(i.exercise).pattern === 'vertical_pull').map(i => flavour(profileOf(i.exercise)));
    assert.equal(new Set(pulldowns).size, pulldowns.length);
});

test('4 days of push pull legs trains every muscle, the big ones twice', () => {
    for (const level of ['beginner', 'intermediate', 'advanced'] as Level[]) {
        for (const cardio of [0, 10]) {
            const plan = buildPlan(library, { ...base, split: 'push_pull_legs', level, cardio, minutes: level === 'advanced' ? 75 : 60 });
            assert.deepEqual(plan.days.map(d => d.name), ['Push A', 'Pull A', 'Legs A', 'Full body']);
            for (const w of plan.week) assert.ok(w.status !== 'low', `${level} ${cardio}: ${w.muscle} ${w.sets}/${w.target}`);
            for (const m of ['chest', 'lats', 'quads', 'hamstrings', 'glutes']) assert.ok(plan.week.find(w => w.muscle === m)!.days >= 2, `${level}: ${m} once`);
            const names = plan.days.flatMap(d => d.items.map(i => i.exercise.name));
            assert.equal(new Set(names).size, names.length, 'an exercise comes back');
        }
    }
});

test('cardio suits the workout before it', () => {
    const after = (names: string[], extra = {}) => pickCardio(library, { have: gym, minutes: 10, goal: 'hypertrophy', lifted: names.map(find), ...extra })!;
    assert.equal(after(['Barbell Full Squat', 'Barbell Romanian Deadlift', 'Lever Leg Extension']).exercise.name, 'Stationary Bike Walk');
    assert.notEqual(after(['Cable Seated Row', 'Pull-Up', 'Barbell Curl']).exercise.name, 'Rowing, Stationary');
    assert.ok(!['Run', 'Walking On Stepmill'].includes(after(['Barbell Bench Press'], { avoid: ['knees'] }).exercise.name));
    assert.equal(after(['Barbell Full Squat', 'Lever Leg Extension'], { goal: 'endurance' }).pace, 'easy');
    assert.equal(after(['Barbell Bench Press'], { goal: 'endurance' }).pace, 'intervals');
    assert.ok(pickCardio(library, { have: kit('none'), minutes: 10, goal: 'hypertrophy', lifted: [] }));
    assert.equal(pickCardio(library, { have: gym, minutes: 0, goal: 'hypertrophy', lifted: [] }), null);
    const bike = find('Stationary Bike Walk');
    assert.ok(findSwaps(bike, library, { have: gym }).length >= 3);
    assert.equal(adviseLoad(bike, [{ daysAgo: 2, sets: [{ weight: 0, reps: 10 }] }], { sets: 1, min: 10, max: 10 }).reps, 10);
});

test('same answers give the same plan, another seed gives another one', () => {
    const names = (seed: number) => buildPlan(library, { ...base, seed }).days.flatMap(d => d.items.map(i => i.exercise.name)).join();
    assert.equal(names(0), names(0));
    assert.notEqual(names(0), names(7));
});

test('a focus adds work for that muscle', () => {
    const sets = (focus: Focus[]) => buildPlan(library, { ...base, minutes: 75, focus }).week;
    for (const focus of ['chest', 'back', 'glutes', 'arms', 'calves', 'shoulders'] as Focus[]) {
        const total = (week: ReturnType<typeof sets>) => week.filter(w => FOCUS_MUSCLES[focus].includes(w.muscle)).reduce((s, w) => s + w.sets, 0);
        assert.ok(total(sets([focus])) > total(sets([])), focus);
    }
});

test('changing one day leaves the others alone', () => {
    const plan = buildPlan(library, base);
    const before = JSON.stringify(plan.days);
    const next = rebuildDay(plan, 1, library, { ...base, seed: 5 });
    assert.equal(JSON.stringify(plan.days), before, 'the old plan was changed');
    assert.deepEqual(next.days[0], plan.days[0]);
    assert.notDeepEqual(next.days[1].items.map(i => i.exercise.name), plan.days[1].items.map(i => i.exercise.name));

    const item = plan.days[0].items[0];
    const swap = findSwaps(item.exercise, library, { have: gym })[0];
    const swapped = withDay(plan, 0, [swapItem(item, swap.exercise, swap.reason, base), ...plan.days[0].items.slice(1)], base);
    assert.equal(swapped.days[0].items[0].exercise.id, swap.exercise.id);
    assert.equal(swapped.days[0].items[0].sets, item.sets);
});

test('wide grip suggests close grip, and the other way round', () => {
    const wide = find('Cable Pulldown (pro Lat Bar)');
    const close = find('Cable Lateral Pulldown With V-Bar');
    const next = (e: typeof wide) => suggestNext({ picked: [{ exercise: e, sets: 3 }], library, have: gym })[0];
    assert.equal(next(wide).exercise.name, close.name);
    assert.equal(profileOf(next(close).exercise).grip, 'wide');
    assert.ok(findSwaps(wide, library, { have: gym }).some(s => s.exercise.id === close.id && /biceps/.test(s.reason)));
});

test('two versions of a movement are enough', () => {
    const picked = ['Cable Pulldown (pro Lat Bar)', 'Cable Lateral Pulldown With V-Bar'].map(n => ({ exercise: find(n), sets: 3 }));
    assert.ok(!suggestNext({ picked, library, have: gym }).some(s => profileOf(s.exercise).pattern === 'vertical_pull'));
});

test('suggestions add something new, fit the kit and never repeat', () => {
    for (const have of [gym, kit('home'), kit('none')]) {
        for (const start of library.filter(e => profileOf(e).score >= 60 && isTrainable(profileOf(e)))) {
            const list = suggestNext({ picked: [{ exercise: start, sets: 3 }], library, have });
            const ids = [start.id, ...list.map(s => s.exercise.id)];
            assert.equal(new Set(ids).size, ids.length, start.name);
            for (const s of list) {
                assert.ok(canDo(profileOf(s.exercise), have), `${start.name} -> ${s.exercise.name}`);
                assert.ok(s.reason.length > 5);
            }
        }
    }
});

test('with nothing picked, muscles trained yesterday are left to rest', () => {
    const history: TrainingHistory = { exercises: new Map(), muscles: { chest: 1, front_delts: 1, lats: 5, quads: 9 } };
    const list = suggestNext({ picked: [], library, have: gym, history });
    assert.ok(!list.some(s => profileOf(s.exercise).primary === 'chest'));
    assert.ok(list.length >= 3);
});

test('swaps can be done and train the same muscles', () => {
    for (const e of library.filter(x => profileOf(x).score >= 50 && isTrainable(profileOf(x)))) {
        for (const have of [gym, kit('home')]) {
            const swaps = findSwaps(e, library, { have });
            for (const s of swaps) {
                assert.ok(canDo(profileOf(s.exercise), have) && s.exercise.id !== e.id && s.match >= 40 && s.match < 100, `${e.name} -> ${s.exercise.name} ${s.match}`);
            }
            if (have === gym) assert.ok(swaps.length >= 1, `no swap for ${e.name}`);
        }
    }
});

test('review notices copies, order and overload', () => {
    const items = ['Dumbbell Fly', 'Barbell Bench Press', 'Dumbbell Bench Press'].map(n => ({ exercise: find(n), sets: 4 }));
    const text = reviewSession(items).map(t => t.text).join(' ');
    assert.match(text, /almost the same/);
    assert.match(text, /earlier/);
    assert.deepEqual(reviewSession([{ exercise: find('Barbell Bench Press'), sets: 3 }, { exercise: find('Cable Seated Row'), sets: 3 }]), []);
});

test('weights go up, hold and come down at the right time', () => {
    const bench = find('Barbell Bench Press');
    const target = { sets: 3, min: 8, max: 10 };
    const s = (daysAgo: number, weight: number, ...reps: number[]): PastSession => ({ daysAgo, sets: reps.map(r => ({ weight, reps: r })) });
    assert.equal(adviseLoad(bench, [], target).weight, null);
    assert.deepEqual(pick(adviseLoad(bench, [s(3, 60, 10, 10, 10)], target)), ['up', 62.5, 8]);
    assert.deepEqual(pick(adviseLoad(bench, [s(3, 60, 10, 9, 8)], target)), ['hold', 60, 9]);
    assert.deepEqual(pick(adviseLoad(bench, [s(3, 60, 7, 6, 5), s(6, 60, 7, 6, 6)], target)), ['lighter', 55, 10]);
    assert.deepEqual(pick(adviseLoad(bench, [s(40, 60, 10, 10, 10)], target)), ['back', 55, 8]);
    assert.deepEqual(pick(adviseLoad(find('Barbell Full Squat'), [s(3, 100, 5, 5, 5, 5, 5)], { sets: 5, min: 5, max: 5 })), ['up', 105, 5]);
    assert.deepEqual(pick(adviseLoad(find('Push-Up'), [s(3, 0, 12, 12, 11)], { sets: 3, min: 10, max: 20 })), ['hold', 0, 12]);
    // A warm-up set must not hide that the heavy sets went well.
    const withWarmup: PastSession = { daysAgo: 2, sets: [{ weight: 20, reps: 10, type: 'Warmup' }, ...s(2, 60, 10, 10, 10).sets] };
    assert.equal(adviseLoad(bench, [withWarmup], target).status, 'up');
    const flat = [2, 5, 8, 11].map(d => s(d, 60, 9, 8, 8));
    assert.equal(adviseLoad(bench, flat, target).stuck, true);
    assert.equal(adviseLoad(bench, [s(2, 65, 9, 8, 8), ...flat], target).stuck, false);
});
const pick = (a: ReturnType<typeof adviseLoad>) => [a.status, a.weight, a.reps];

test('a rating changes the next sets in the right direction', () => {
    const bench = find('Barbell Bench Press');
    const target = { min: 6, max: 10 };
    const next = (weight: number, reps: number, effort: Effort, e = bench) => {
        const n = nextSets(e, { weight, reps }, effort, target);
        return [n.weight, n.reps, n.extraRest];
    };
    assert.deepEqual(next(60, 10, 'easy'), [65, 8, 0], 'every rep and easy: two steps');
    assert.deepEqual(next(60, 8, 'easy'), [62.5, 6, 0]);
    assert.deepEqual(next(20, 10, 'easy'), [22.5, 8, 0], 'two steps would be more than 10%');
    assert.deepEqual(next(60, 8, 'good'), [60, 8, 0]);
    assert.deepEqual(next(60, 8, 'hard'), [60, 7, 0]);
    assert.deepEqual(next(60, 8, 'max'), [60, 6, 30]);
    assert.deepEqual(next(60, 5, 'max'), [57.5, 6, 30], 'just missed: one step down');
    assert.deepEqual(next(100, 3, 'max'), [90, 6, 30], 'far off: 10% down');
    assert.deepEqual(next(60, 5, 'hard'), [57.5, 6, 30]);
    assert.deepEqual(next(0, 12, 'easy', find('Push-Up')), [null, 14, 0]);
    assert.deepEqual(next(0, 30, 'max', find('Plank')), [null, 25, 30]);
    for (const e of library.filter(x => profileOf(x).score >= 70)) {
        for (const effort of ['easy', 'good', 'hard', 'max'] as Effort[]) for (const weight of [0, 2, 12, 80]) for (const reps of [1, 6, 15]) {
            const n = nextSets(e, { weight, reps }, effort, target);
            assert.ok(n.reps >= 1 && n.note.length > 5 && (n.weight === null || n.weight > 0), e.name);
            if (n.weight !== null) assert.ok(effort === 'easy' ? n.weight > weight : n.weight <= weight, `${e.name} ${effort} ${weight}`);
        }
    }
});

test('next workout listens to the ratings', () => {
    const bench = find('Barbell Bench Press');
    const target = { sets: 3, min: 8, max: 10 };
    const last = (reps: number, effort: Effort): PastSession[] => [{ daysAgo: 3, sets: [1, 2, 3].map(() => ({ weight: 60, reps, rpe: rpeOf(effort) })) }];
    assert.deepEqual(pick(adviseLoad(bench, last(10, 'good'), target)), ['up', 62.5, 8]);
    assert.deepEqual(pick(adviseLoad(bench, last(10, 'easy'), target)), ['up', 65, 8]);
    assert.deepEqual(pick(adviseLoad(bench, last(10, 'max'), target)), ['hold', 60, 10]);
    assert.deepEqual(pick(adviseLoad(bench, last(8, 'easy'), target)), ['up', 62.5, 8]);
    assert.deepEqual(pick(adviseLoad(bench, last(8, 'hard'), target)), ['hold', 60, 9]);
});

test('the strength line is honest', () => {
    const bench = find('Barbell Bench Press');
    const day = (n: number) => new Date(Date.UTC(2026, 10, 1 + n, 12)).toISOString();
    const set = (sessionId: number, weight: number, reps: number, type?: string): LoggedSet => ({ sessionId, date: day(sessionId * 7), weight, reps, type });
    const trend = strengthTrend(bench, [
        set(2, 42.5, 9), set(1, 20, 15, 'Warmup'), set(1, 40, 12), set(1, 40, 10), set(3, 45, 12), set(4, 45, 8), set(5, 100, 1, 'Warmup'),
    ]);
    assert.equal(trend.measure, 'max');
    assert.deepEqual(trend.points.map(p => p.value), [56, 55.3, 63, 57], 'in order of date, without warm-ups');
    assert.deepEqual(trend.points.map(p => p.record), [true, false, true, false]);
    assert.deepEqual(trend.best!.best, { weight: 45, reps: 12 });
    assert.equal(direction(trend.points), 'up', 'one bad day at the end is not a decline');
    assert.equal(within(trend.points, 10, new Date(day(28)).getTime()).length, 2);

    assert.equal(strengthTrend(find('Pull-Up'), [set(1, 0, 8), set(2, 0, 9), set(3, 10, 5)]).measure, 'reps');
    assert.equal(strengthTrend(find('Plank'), [set(1, 0, 40)]).measure, 'seconds');
    const cardio = strengthTrend(find('Stationary Bike Walk'), [set(1, 0, 10), set(1, 0, 5)]);
    assert.deepEqual([cardio.measure, cardio.points[0].value], ['minutes', 15]);
    assert.deepEqual(strengthTrend(bench, []), { measure: 'reps', points: [], best: null });

    const flat = [1, 2, 3, 4, 5, 6].map(i => set(i, 60, 8));
    assert.equal(direction(strengthTrend(bench, flat).points), 'steady');
    assert.equal(direction(strengthTrend(bench, flat.map((s, i) => ({ ...s, weight: 60 - (i > 2 ? 10 : 0) }))).points), 'down');
    for (const values of [[56, 63.3], [60, 60], [8], [0.5, 1], [120, 240, 180], [99.9, 100.1]]) {
        const ticks = axisTicks(values);
        assert.ok(ticks.length >= 2 && ticks.length <= 6 && ticks[0] <= Math.min(...values) && ticks[ticks.length - 1] >= Math.max(...values), `${values} -> ${ticks}`);
    }
});

test('search finds what people call things', () => {
    const expect: [string, string][] = [
        ['lat pulldown', 'Cable Pulldown (pro Lat Bar)'], ['wide grip lat pulldown', 'Cable Pulldown (pro Lat Bar)'],
        ['close grip lat pulldown', 'Cable Lateral Pulldown With V-Bar'], ['rdl', 'Barbell Romanian Deadlift'],
        ['db row', 'Dumbbell One Arm Bent-Over Row'], ['squat', 'Barbell Full Squat'], ['bulgarian split squat', 'Dumbbell Single Leg Split Squat'],
        ['pec deck', 'Lever Seated Fly'], ['pushups', 'Push-Up'], ['hip thrust', 'Barbell Hip Thrust'], ['deadlfit', 'Barbell Deadlift'],
        ['bnch press', 'Barbell Bench Press'], ['skull crusher', 'Barbell Lying Triceps Extension Skull Crusher'], ['leg press', 'Sled 45° Leg Press'],
    ];
    for (const [query, first] of expect) assert.equal(searchExercises(library, query)[0]?.name, first, query);
    assert.equal(searchExercises(library, 'qqqq').length, 0);
    assert.equal(searchExercises(library, '').length, library.length);
});

test('every ready-made program uses real exercises and can be adapted', () => {
    for (const program of PREDEFINED_BUNDLES) {
        for (const e of program.routines.flatMap(r => r.exercises)) assert.ok(exerciseByName(library, e.name), `${program.name}: ${e.name}`);
        const same = adaptProgram(program, library, gym);
        assert.equal(same.swapped + same.dropped.length, 0, program.name);
        for (const have of [kit('home'), kit('none')]) {
            for (const routine of adaptProgram(program, library, have).routines) {
                const ids = routine.exercises.map(x => x.exercise.id);
                assert.equal(new Set(ids).size, ids.length, `${program.name} ${routine.name}`);
                for (const x of routine.exercises) assert.ok(canDo(profileOf(x.exercise), have));
            }
        }
    }
});

test('programs are ranked for the person', () => {
    const top = rankPrograms(PREDEFINED_BUNDLES, library, { level: 'beginner', goal: 'hypertrophy', days: 3, minutes: 60, have: kit('home') });
    assert.ok(top.slice(0, 3).some(m => m.program.id === 'dumbbell-only'));
    assert.ok(!top.slice(0, 5).some(m => m.program.level === 'Advanced'));
    assert.ok(top.every(m => m.match >= 0 && m.match <= 100));
});

const NOW = new Date(2026, 11, 23, 17, 0).getTime();
const at = (daysAgo: number, hour = 18) => new Date(2026, 11, 23 - daysAgo, hour, 0).toISOString();
const byId = new Map(library.map(e => [e.id, e]));
const mapGoal = { level: 'intermediate', goal: 'hypertrophy' } as const;
let session = 0;
const logged = (daysAgo: number, list: [string, number, number?][]): MapSet[] => {
    session++;
    return list.flatMap(([name, sets, rpe]) => Array.from({ length: sets }, () => ({ sessionId: session, date: at(daysAgo), exerciseId: find(name).id, reps: 10, rpe })));
};
const exampleWeek = () => [
    ...logged(4, [['Barbell Full Squat', 3], ['Dumbbell Romanian Deadlift', 4], ['Lever Leg Extension', 5], ['Lever Standing Calf Raise', 4], ['Plank', 4]]),
    ...logged(2, [['Barbell Bench Press', 5], ['Dumbbell Incline Bench Press', 4], ['Lever Seated Fly', 3], ['Dumbbell Lateral Raise', 4]]),
    ...logged(1, [['Pull-Up', 5], ['Cable Seated Row', 4], ['Dumbbell Biceps Curl', 4]]),
];

test('the body map counts sets, not kilos, and helpers count in part', () => {
    const map = muscleMap(exampleWeek(), byId, mapGoal, {}, NOW);
    assert.equal(map.chest.sets, 12);
    assert.equal(map.triceps.sets, 4.5, 'half of every press');
    assert.equal(map.lats.sets, 5 + 4 * 0.7, 'pull-ups count although they have no weight');
    assert.equal(map.abs.sets, 4, 'planks count too');
    assert.deepEqual([map.chest.target, map.chest.amount, map.traps.amount], [11, 3, 0]);
    assert.deepEqual(map.chest.byDay, [0, 0, 0, 0, 12, 0, 0]);
    assert.equal(map.quads.byDay[2], 8);
    assert.deepEqual(map.chest.from.map(f => [f.exercise.name, f.sets]), [['Barbell Bench Press', 5], ['Dumbbell Incline Bench Press', 4], ['Lever Seated Fly', 3]]);
    assert.deepEqual([map.chest.daysAgo, map.lats.daysAgo, map.quads.daysAgo, map.traps.daysAgo], [2, 1, 4, null]);
    assert.equal(lastText(map.quads.daysAgo, NOW), 'Saturday');
    for (const s of Object.values(map)) assert.equal(shown(s.sets) + missing(s) >= s.target, true);
});

test('the week rolls on instead of emptying on Monday, and warm-ups do not count', () => {
    const old = [...logged(6, [['Barbell Bench Press', 4]]), ...logged(7, [['Barbell Bench Press', 3]]), ...logged(30, [['Barbell Bench Press', 9]])];
    const warm = logged(1, [['Barbell Bench Press', 2]]).map(s => ({ ...s, type: 'Warmup' }));
    const empty = logged(1, [['Barbell Bench Press', 2]]).map(s => ({ ...s, reps: 0 }));
    const map = muscleMap([...old, ...warm, ...empty], byId, mapGoal, {}, NOW);
    assert.equal(map.chest.sets, 4);
    assert.deepEqual(map.chest.weeks, [0, 0, 3, 4]);
    assert.equal(muscleMap(logged(1, [['Stationary Bike Walk', 1]]), byId, mapGoal, {}, NOW).quads.sets, 0, 'cardio minutes are not sets');
});

test('muscles recover by themselves, slower after more or harder sets', () => {
    const rest = (sets: number, rpe: number | undefined, daysAgo = 1) => muscleMap(logged(daysAgo, [['Barbell Bench Press', sets, rpe]]), byId, mapGoal, {}, NOW).chest;
    assert.ok(rest(10, 9).recovered < rest(10, 7.5).recovered && rest(10, 7.5).recovered < rest(4, 7.5).recovered);
    assert.equal(rest(10, 9).rest, 'resting');
    assert.ok(rest(10, 9).readyAt! > NOW);
    assert.deepEqual([rest(10, 9, 5).rest, rest(10, 9, 5).readyAt], ['ready', null], 'always fresh after five days');
    const map = muscleMap(exampleWeek(), byId, mapGoal, {}, NOW);
    assert.equal(map.quads.rest, 'ready');
    assert.equal(map.chest.rest, 'resting');
});

test('sore shows at once, wears off, and moves the ready time', () => {
    const sore = (day: string) => muscleMap(exampleWeek(), byId, mapGoal, { quads: day }, NOW).quads;
    assert.equal(sore('2026-12-23').rest, 'sore');
    assert.equal(sore('2026-12-22').rest, 'sore');
    assert.equal(sore('2026-12-21').rest, 'ready');
    assert.equal(readyText(sore('2026-12-23').readyAt, NOW), 'Fri morning');
    assert.equal(readyText(null, NOW), 'Now');
    assert.equal(readyText(NOW + 3 * 3600e3, NOW), 'Tonight');
    assert.equal(readyText(NOW + 20 * 3600e3, NOW), 'Tomorrow afternoon');
});

test('it says what to train today and what is behind', () => {
    const map = muscleMap(exampleWeek(), byId, mapGoal, {}, NOW);
    assert.equal(todayTip(map, NOW).region, 'legs');
    assert.equal(todayTip(muscleMap(exampleWeek(), byId, mapGoal, { quads: '2026-12-23' }, NOW), NOW).region, null, 'not on sore legs');
    assert.equal(todayTip(muscleMap([], byId, mapGoal, {}, NOW), NOW).region, null);
    assert.match(todayTip(muscleMap([], byId, mapGoal, {}, NOW), NOW).title, /any workout/);
    const short = behind(map).map(s => s.muscle);
    assert.ok(short.includes('calves') && !short.includes('chest') && !short.includes('traps'));
    assert.ok(alwaysBehind(map).includes('calves'));
    assert.equal(muscleNames(['calves', 'abs', 'glutes', 'chest'], 3, true), 'calves, abs, glutes and 1 more');
    assert.equal(muscleNames(['calves', 'abs', 'glutes', 'chest']), 'calves, abs and glutes');
    const legs = { items: [{ exercise: find('Barbell Full Squat'), sets: 4 }] }, push = { items: [{ exercise: find('Barbell Bench Press'), sets: 4 }] };
    assert.equal(bestFor('legs', [push, legs]), legs);
    assert.equal(bestFor('legs', [push]), null);
});

test('every muscle gets a sensible next exercise', () => {
    const map = muscleMap(exampleWeek(), byId, mapGoal, {}, NOW);
    for (const have of [gym, kit('home'), kit('none')]) {
        for (const m of MAP_ORDER) {
            const next = nextExercise(map[m], library, { have });
            if (have === gym) assert.ok(next, m);
            if (!next) continue;
            assert.ok((profileOf(next.exercise).muscles[m] ?? 0) >= 0.9 && canDo(profileOf(next.exercise), have), `${m}: ${next.exercise.name}`);
            assert.ok(!map[m].from.some(f => f.exercise.id === next.exercise.id) && next.reason.length > 5);
        }
    }
    const goblet = profileOf(find('Dumbbell Goblet Squat'));
    assert.doesNotMatch(explainChange(profileOf(find('Barbell Full Squat')), goblet), /each side/, 'one dumbbell, held with both hands');
});

test('a workout on something sore gets swaps that rest it', () => {
    const map = muscleMap(exampleWeek(), byId, mapGoal, { chest: '2026-12-23' }, NOW);
    const items = [['Barbell Incline Bench Press', 3], ['Cable Pulldown (pro Lat Bar)', 3], ['Dumbbell Single Leg Split Squat', 4]].map(([n, sets]) => ({ exercise: find(n as string), sets: sets as number }));
    const swaps = soreSwaps(items, map, library, { have: gym });
    assert.deepEqual(swaps.map(s => s.from.name), ['Barbell Incline Bench Press']);
    assert.ok((profileOf(swaps[0].to).muscles.chest ?? 0) < 0.3 && !items.some(i => i.exercise.id === swaps[0].to.id));
    const chestDay = ['Barbell Bench Press', 'Dumbbell Incline Bench Press', 'Lever Seated Fly'].map(n => ({ exercise: find(n), sets: 4 }));
    const instead = soreSwaps(chestDay, map, library, { have: gym }).map(s => profileOf(s.to).primary!);
    assert.equal(new Set(instead).size, 3);
    assert.ok(instead.every(m => MAIN_MUSCLES.includes(m)), `main muscles first: ${instead}`);
    const fly = soreSwaps([{ exercise: find('Lever Seated Fly'), sets: 3 }], map, library, { have: gym })[0];
    assert.equal(profileOf(fly.to).compound, false, `light for light: ${fly.to.name}`);
    const withAbs = soreSwaps([...chestDay, { exercise: find('Cable Kneeling Crunch'), sets: 3 }], map, library, { have: gym });
    assert.ok(withAbs.every(s => profileOf(s.to).primary !== 'abs'), 'not what the workout already has');
    assert.equal(soreSwaps(items, muscleMap(exampleWeek(), byId, mapGoal, {}, NOW), library, { have: gym }).length, 0);
    const roles = workoutMuscles(items);
    assert.deepEqual([roles.get('chest'), roles.get('triceps'), roles.get('quads'), roles.get('calves')], ['main', 'helps', 'main', undefined]);
    assert.equal(workoutNote([items[2]], map, NOW)!.kind, 'good');
    assert.equal(workoutNote([{ exercise: find('Cable Seated Row'), sets: 4 }], muscleMap(exampleWeek(), byId, mapGoal, {}, NOW), NOW)!.kind, 'careful');
});
