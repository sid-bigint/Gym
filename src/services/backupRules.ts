/**
 * Decides what to do with the data on the phone and the backup online when an account is used.
 * Kept free of app code so every case can be tested.
 */
export interface AccountSituation {
    uid: string;
    /** Account the data on this phone belongs to; null if it was never linked to one. */
    owner: string | null;
    phoneHasData: boolean;
    cloudHasBackup: boolean;
    /** The session was already open when the app started, on a version that did not store an owner. */
    alreadySignedIn: boolean;
}

export type AccountAction =
    | 'keep-phone' // back up from this phone
    | 'restore' // the phone is empty, bring the backup back
    | 'ask'; // both sides hold data, only the user can choose

export function decideAccountAction({ uid, owner, phoneHasData, cloudHasBackup, alreadySignedIn }: AccountSituation): AccountAction {
    if (owner === uid) return 'keep-phone';
    if (!phoneHasData) return cloudHasBackup ? 'restore' : 'keep-phone';
    if (owner === null && alreadySignedIn) return 'keep-phone';
    if (owner === null || owner === UNDECIDED) return cloudHasBackup ? 'ask' : 'keep-phone';
    return 'ask'; // the data belongs to another account
}

/** Stored as the owner from the moment of login until the choice has been made. */
export const UNDECIDED = 'undecided';
