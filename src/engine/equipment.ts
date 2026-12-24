import type { Need, Profile } from './profile';

/** What the user can tick. Body weight is always available. */
export const EQUIPMENT: { value: Need; label: string; icon: string }[] = [
    { value: 'barbell', label: 'Barbell and rack', icon: 'barbell' },
    { value: 'dumbbell', label: 'Dumbbells', icon: 'barbell-outline' },
    { value: 'cable', label: 'Cables', icon: 'git-pull-request-outline' },
    { value: 'machine', label: 'Machines', icon: 'construct-outline' },
    { value: 'bench', label: 'Bench', icon: 'bed-outline' },
    { value: 'pullup_bar', label: 'Pull-up bar', icon: 'remove-outline' },
    { value: 'dip_bars', label: 'Dip bars', icon: 'reorder-two-outline' },
    { value: 'kettlebell', label: 'Kettlebells', icon: 'fitness-outline' },
    { value: 'band', label: 'Bands', icon: 'infinite-outline' },
    { value: 'extras', label: 'Balls, wheel, plates', icon: 'ellipse-outline' },
];

export const EQUIPMENT_PRESETS: { id: string; label: string; hint: string; icon: string; needs: Need[] }[] = [
    { id: 'gym', label: 'Full gym', hint: 'Everything', icon: 'business-outline', needs: EQUIPMENT.map(e => e.value) },
    { id: 'home', label: 'Home weights', hint: 'Dumbbells and bench', icon: 'home-outline', needs: ['dumbbell', 'bench'] },
    { id: 'none', label: 'No equipment', hint: 'Body weight only', icon: 'body-outline', needs: [] },
];

export const canDo = (p: Profile, have: ReadonlySet<Need>) => p.needs.every(need => have.has(need));

export const equipmentLabel = (need: Need) => EQUIPMENT.find(e => e.value === need)?.label ?? need;
