import type { Effort } from '../engine/effort';
import type { LoadAdvice } from '../engine/progression';

export interface UserProfile {
    id?: number;
    name: string;
    gender: 'male' | 'female';
    age: number;
    height: number; // cm
    weight: number; // kg
    activityLevel: ActivityLevel;
    goal: FitnessGoal;
    calorieGoal: number;
    targetWeight?: number;
    targetProtein: number;
    targetCarbs: number;
    targetFats: number;
    picture?: string | null;

    // Enhanced calculator fields
    bodyFatPercent?: number | null;
    sleepHours?: string | null;       // '<5' | '5-6' | '7-8' | '9+'
    mealsPerDay?: number | null;
    goalIntensity?: string | null;    // 'conservative' | 'moderate' | 'aggressive' | 'extreme'
    workoutType?: string | null;      // 'weightlifting' | 'cardio' | 'hiit' | 'yoga' | 'sports'
    workoutDuration?: number | null;  // minutes per session
    workoutFrequency?: number | null; // days per week

    // Gamification
    xp?: number;
    level?: number;
    streakShields?: number;
    lastShieldAwardDate?: string | null;
    badges?: string[];
}

export type ActivityLevel =
    | 'sedentary' // 1.2
    | 'light'     // 1.375
    | 'moderate'  // 1.55
    | 'active'    // 1.725
    | 'very_active'; // 1.9

export type FitnessGoal = 'cut' | 'bulk' | 'maintain';

export interface Exercise {
    id: number;
    name: string;
    muscleGroup: string;
    type: string;
    target?: string;
    instructions?: string[];
    images?: string[];
    isCustom: boolean;
}

export interface Routine {
    id: number;
    name: string;
    programId?: string;
    isPinned?: boolean;
    orderIndex?: number;
    description?: string;
    exercises: RoutineExercise[];
}

export interface RoutineExercise {
    id: number;
    exerciseId: number;
    exercise: Exercise;
    sets: number; // Target sets
    reps: number; // Target reps (the low end when there is a range)
    repsMax?: number | null; // High end of the rep range
    restSeconds?: number | null; // Rest between sets, empty = the app decides
    technique?: string | null; // 'pump' or 'superset:1'
}

export interface WorkoutLog {
    id: number;
    routineId: number | null;
    routineName?: string;
    date: string;
    durationSeconds?: number;
    duration?: number; // duration in minutes (enriched)
    volume?: number;   // total volume (enriched)
    exercises?: string[]; // exercise names (enriched)
    setsCount?: number;   // total sets (enriched)
    notes?: string;
    sets: WorkoutSet[];
}

export interface WorkoutStreak {
    current: number;
    longest: number;
    workoutsThisWeek: number;
    workoutsThisMonth: number;
    lastWorkoutDate: string | null;
    activeDays: string[];
    todayCompleted: boolean;
}

export interface WorkoutSet {
    id: number;
    exerciseId: number;
    weight: number;
    reps: number;
    rpe?: number;
    type?: string; // 'Normal', 'Warmup', 'Drop', 'Super', 'Failure'
}

export interface ActiveSet {
    exerciseId: number;
    setNumber: number;
    weight: string;
    reps: string;
    completed: boolean;
    exerciseName?: string;
    exerciseImage?: string | null;
    type: string; // 'Normal', 'Warmup', 'Drop', 'Super', 'Failure'
    repsMin?: number;
    repsMax?: number;
    restSeconds?: number;
    technique?: string | null;
    /** How hard the user said it was. */
    effort?: Effort;
    /** The app filled in this weight, so it may also change it again. */
    auto?: boolean;
}

export interface ActiveWorkoutSession {
    startTime: number; // timestamp
    routineId: number | null;
    routineName: string;
    activeSets: ActiveSet[];
    isRunning: boolean;
    /** What to aim for today, by exercise id. */
    advice?: Record<number, LoadAdvice>;
}
