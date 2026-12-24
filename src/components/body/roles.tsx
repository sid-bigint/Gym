import React, { useMemo } from 'react';
import { workoutMuscles } from '../../engine/muscleMap';
import type { SessionItem } from '../../engine/session';
import type { MuscleColors } from './BodyFigure';
import { roleColor, usePalette } from './palette';
import { ColorKey } from './parts';

/** Colours for a workout or an exercise: bright is what it is for, dark is what helps. */
export function useRoleColors(items: readonly SessionItem[]): MuscleColors {
    const palette = usePalette();
    return useMemo(() => Object.fromEntries([...workoutMuscles(items)].map(([m, role]) => [m, roleColor(palette, role)])), [items, palette]);
}

export function RoleKey() {
    const palette = usePalette();
    return <ColorKey items={[{ label: 'Main', color: roleColor(palette, 'main') }, { label: 'Helps', color: roleColor(palette, 'helps') }]} />;
}
