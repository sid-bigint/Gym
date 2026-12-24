import React from 'react';
import { StyleSheet, View } from 'react-native';
import { CARDIO_MINUTES } from '../../engine/cardio';
import { Chip } from './parts';

/** "Do you want cardio at the end?" */
export function CardioPicker({ value, onChange, allowed = () => true }: { value: number; onChange: (minutes: number) => void; allowed?: (minutes: number) => boolean }) {
    return (
        <View style={styles.row}>
            <Chip label="No" grow selected={value === 0} onPress={() => onChange(0)} />
            {CARDIO_MINUTES.map(m => <Chip key={m} label={`${m} min`} grow selected={value === m} disabled={!allowed(m)} onPress={() => onChange(m)} />)}
        </View>
    );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', gap: 6 } });
