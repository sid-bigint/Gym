import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardVisible } from './useKeyboardVisible';

/**
 * Bottom padding for bars and sheets that touch the bottom of the screen, so the phone's own navigation
 * buttons never cover them. With the keyboard open those buttons are out of the way.
 */
export function useBottomSpace(min: number) {
    const insets = useSafeAreaInsets();
    const typing = useKeyboardVisible();
    return typing ? Math.min(min, 12) : Math.max(min, insets.bottom + 10);
}
