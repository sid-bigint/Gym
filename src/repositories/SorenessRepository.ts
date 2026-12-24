import { format, subDays } from 'date-fns';
import { getDatabase } from '../db/database';
import { isSore, SORE_DAYS } from '../engine/muscleMap';
import { Muscle, MUSCLE_LABEL } from '../engine/profile';

const dayKey = (date: Date) => format(date, 'yyyy-MM-dd');

/**
 * Which muscles the user marked as sore. Lives in muscle_recovery, which is already part of the backup.
 * Rows from the old body map use names like "Chest" there and are ignored.
 */
export const SorenessRepository = {
    /** muscle -> the day it was marked, only while it still counts. */
    async getSore(userId: number, now = new Date()): Promise<Partial<Record<Muscle, string>>> {
        const db = await getDatabase();
        const rows = await db.getAllAsync<{ muscle: string; date: string; status: string }>(
            `SELECT muscle_group as muscle, date, recovery_status as status FROM muscle_recovery
             WHERE user_id = ? AND date >= ? ORDER BY date ASC`,
            [String(userId), dayKey(subDays(now, SORE_DAYS))]
        );
        const sore: Partial<Record<Muscle, string>> = {};
        for (const { muscle, date, status } of rows) {
            if (!(muscle in MUSCLE_LABEL)) continue;
            // Rows come oldest first, so a later "fine again" removes an earlier mark.
            if (status === 'SORE' && isSore(date, now.getTime())) sore[muscle as Muscle] = date;
            else delete sore[muscle as Muscle];
        }
        return sore;
    },

    async mark(userId: number, muscle: Muscle, sore: boolean, now = new Date()): Promise<void> {
        const db = await getDatabase();
        await db.runAsync(
            `INSERT OR REPLACE INTO muscle_recovery (user_id, muscle_group, date, soreness, recovery_status) VALUES (?, ?, ?, ?, ?)`,
            [String(userId), muscle, dayKey(now), sore ? 7 : 0, sore ? 'SORE' : 'FRESH']
        );
    },
};
