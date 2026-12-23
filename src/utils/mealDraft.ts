import type { Ingredient } from './recipe';

/** Hands items from the Add food screen to the meal builder ("Save as template"). */
let draft: { name: string; items: Ingredient[] } | null = null;

export const setMealDraft = (name: string, items: Ingredient[]) => { draft = { name, items }; };

export function takeMealDraft() {
    const d = draft;
    draft = null;
    return d;
}
