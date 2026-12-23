import type { RecipeFood } from '../utils/recipe';

/**
 * Raw and dry cooking ingredients that foodDatabase.json lacks (it mostly lists cooked foods).
 * Values are per 100 g, rounded from standard food composition tables (USDA FoodData Central).
 */
const raw = (id: string, name: string, category: string, [calories, protein, carbs, fats]: number[], servingOptions: [string, number][] = []): RecipeFood => ({
    id: `raw_${id}`,
    name,
    category,
    per100g: { calories, protein, carbs, fats },
    servingOptions: servingOptions.map(([label, grams]) => ({ label, grams })),
});

const TSP = (grams: number): [string, number][] => [['1 tsp', grams], ['1 tbsp', grams * 3]];

export const RAW_INGREDIENTS: RecipeFood[] = [
    raw('potato', 'Potato (Raw)', 'vegetables', [77, 2, 17.5, 0.1], [['1 small', 100], ['1 medium', 170], ['1 large', 300]]),
    raw('green_chilli', 'Green Chilli (Raw)', 'vegetables', [40, 2, 9.5, 0.2], [['1 chilli', 5]]),
    raw('coriander_leaves', 'Coriander Leaves (Fresh)', 'vegetables', [23, 2.1, 3.7, 0.5], [['1 tbsp', 1], ['1 handful', 15]]),
    raw('chicken_breast', 'Chicken Breast (Raw, Skinless)', 'protein', [120, 22.5, 0, 2.6], [['1 breast', 175]]),
    raw('rice_white', 'White Rice (Raw / Dry)', 'grains', [365, 7.1, 80, 0.7], [['1 cup', 185]]),
    raw('wheat_flour', 'Wheat Flour / Atta (Dry)', 'grains', [340, 13.2, 72, 2.5], [['1 tbsp', 8], ['1 cup', 120]]),
    raw('maida', 'All-Purpose Flour / Maida (Dry)', 'grains', [364, 10.3, 76.3, 1], [['1 tbsp', 8], ['1 cup', 125]]),
    raw('toor_dal', 'Toor Dal (Dry)', 'protein', [343, 21.7, 62.8, 1.5], [['1 cup', 205]]),
    raw('moong_dal', 'Moong Dal (Dry)', 'protein', [347, 23.9, 62.6, 1.2], [['1 cup', 205]]),
    raw('chickpeas', 'Chickpeas / Chana (Dry)', 'protein', [378, 20.5, 63, 6], [['1 cup', 200]]),
    raw('turmeric', 'Turmeric Powder', 'condiments', [312, 9.7, 67.1, 3.3], TSP(3)),
    raw('cumin', 'Cumin Seeds / Jeera', 'condiments', [375, 17.8, 44.2, 22.3], TSP(2)),
    raw('red_chilli_powder', 'Red Chilli Powder', 'condiments', [282, 13.5, 49.7, 14.3], TSP(2.7)),
    raw('coriander_powder', 'Coriander Seeds / Powder', 'condiments', [298, 12.4, 55, 17.8], TSP(1.8)),
    raw('black_pepper', 'Black Pepper', 'condiments', [251, 10.4, 64, 3.3], TSP(2.3)),
];
