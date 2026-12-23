import AsyncStorage from '@react-native-async-storage/async-storage';
import { get, ref, remove, set } from 'firebase/database';
import { auth, rtdb } from '../config/firebase';
import { LEGACY_EXERCISE_ALIASES } from '../data/legacyExerciseAliases';
import legacyExerciseList from '../data/legacyExerciseIds.json';
import { getDatabase } from '../db/database';
import { useSyncStore } from '../store/useSyncStore';
import { decideAccountAction, UNDECIDED } from './backupRules';
import { BACKUP_VERSION, clearUserData, countUserData, exportSnapshot, importSnapshot } from './backupSnapshot';

/**
 * - ready: this phone's data belongs to the account, backups are on
 * - restored: the online backup was copied to this phone
 * - ask: phone and account both have data, see resolveConflict
 * - failed: could not check the backup. Nothing is uploaded until a later check works.
 * - off: guest or signed out
 */
export type AccountStatus = 'ready' | 'restored' | 'ask' | 'failed' | 'off';

const OWNER_KEY = '@backup_owner';
const NETWORK_TIMEOUT = 15000;
const legacy = { list: legacyExerciseList as [string, string][], aliases: LEGACY_EXERCISE_ALIASES };

let syncTimer: ReturnType<typeof setTimeout> | null = null;
let isSyncing = false;
let changedWhileSyncing = false;
let isRestoring = false;

const backupUser = () => {
    const user = auth.currentUser;
    return user && !user.isAnonymous ? user : null;
};

/** Firebase waits forever while offline, so anything the user waits for needs a limit. */
function withTimeout<T>(work: Promise<T>, ms = NETWORK_TIMEOUT): Promise<T> {
    let timer: ReturnType<typeof setTimeout>;
    return Promise.race([
        work,
        new Promise<T>((_, reject) => { timer = setTimeout(() => reject(new Error('No answer from the server')), ms); }),
    ]).finally(() => clearTimeout(timer));
}

async function fetchBackup(uid: string) {
    const snapshot = await withTimeout(get(ref(rtdb, `users/${uid}/backup`)));
    const payload = snapshot.val();
    return payload?.data ? payload : null;
}

async function restore(uid: string, payload: any) {
    isRestoring = true;
    try {
        await importSnapshot(await getDatabase() as any, payload.data, Number(payload.version) || 1, legacy);
        await AsyncStorage.setItem(OWNER_KEY, uid);
        useSyncStore.setState({ lastSyncedAt: payload.updatedAt ?? null, hasPendingChanges: false });
    } finally {
        isRestoring = false;
    }
}

export const CloudSyncService = {
    /**
     * Must succeed before anything is uploaded: it makes sure a backup is never replaced by an empty
     * phone or by somebody else's data.
     */
    async prepareAccount({ alreadySignedIn = false } = {}): Promise<AccountStatus> {
        const user = backupUser();
        if (!user) return 'off';
        try {
            let owner = await AsyncStorage.getItem(OWNER_KEY);
            if (owner === user.uid) return 'ready';
            if (owner === null && !alreadySignedIn) {
                owner = UNDECIDED;
                await AsyncStorage.setItem(OWNER_KEY, owner);
            }

            const phoneHasData = (await countUserData(await getDatabase() as any)) > 0;
            // Updated from a version that stored no owner: this phone has been backing up to this account
            // all along, so there is no need to wait for the network.
            const knownPhone = owner === null && phoneHasData;
            const payload = knownPhone ? null : await fetchBackup(user.uid);
            const action = decideAccountAction({
                uid: user.uid,
                owner,
                phoneHasData,
                cloudHasBackup: !!payload,
                alreadySignedIn,
            });

            if (action === 'ask') return 'ask';
            if (action === 'restore') {
                await restore(user.uid, payload);
                return 'restored';
            }
            await AsyncStorage.setItem(OWNER_KEY, user.uid);
            return 'ready';
        } catch (error) {
            console.warn('Could not check the online backup:', error);
            return 'failed';
        }
    },

    /** The user's answer to status "ask". Throws if the backup cannot be loaded; nothing changes then. */
    async resolveConflict(keep: 'phone' | 'account') {
        const user = backupUser();
        if (!user) return;
        if (keep === 'phone') {
            await AsyncStorage.setItem(OWNER_KEY, user.uid);
            CloudSyncService.scheduleBackup('kept-phone-data');
            return;
        }
        const payload = await fetchBackup(user.uid);
        if (payload) {
            await restore(user.uid, payload);
        } else {
            await clearUserData(await getDatabase() as any);
            await AsyncStorage.setItem(OWNER_KEY, user.uid);
        }
    },

    /** Returns true once the backup is stored online. */
    async backupNow(reason = 'manual'): Promise<boolean> {
        const user = backupUser();
        if (!user || isRestoring) return false;
        if (isSyncing) {
            changedWhileSyncing = true;
            return false;
        }

        isSyncing = true;
        useSyncStore.setState({ isSyncing: true });
        let done = false;
        try {
            if (await AsyncStorage.getItem(OWNER_KEY) !== user.uid) {
                // The check at login did not finish; try again before uploading anything.
                const status = await CloudSyncService.prepareAccount();
                // Loaded here because both of these import this file.
                if (status === 'restored') await require('../store/useUserStore').useUserStore.getState().loadUser();
                if (status === 'ask') require('./accountDataPrompt').askWhichDataToKeep();
                if (status !== 'ready') return false;
            }
            changedWhileSyncing = false;
            const data = await exportSnapshot(await getDatabase() as any);
            const syncedAt = new Date().toISOString();
            await set(ref(rtdb, `users/${user.uid}/backup`), { version: BACKUP_VERSION, reason, updatedAt: syncedAt, data });
            done = true;
            useSyncStore.setState({ lastSyncedAt: syncedAt, hasPendingChanges: changedWhileSyncing });
            console.log(`Cloud backup completed: ${reason}`);
        } catch (error) {
            useSyncStore.setState({ hasPendingChanges: true });
            console.error('Cloud backup failed:', error);
        } finally {
            isSyncing = false;
            useSyncStore.setState({ isSyncing: false });
        }
        if (done && changedWhileSyncing) CloudSyncService.scheduleBackup('changed-during-backup');
        return done;
    },

    scheduleBackup(reason = 'local-change') {
        if (!backupUser()) return;

        useSyncStore.setState({ hasPendingChanges: true });

        if (syncTimer) {
            clearTimeout(syncTimer);
        }

        syncTimer = setTimeout(() => {
            syncTimer = null;
            CloudSyncService.backupNow(reason);
        }, 1200);
    },

    /** Uploads the latest changes before logging out. False means the online backup may be behind. */
    async backupBeforeLogout(): Promise<boolean> {
        if (!backupUser()) return true;
        if (syncTimer) {
            clearTimeout(syncTimer);
            syncTimer = null;
        }
        return withTimeout(CloudSyncService.backupNow('logout'), 10000).catch(() => false);
    },

    /** Removes everything stored online for the signed-in account. */
    async deleteCloudData() {
        const user = auth.currentUser;
        if (!user) return;
        if (syncTimer) {
            clearTimeout(syncTimer);
            syncTimer = null;
        }
        await withTimeout(remove(ref(rtdb, `users/${user.uid}`)));
    },

    forgetAccount: () => AsyncStorage.removeItem(OWNER_KEY),
};
