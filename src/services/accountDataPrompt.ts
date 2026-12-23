import { router } from 'expo-router';
import { useAlertStore } from '../store/useAlertStore';
import { useUserStore } from '../store/useUserStore';
import { CloudSyncService } from './cloudSyncService';

/** Phone and account both have data: only the user knows which one to keep. */
export function askWhichDataToKeep() {
    const { showAlert } = useAlertStore.getState();

    const choose = async (keep: 'phone' | 'account') => {
        try {
            await CloudSyncService.resolveConflict(keep);
            await useUserStore.getState().loadUser();
            router.replace('/');
        } catch (error) {
            console.warn('Could not load the account data:', error);
            showAlert('Could not load your account', 'Check your internet connection. Nothing was changed.', [
                { text: 'Choose again', onPress: askWhichDataToKeep },
            ]);
        }
    };

    const confirm = (keep: 'phone' | 'account') => showAlert(
        'Are you sure?',
        keep === 'phone'
            ? 'The workouts and meals saved in your account will be replaced by the ones on this phone.'
            : 'The workouts and meals on this phone will be replaced by the ones in your account.',
        [
            { text: 'Back', style: 'cancel', onPress: askWhichDataToKeep },
            { text: 'Replace', style: 'destructive', onPress: () => choose(keep) },
        ]
    );

    showAlert('Which data do you want to keep?', 'This phone already has workouts or meals that are not part of this account.', [
        { text: 'My account', onPress: () => confirm('account') },
        { text: 'This phone', onPress: () => confirm('phone') },
    ]);
}
