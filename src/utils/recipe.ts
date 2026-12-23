/**
 * Maths for home-made meals ("My meals"): amounts, units and nutrition totals.
 * Pure functions only, so they can be tested without the app.
 */
export interface Macros {
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
}

export interface ServingOption {
    label: string;
    grams: number;
}

/** Something that can go into a meal: a library food or one of the user's own foods. */
export interface RecipeFood {
    id: string;
    name: string;
    category?: string;
    per100g: Macros;
    servingOptions?: ServingOption[];
}

export interface IngredientUnit {
    label: string;
    /** Weight of one unit in grams. */
    grams: number;
}

/** One ingredient line. Also what is stored in saved_meals.items_json. */
export interface Ingredient extends Macros {
    id: string;
    name: string;
    foodId?: string;
    per100g?: Macros;
    quantity?: number;
    unit?: string;
    unitGrams?: number;
    units?: IngredientUnit[];
    /** Total weight: quantity x unitGrams. */
    grams: number;
}

export const GRAM_UNIT: IngredientUnit = { label: 'g', grams: 1 };
export const EMPTY_MACROS: Macros = { calories: 0, protein: 0, carbs: 0, fats: 0 };
export const MAX_QUANTITY = 10000;

const round1 = (n: number) => Math.round(n * 10) / 10;
const safe = (n: unknown) => (Number.isFinite(Number(n)) ? Math.max(0, Number(n)) : 0);

/** Reads "1.5", "1,5" or ".5". Anything else, or a negative number, is 0. */
export function parseAmount(text: string): number {
    const n = Number(String(text).trim().replace(',', '.'));
    return Number.isFinite(n) && n > 0 ? Math.min(n, MAX_QUANTITY) : 0;
}

/** 2 -> "2", 0.5 -> "0.5", 33.333 -> "33.33" */
export const formatAmount = (n: number) => String(Math.round(safe(n) * 100) / 100);

function singular(word: string): string {
    if (/(ss|ch|sh|x)es$/.test(word)) return word.slice(0, -2);
    if (/[^aeiou]ies$/.test(word) && !/^(cookies|brownies)$/.test(word)) return word.slice(0, -3) + 'y';
    if (/s$/.test(word) && !/ss$/.test(word)) return word.slice(0, -1);
    return word;
}

/** Turns "2 eggs (100g)" into { label: 'egg', grams: 50 }. Weight-only options ("100g") give null. */
export function parseServing(option: ServingOption): IngredientUnit | null {
    const grams = Number(option.grams);
    if (!(grams > 0)) return null;
    const text = option.label.replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
    if (!text || /^[\d.]+\s*(g|ml)\b/i.test(text)) return null;
    const match = text.match(/^(\d+(?:\.\d+)?)\s+(.+)$/);
    if (!match) return { label: text.toLowerCase(), grams };
    const count = Number(match[1]);
    if (!(count > 0)) return null;
    const words = match[2].toLowerCase().split(' ');
    if (count > 1) {
        // "2 egg whites" -> "egg white", "2 cups diced" -> "cup diced"
        const last = words.length - 1;
        const single = singular(words[last]);
        if (single !== words[last]) words[last] = single;
        else words[0] = singular(words[0]);
    }
    return { label: words.join(' '), grams: round1(grams / count) };
}

/** Units offered for a food: grams first, then its own pieces, spoons and glasses. */
export function unitsForFood(food: Pick<RecipeFood, 'servingOptions' | 'category'>): IngredientUnit[] {
    const units: IngredientUnit[] = [GRAM_UNIT];
    const options = food.servingOptions || [];
    if (food.category !== 'oils_fats' && options.some(o => /\d\s*ml\b/i.test(o.label))) {
        units.push({ label: 'ml', grams: 1 });
    }
    for (const option of options) {
        const unit = parseServing(option);
        if (unit && !units.some(u => u.label === unit.label)) units.push(unit);
    }
    // Foods with no natural piece still get one, so "1 piece = 200 g" is always possible.
    if (!units.some(u => u.grams !== 1)) units.push({ label: 'piece', grams: 100 });
    return units;
}

export function macrosFor(per100g: Macros, grams: number): Macros {
    const k = safe(grams) / 100;
    return {
        calories: Math.round(safe(per100g.calories) * k),
        protein: round1(safe(per100g.protein) * k),
        carbs: round1(safe(per100g.carbs) * k),
        fats: round1(safe(per100g.fats) * k),
    };
}

/** Builds an ingredient line; the first natural unit is used when the food has one. */
export function createIngredient(food: RecipeFood, id: string): Ingredient {
    const units = unitsForFood(food);
    const natural = food.servingOptions?.length
        ? units.find(u => u.grams !== 1 && u.label !== 'piece') || units.find(u => u.grams !== 1)
        : undefined;
    const unit = natural || GRAM_UNIT;
    return withAmount(
        { id, name: food.name, foodId: food.id, per100g: { ...food.per100g }, units, grams: 0, ...EMPTY_MACROS },
        natural ? 1 : 100,
        unit
    );
}

