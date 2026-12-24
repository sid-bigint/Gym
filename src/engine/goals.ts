/** What each goal changes in a plan: reps, rest, how much work, and which extras make sense. */
export type Goal = 'hypertrophy' | 'bulk' | 'cut' | 'strength' | 'powerbuilding' | 'general_fitness' | 'endurance';
export type Role = 'main' | 'second' | 'small';
export interface Dose { reps: [number, number]; rest: number }

export interface GoalInfo {
    label: string;
    /** Used in the plan's name. */
    short: string;
    hint: string;
    icon: string;
    dose: Record<Role, Dose>;
    /** Weekly sets compared to a normal muscle plan. */
    volume: number;
    /** What the app switches on when this goal is picked. The user can change all of it. */
    defaults: { pump: boolean; supersets: boolean; cardio: number };
    /** Shown under the choice: what it does to the workouts. */
    changes: string[];
}

export const GOALS: Record<Goal, GoalInfo> = {
    hypertrophy: {
        label: 'Build muscle', short: 'Muscle', hint: 'Steady, balanced growth', icon: 'trending-up',
        dose: { main: { reps: [6, 10], rest: 120 }, second: { reps: [8, 12], rest: 90 }, small: { reps: [10, 15], rest: 60 } },
        volume: 1, defaults: { pump: false, supersets: false, cardio: 0 },
        changes: ['Big lifts for 6-10 reps, smaller ones for 10-15', 'Every muscle about twice a week'],
    },
    bulk: {
        label: 'Bulk up', short: 'Bulk', hint: 'Maximum size, with pump work', icon: 'barbell',
        dose: { main: { reps: [6, 10], rest: 150 }, second: { reps: [8, 12], rest: 90 }, small: { reps: [10, 15], rest: 60 } },
        volume: 1.2, defaults: { pump: true, supersets: false, cardio: 0 },
        changes: ['Heavy lifts first, with full rests', 'About 20% more sets per week', 'Ends with a pump finisher: 15-25 reps, short rests'],
    },
    cut: {
        label: 'Cut fat', short: 'Cut', hint: 'Lose fat, keep your muscle', icon: 'flame',
        dose: { main: { reps: [5, 8], rest: 120 }, second: { reps: [8, 12], rest: 75 }, small: { reps: [12, 15], rest: 45 } },
        volume: 0.8, defaults: { pump: false, supersets: true, cardio: 10 },
        changes: ['Weights stay heavy: that tells your body to keep the muscle', 'Fewer sets, because you recover slower on less food', 'Supersets and cardio burn more in the same time'],
    },
    strength: {
        label: 'Get stronger', short: 'Strength', hint: 'Lift the heaviest weights', icon: 'trophy',
        dose: { main: { reps: [3, 6], rest: 180 }, second: { reps: [5, 8], rest: 150 }, small: { reps: [8, 12], rest: 75 } },
        volume: 0.9, defaults: { pump: false, supersets: false, cardio: 0 },
        changes: ['Big barbell lifts for 3-6 reps', 'Long rests of about 3 minutes', 'A few smaller exercises to stay balanced'],
    },
    powerbuilding: {
        label: 'Strong and big', short: 'Powerbuilding', hint: 'Heavy lifts plus muscle work', icon: 'flash',
        dose: { main: { reps: [3, 6], rest: 180 }, second: { reps: [6, 10], rest: 105 }, small: { reps: [10, 15], rest: 60 } },
        volume: 1.05, defaults: { pump: true, supersets: false, cardio: 0 },
        changes: ['One very heavy lift per workout', 'Then muscle-building sets of 6-15 reps', 'Ends with a pump finisher'],
    },
    general_fitness: {
        label: 'Stay fit', short: 'Fitness', hint: 'Health, energy and a bit of everything', icon: 'heart',
        dose: { main: { reps: [8, 12], rest: 90 }, second: { reps: [10, 12], rest: 75 }, small: { reps: [12, 15], rest: 60 } },
        volume: 0.85, defaults: { pump: false, supersets: false, cardio: 10 },
        changes: ['Comfortable weights for 8-15 reps', 'Cardio at the end for your heart'],
    },
    endurance: {
        label: 'Last longer', short: 'Endurance', hint: 'Stamina for sport and long days', icon: 'timer',
        dose: { main: { reps: [12, 15], rest: 60 }, second: { reps: [12, 20], rest: 45 }, small: { reps: [15, 20], rest: 40 } },
        volume: 0.85, defaults: { pump: false, supersets: true, cardio: 15 },
        changes: ['Lighter weights for 12-20 reps', 'Short rests keep your heart rate up', 'Cardio with faster intervals'],
    },
};

export const GOAL_ORDER: Goal[] = ['hypertrophy', 'bulk', 'cut', 'powerbuilding', 'strength', 'general_fitness', 'endurance'];

/** Light, controlled and almost no rest: extra muscle work without extra heavy weight on the joints. */
export const PUMP_DOSE: Dose = { reps: [15, 25], rest: 45 };
