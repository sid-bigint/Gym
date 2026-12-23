/**
 * Turns the local database into a backup and back again.
 *
 * Exercises get different row ids on different phones, so a backup also stores which exercise each id
 * meant (source id and name) and restoring looks the exercise up again instead of trusting the number.
 */

type Row = Record<string, any>;
export type Snapshot = Record<string, Row[]>;

/** The part of the expo-sqlite database this file needs. */
export interface BackupDb {
    getAllAsync<T = any>(sql: string, params?: any[]): Promise<T[]>;
    getFirstAsync<T = any>(sql: string, params?: any[]): Promise<T | null>;
    runAsync(sql: string, params?: any[]): Promise<{ lastInsertRowId: number }>;
    execAsync(sql: string): Promise<void>;
    withTransactionAsync(task: () => Promise<void>): Promise<void>;
}

export interface LegacyExercises {
    /** [name, category] of the previous library, in row id order starting at 1. */
    list: [string, string][];
    /** Previous name (lower case) -> name in the current library. */
    aliases: Record<string, string>;
}

/** Version 1 backups had no exerciseRefs and always came from the previous exercise library. */
export const BACKUP_VERSION = 2;

const TABLES = [
    'users', 'folders', 'routines', 'routine_exercises',
    'workout_sessions', 'workout_sets_v2', 'muscle_stats', 'muscle_recovery',
    'meal_sessions', 'nutrition_logs', 'recent_foods', 'water_logs',
    'custom_foods', 'saved_meals', 'progress_measurements',
];
const EXERCISE_TABLES = ['routine_exercises', 'workout_sets_v2'];

/** Things the user created. The profile row does not count: every fresh install has one. */
const USER_DATA = [
    'routines', 'folders', 'workout_sessions', 'meal_sessions', 'nutrition_logs', 'water_logs',
    'custom_foods', 'saved_meals', 'progress_measurements',
];

export async function countUserData(db: BackupDb): Promise<number> {
    let total = 0;
    for (const table of USER_DATA) {
        const row = await db.getFirstAsync<{ count: number }>(`SELECT COUNT(*) as count FROM ${table}`);
        total += Number(row?.count || 0);
    }
    const custom = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) as count FROM exercises WHERE is_custom = 1');
    return total + Number(custom?.count || 0);
}

export async function exportSnapshot(db: BackupDb): Promise<Snapshot> {
    const snapshot: Snapshot = {};
    for (const table of TABLES) {
        snapshot[table] = await db.getAllAsync(`SELECT * FROM ${table}`);
    }
    snapshot.exercises = await db.getAllAsync('SELECT * FROM exercises WHERE is_custom = 1');
    snapshot.exerciseRefs = await db.getAllAsync(
        `SELECT id, source_id, name, muscle_group FROM exercises WHERE id IN (
            SELECT exercise_id FROM routine_exercises UNION SELECT exercise_id FROM workout_sets_v2
        )`
    );
    return snapshot;
}

async function clearTables(db: BackupDb) {
    for (const table of TABLES) await db.runAsync(`DELETE FROM ${table}`);
    await db.runAsync('DELETE FROM exercises WHERE is_custom = 1');
}

/** Foreign key checks can only be switched outside a transaction. All or nothing: an error changes nothing. */
async function inOneStep(db: BackupDb, task: () => Promise<void>) {
    await db.execAsync('PRAGMA foreign_keys = OFF;');
    try {
        await db.withTransactionAsync(task);
    } finally {
        await db.execAsync('PRAGMA foreign_keys = ON;');
    }
}

export const clearUserData = (db: BackupDb) => inOneStep(db, () => clearTables(db));

/** Firebase returns lists with gaps as objects and drops empty lists. */
const rowsOf = (value: any): Row[] => (value ? Object.values(value).filter(Boolean) as Row[] : []);

async function insertRow(db: BackupDb, table: string, row: Row, columns: Set<string>) {
    // A backup from a newer app version may have columns this one does not know.
    const entries = Object.entries(row).filter(([key, value]) => value !== undefined && columns.has(key));
    if (entries.length === 0) return 0;
    const result = await db.runAsync(
        `INSERT OR REPLACE INTO ${table} (${entries.map(([key]) => key).join(', ')}) VALUES (${entries.map(() => '?').join(', ')})`,
        entries.map(([, value]) => value)
    );
    return result.lastInsertRowId;
}

const columnsOf = async (db: BackupDb, table: string) =>
    new Set((await db.getAllAsync<{ name: string }>(`PRAGMA table_info(${table})`)).map(c => c.name));

/** Replaces the local data with the backup. */
export async function importSnapshot(db: BackupDb, snapshot: Snapshot, version: number, legacy: LegacyExercises) {
    await inOneStep(db, async () => {
        await clearTables(db);

        const exerciseColumns = await columnsOf(db, 'exercises');
        const newIds = new Map<number, number>();
        for (const { id, ...exercise } of rowsOf(snapshot.exercises)) {
            newIds.set(Number(id), await insertRow(db, 'exercises', exercise, exerciseColumns));
        }

        const refs = new Map(rowsOf(snapshot.exerciseRefs).map(r => [Number(r.id), r]));
        const findByName = (name: string) => db.getFirstAsync<{ id: number }>(
            'SELECT id FROM exercises WHERE is_custom = 0 AND LOWER(name) = ? LIMIT 1', [name.trim().toLowerCase()]
        );

        const resolveExercise = async (oldId: number) => {
            const known = newIds.get(oldId);
            if (known !== undefined) return known;

            const old = version < 2 ? legacy.list[oldId - 1] : undefined;
            const ref = refs.get(oldId);
            const name: string = ref?.name ?? old?.[0] ?? 'Unknown exercise';
            const alias = legacy.aliases[name.trim().toLowerCase()];

            const match = (ref?.source_id && await db.getFirstAsync<{ id: number }>('SELECT id FROM exercises WHERE source_id = ? LIMIT 1', [ref.source_id]))
                || await findByName(name)
                || (alias && await findByName(alias));
            // Not in this library: keep the history by adding it as a custom exercise.
            const id = match
                ? match.id
                : await insertRow(db, 'exercises', { name, muscle_group: ref?.muscle_group ?? old?.[1] ?? 'General', type: 'General', images: '[]', instructions: '[]', is_custom: 1 }, exerciseColumns);
            newIds.set(oldId, id);
            return id;
        };

        for (const table of TABLES) {
            const columns = await columnsOf(db, table);
            for (const row of rowsOf(snapshot[table])) {
                const next = EXERCISE_TABLES.includes(table)
                    ? { ...row, exercise_id: await resolveExercise(Number(row.exercise_id)) }
                    : row;
                await insertRow(db, table, next, columns);
            }
        }
    });
}
