import foodDatabase from '../data/foodDatabase.json';
import { RAW_INGREDIENTS } from '../data/rawIngredients';
import type { CustomFood } from '../services/customFoodsService';
import type { RecipeFood } from './recipe';

export interface LibraryFood extends RecipeFood {
    category: string;
    isCustom: boolean;
}

const BUILT_IN: LibraryFood[] = [
    ...(Array.isArray(foodDatabase) ? foodDatabase : (foodDatabase as any).foods),
    ...RAW_INGREDIENTS,
].map((f: any) => ({
    id: f.id,
    name: f.name,
    category: f.category,
    isCustom: false,
    per100g: f.per100g,
    servingOptions: f.servingOptions,
}));

/** Everything the user can log or cook with: the built-in list plus their own foods. */
export function buildFoodLibrary(customFoods: CustomFood[]): LibraryFood[] {
    return [
        ...customFoods.map(f => ({
            id: `custom-${f.id}`,
            name: f.name,
            category: 'Custom',
            isCustom: true,
            per100g: { calories: f.calories, protein: f.protein, carbs: f.carbs, fats: f.fats },
        })),
        ...BUILT_IN,
    ];
}

// Shown before the user types anything in the ingredient picker.
const COMMON = [
    /^Egg \(Whole/, /^Onion/, /^Tomato \(Raw/, /^Potato \(Raw/, /^Sunflower Oil/, /^Olive Oil/, /^Ghee/, /^Butter/,
    /^Garlic/, /^Ginger/, /^Green Chilli/, /^White Rice \(Raw/, /^Wheat Flour/, /^Toor Dal \(Dry/, /^Paneer \(/,
    /^Chicken Breast \(Raw/, /^Milk \(Whole/, /^Yogurt \(Plain/, /^Bell Pepper/, /^Sugar/, /^Salt/,
];
// Finished dishes are rarely ingredients, so they go below plain foods in the picker.
const DISHES = new Set(['indian_meals', 'fast_food', 'sweets_desserts', 'snacks']);

export function searchIngredients(library: LibraryFood[], query: string): LibraryFood[] {
    const q = query.trim().toLowerCase();
    if (!q) {
        const common = COMMON.map(re => BUILT_IN.find(f => re.test(f.name))).filter((f): f is LibraryFood => !!f);
        return [...library.filter(f => f.isCustom), ...common];
    }
    const terms = q.split(/\s+/);
    const rank = (f: LibraryFood) => {
        const name = f.name.toLowerCase();
        const start = name.startsWith(q) ? 0 : name.split(/[\s(/]+/).some(w => w.startsWith(terms[0])) ? 1 : 2;
        return (f.isCustom ? -1 : 0) + start + (DISHES.has(f.category) ? 3 : 0);
    };
    return library
        .filter(f => terms.every(t => f.name.toLowerCase().includes(t)))
        .map(f => ({ f, r: rank(f) }))
        .sort((a, b) => a.r - b.r || a.f.name.length - b.f.name.length)
        .slice(0, 60)
        .map(x => x.f);
}