/** Per-100 g values of a line. Meals saved by older versions only stored totals, so derive them. */
function basis(item: Ingredient): Macros | null {
    if (item.per100g) return item.per100g;
    const grams = safe(item.grams);
    if (!grams) return null;
    const k = 100 / grams;
    return { calories: safe(item.calories) * k, protein: safe(item.protein) * k, carbs: safe(item.carbs) * k, fats: safe(item.fats) * k };
}

/** The same line with a new amount and, optionally, another unit or piece weight. */
export function withAmount(item: Ingredient, quantity: number, unit?: IngredientUnit): Ingredient {
    const qty = Math.min(safe(quantity), MAX_QUANTITY);
    const nextUnit = unit || { label: item.unit || 'g', grams: item.unitGrams ?? 1 };
    const grams = round1(qty * safe(nextUnit.grams));
    const per100g = basis(item);
    return {
        ...item,
        ...(per100g ? { per100g, ...macrosFor(per100g, grams) } : {}),
        quantity: qty,
        unit: nextUnit.label,
        unitGrams: nextUnit.grams,
        grams,
    };
}

/** Switches unit and keeps a sensible amount: 1 for pieces, the same weight for grams. */
export function withUnit(item: Ingredient, unit: IngredientUnit): Ingredient {
    const quantity = unit.grams === 1 ? Math.round(item.grams) || 100 : 1;
    return withAmount(item, quantity, unit);
}

/** Fills in the fields that meals saved by older versions don't have. */
export function normalizeIngredient(item: Ingredient, index = 0): Ingredient {
    const grams = safe(item.grams);
    return {
        ...item,
        id: item.id || `item-${index}`,
        per100g: item.per100g || basis(item) || undefined,
        quantity: item.quantity ?? grams,
        unit: item.unit || 'g',
        unitGrams: item.unitGrams ?? 1,
        units: item.units?.length ? item.units : [GRAM_UNIT, { label: 'piece', grams: 100 }],
        grams,
    };
}

/**
 * Rebuilds an ingredient from a diary entry, which only stores nutrition. With a known food the
 * weight follows from the calories; otherwise the entry is kept as one "portion".
 */
export function ingredientFromLog(log: { id: string } & Macros, name: string, food?: RecipeFood): Ingredient {
    if (food && food.per100g.calories > 0 && log.calories > 0) {
        const grams = Math.max(0.1, round1((log.calories / food.per100g.calories) * 100));
        return { ...withAmount(createIngredient(food, log.id), grams, GRAM_UNIT) };
    }
    const { calories, protein, carbs, fats } = log;
    const portion = { label: 'portion', grams: 100 };
    return {
        id: log.id, name, calories, protein, carbs, fats,
        per100g: { calories, protein, carbs, fats },
        quantity: 1, unit: portion.label, unitGrams: portion.grams, units: [portion], grams: portion.grams,
    };
}

export function totalsOf(items: Macros[]): Macros {
    const t = items.reduce(
        (a, i) => ({
            calories: a.calories + safe(i.calories),
            protein: a.protein + safe(i.protein),
            carbs: a.carbs + safe(i.carbs),
            fats: a.fats + safe(i.fats),
        }),
        { ...EMPTY_MACROS }
    );
    return { calories: Math.round(t.calories), protein: round1(t.protein), carbs: round1(t.carbs), fats: round1(t.fats) };
}

export function perServing(totals: Macros, servings: number): Macros {
    const n = safe(servings) || 1;
    return {
        calories: Math.round(totals.calories / n),
        protein: round1(totals.protein / n),
        carbs: round1(totals.carbs / n),
        fats: round1(totals.fats / n),
    };
}

/** What to log when eating `eaten` servings of a dish that makes `servings`. */
export function portionOf(items: Ingredient[], eaten: number, servings: number): Ingredient[] {
    const factor = safe(eaten) / (safe(servings) || 1);
    return items.map(item => withAmount(item, (item.quantity ?? item.grams) * factor));
}

/** Plus and minus step: single grams for small amounts (oil, salt), bigger steps for the rest. */
export function stepFor(quantity: number, unitGrams: number): number {
    if (unitGrams !== 1) return quantity < 1 ? 0.5 : 1;
    if (quantity < 20) return 1;
    return quantity < 100 ? 5 : 10;
}

export function nudge(quantity: number, unitGrams: number, direction: 1 | -1): number {
    // Going down uses the step of the smaller range, so 20 g goes to 19 g and 1 egg to 0.5.
    const step = stepFor(direction < 0 ? quantity - 0.001 : quantity, unitGrams);
    const next = Math.round((quantity + direction * step) * 100) / 100;
    return next > 0 ? Math.min(next, MAX_QUANTITY) : quantity;
}

export const amountLabel = (item: Ingredient) =>
    item.unit === 'portion' ? `${formatAmount(item.quantity ?? 1)} × portion` :
    item.unit && item.unit !== 'g' && item.unit !== 'ml'
        ? `${formatAmount(item.quantity ?? 0)} × ${item.unit} (${formatAmount(item.grams)} g)`
        : `${formatAmount(item.quantity ?? item.grams)} ${item.unit || 'g'}`;
