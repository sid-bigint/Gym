import { getDatabase } from '../db/database';
import { CloudSyncService } from './cloudSyncService';

import { Ingredient, normalizeIngredient, totalsOf } from '../utils/recipe';

export type SavedMealItem = Ingredient;

export interface SavedMeal {
    id: number;
    userId: number;
    name: string;
    items: SavedMealItem[];
    /** How many portions the whole recipe makes. */
    servings: number;
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
    createdAt?: string;
}

function mapSavedMeal(row: any): SavedMeal {
    let items: SavedMealItem[] = [];
    try {
        const parsed = JSON.parse(row.items_json || '[]');
        items = Array.isArray(parsed) ? parsed.map(normalizeIngredient) : [];
    } catch {
        items = [];
    }

    return {
        id: row.id,
        userId: row.user_id,
        name: row.name,
        items,
        servings: Number(row.servings) > 0 ? Number(row.servings) : 1,
        calories: Number(row.calories || 0),
        protein: Number(row.protein || 0),
        carbs: Number(row.carbs || 0),
        fats: Number(row.fats || 0),
        createdAt: row.created_at,
    };
}

export async function getSavedMeals(userId: number): Promise<SavedMeal[]> {
    const db = await getDatabase();
    const rows = await db.getAllAsync<any>(
        'SELECT * FROM saved_meals WHERE user_id = ? ORDER BY id DESC',
        [userId]
    );
    return rows.map(mapSavedMeal);
}

export async function getSavedMeal(id: number, userId: number): Promise<SavedMeal | null> {
    const db = await getDatabase();
    const row = await db.getFirstAsync<any>('SELECT * FROM saved_meals WHERE id = ? AND user_id = ?', [id, userId]);
    return row ? mapSavedMeal(row) : null;
}

export async function addSavedMeal(
    userId: number,
    name: string,
    items: SavedMealItem[],
    servings = 1,
): Promise<SavedMeal> {
    const db = await getDatabase();
    const totals = totalsOf(items);

    const result = await db.runAsync(
        `INSERT INTO saved_meals (user_id, name, items_json, calories, protein, carbs, fats, servings)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        [
            userId,
            name.trim(),
            JSON.stringify(items),
            totals.calories,
            totals.protein,
            totals.carbs,
            totals.fats,
            servings,
        ]
    );
    CloudSyncService.scheduleBackup('saved-meal-created');

    return {
        id: Number(result.lastInsertRowId),
        userId,
        name: name.trim(),
        items,
        servings,
        calories: totals.calories,
        protein: totals.protein,
        carbs: totals.carbs,
        fats: totals.fats,
    };
}

export async function deleteSavedMeal(id: number, userId: number): Promise<void> {
    const db = await getDatabase();
    await db.runAsync('DELETE FROM saved_meals WHERE id = ? AND user_id = ?', [id, userId]);
    CloudSyncService.scheduleBackup('saved-meal-deleted');
}

export async function updateSavedMeal(
    id: number,
    userId: number,
    name: string,
    items: SavedMealItem[],
    servings?: number
): Promise<void> {
    const db = await getDatabase();
    const totals = totalsOf(items);

    await db.runAsync(
        `UPDATE saved_meals 
         SET name = ?, items_json = ?, calories = ?, protein = ?, carbs = ?, fats = ?, servings = COALESCE(?, servings)
         WHERE id = ? AND user_id = ?`,
        [
            name.trim(),
            JSON.stringify(items),
            totals.calories,
            totals.protein,
            totals.carbs,
            totals.fats,
            servings ?? null,
            id,
            userId
        ]
    );
    CloudSyncService.scheduleBackup('saved-meal-updated');
}
