/** Matches the ready-made programs to a person, and changes what they cannot do. */
import { canDo, equipmentLabel } from './equipment';
import type { Goal } from './goals';
import type { Level } from './splits';
import { EngineExercise, Need, profileOf } from './profile';
import { sessionMinutes } from './session';
import { findSwaps } from './similar';

export interface ProgramTemplate {
    id: string;
    name: string;
    description: string;
    type: string;
    level: string;
    muscles: string[];
    routines: { name: string; exercises: { name: string; sets: number; reps: number }[] }[];
}

export interface TrainingProfile { level: Level; goal: Goal; days: number; minutes: number; have: ReadonlySet<Need> }

export interface AdaptedExercise<T extends EngineExercise> {
    exercise: T;
    sets: number;
    reps: number;
    /** Name of the original when it was replaced. */
    replaced?: string;
}
export interface AdaptedProgram<T extends EngineExercise> {
    routines: { name: string; exercises: AdaptedExercise<T>[]; minutes: number }[];
    swapped: number;
    /** Not possible and nothing similar either. */
    dropped: string[];
}

const byName = new WeakMap<readonly EngineExercise[], Map<string, EngineExercise>>();
export function exerciseByName<T extends EngineExercise>(library: readonly T[], name: string): T | undefined {
    let map = byName.get(library) as Map<string, T> | undefined;
    if (!map) {
        map = new Map();
        // A library exercise wins over a custom one with the same name.
        for (const e of library) if (!map.has(e.name.toLowerCase()) || !e.isCustom) map.set(e.name.toLowerCase(), e);
        byName.set(library, map as Map<string, EngineExercise>);
    }
    return map.get(name.toLowerCase());
}

/** The program with every exercise you have no equipment for replaced by the closest one you can do. */
export function adaptProgram<T extends EngineExercise>(program: ProgramTemplate, library: readonly T[], have: ReadonlySet<Need>): AdaptedProgram<T> {
    let swapped = 0;
    const dropped: string[] = [];
    const routines = program.routines.map(routine => {
        const used = new Set<number>();
        const exercises: AdaptedExercise<T>[] = [];
        // Keep replacements away from what the day already contains.
        for (const item of routine.exercises) {
            const original = exerciseByName(library, item.name);
            if (original) used.add(original.id);
        }
        for (const item of routine.exercises) {
            const original = exerciseByName(library, item.name);
            if (original && canDo(profileOf(original), have)) {
                exercises.push({ exercise: original, sets: item.sets, reps: item.reps });
                continue;
            }
            const swap = original && findSwaps(original, library, { have, excludeIds: used, limit: 6, maxLevel: 2 })[0];
            if (swap) {
                used.add(swap.exercise.id);
                swapped++;
                exercises.push({ exercise: swap.exercise, sets: item.sets, reps: item.reps, replaced: item.name });
            } else {
                dropped.push(item.name);
            }
        }
        return { name: routine.name, exercises, minutes: sessionMinutes(exercises) };
    });
    return { routines: routines.filter(r => r.exercises.length > 0), swapped, dropped };
}

export interface ProgramMatch<P extends ProgramTemplate = ProgramTemplate> {
    program: P;
    /** 0-100 */
    match: number;
    reasons: string[];
    /** Equipment the program uses that the person does not have. */
    missing: Need[];
    needs: Need[];
}

const LEVELS: Record<string, number> = { beginner: 0, intermediate: 1, advanced: 2 };
const GOAL_TYPES: Record<Goal, string[]> = {
    strength: ['strength', 'powerbuilding', 'power'],
    hypertrophy: ['hypertrophy', 'aesthetics', 'powerbuilding', 'home', 'beginner'],
    bulk: ['hypertrophy', 'powerbuilding', 'aesthetics', 'strength', 'home'],
    cut: ['cardio', 'hypertrophy', 'functional', 'strength', 'home', 'calisthenics'],
    powerbuilding: ['powerbuilding', 'strength', 'hypertrophy', 'power'],
    endurance: ['cardio', 'functional', 'calisthenics'],
    general_fitness: ['functional', 'beginner', 'home', 'calisthenics', 'strength', 'cardio'],
};

export function rankPrograms<P extends ProgramTemplate>(programs: readonly P[], library: readonly EngineExercise[], me: TrainingProfile): ProgramMatch<P>[] {
    return programs.map(program => {
        const exercises = program.routines.flatMap(r => r.exercises).map(e => exerciseByName(library, e.name)).filter((e): e is EngineExercise => !!e);
        const needs = [...new Set(exercises.flatMap(e => profileOf(e).needs))];
        const doable = exercises.length ? exercises.filter(e => canDo(profileOf(e), me.have)).length / exercises.length : 0;
        const reasons: string[] = [];

        const level = LEVELS[program.level.toLowerCase()];
        const gap = level === undefined ? 0 : level - LEVELS[me.level];
        const levelScore = gap === 0 ? 30 : gap < 0 ? 18 : gap === 1 ? 8 : 0;
        if (gap === 0) reasons.push(level === undefined ? 'Works for any level' : 'Your level');

        const count = program.routines.length;
        const dayGap = Math.abs(count - me.days);
        // One- and two-day programs are add-ons to other training, not a whole week.
        const dayScore = dayGap === 0 ? 22 : dayGap === 1 ? 14 : dayGap === 2 ? 6 : 0;
        if (dayGap === 0) reasons.push(`${count} days, like you asked`);

        const goal = GOAL_TYPES[me.goal].indexOf(program.type.toLowerCase());
        const goalScore = goal < 0 ? 0 : 20 - goal * 2;
        if (goal === 0 || goal === 1) reasons.push('Fits your goal');

        const longest = Math.max(0, ...adaptProgramMinutes(program, library));
        const timeScore = longest <= me.minutes + 5 ? 8 : 0;
        if (doable === 1) reasons.push('You have the equipment');

        return {
            program, needs, reasons,
            missing: needs.filter(n => !me.have.has(n)),
            match: Math.round(levelScore + dayScore + goalScore + timeScore + doable * 20),
        };
    }).sort((a, b) => b.match - a.match);
}

const adaptProgramMinutes = (program: ProgramTemplate, library: readonly EngineExercise[]) =>
    program.routines.map(r => sessionMinutes(r.exercises.flatMap(e => {
        const exercise = exerciseByName(library, e.name);
        return exercise ? [{ exercise, sets: e.sets, reps: e.reps }] : [];
    })));

export const missingText = (missing: Need[]) => missing.map(equipmentLabel).join(', ').toLowerCase();
