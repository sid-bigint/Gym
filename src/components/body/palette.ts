import type { Amount, Rest } from '../../engine/muscleMap';
import { useTrainingPrefs } from '../../store/useTrainingPrefs';

export type MapColor = 'orange' | 'green';
export const MAP_COLORS: { value: MapColor; label: string }[] = [{ value: 'orange', label: 'Orange' }, { value: 'green', label: 'Green' }];

interface Palette {
    /** a little, some, enough, plenty: one colour that gets brighter */
    heat: [string, string, string, string];
    /** Text on top of each of those. */
    ink: [string, string, string, string];
    /** resting, nearly, ready: another colour than the heat, so the two maps are never mixed up */
    rest: [string, string, string];
}

const DARK = '#0B0D10';
const GREEN: Palette['heat'] = ['#1C5F4A', '#2C936F', '#4CCB98', '#A9F0D2'];
export const PALETTES: Record<MapColor, Palette> = {
    orange: { heat: ['#7F3D14', '#BD5E1B', '#F08C35', '#FFC48C'], ink: ['#FFFFFF', '#FFFFFF', DARK, DARK], rest: ['#1C5F4A', '#3BAF84', '#A9F0D2'] },
    green: { heat: GREEN, ink: ['#FFFFFF', DARK, DARK, DARK], rest: ['#24508C', '#4C88D9', '#BCD6FF'] },
};

/** Untrained muscles, and everything that is not a muscle. */
export const UNTRAINED = '#5E6875';
export const SKIN = '#3B434E';
/** Drawn as stripes, so it is not only a colour. */
export const SORE = 'sore';
export const SORE_LIGHT = '#FF8A80';
export const SORE_DARK = '#5A2320';

export const usePalette = () => PALETTES[useTrainingPrefs(s => s.mapColor)] ?? PALETTES.orange;
export const heatColor = (palette: Palette, amount: Amount) => (amount === 0 ? UNTRAINED : palette.heat[amount - 1]);
export const restColor = (palette: Palette, rest: Rest) => (rest === 'sore' ? SORE : palette.rest[rest === 'resting' ? 0 : rest === 'nearly' ? 1 : 2]);
export const roleColor = (palette: Palette, role: 'main' | 'helps') => (role === 'main' ? palette.heat[2] : palette.heat[0]);
