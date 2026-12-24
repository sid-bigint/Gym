import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { EQUIPMENT, EQUIPMENT_PRESETS } from '../../engine/equipment';
import type { Need } from '../../engine/profile';
import { Chip } from './parts';

/** Quick presets. The single items only show for people who have something in between. */
export function EquipmentPicker({ value, onChange }: { value: Need[]; onChange: (value: Need[]) => void }) {
    const preset = EQUIPMENT_PRESETS.find(p => p.needs.length === value.length && p.needs.every(n => value.includes(n)));
    const [custom, setCustom] = useState(!preset);
    return (
        <View style={styles.gap}>
            <View style={styles.wrap}>
                {EQUIPMENT_PRESETS.map(p => (
                    <Chip key={p.id} label={p.label} icon={p.icon} selected={!custom && preset?.id === p.id} onPress={() => { setCustom(false); onChange(p.needs); }} />
                ))}
                <Chip label="Choose myself" icon="options-outline" selected={custom} onPress={() => setCustom(true)} />
            </View>
            {custom && (
                <View style={styles.wrap}>
                    {EQUIPMENT.map(e => {
                        const on = value.includes(e.value);
                        return <Chip key={e.value} label={e.label} icon={on ? 'checkmark' : undefined} selected={on} onPress={() => onChange(on ? value.filter(v => v !== e.value) : [...value, e.value])} />;
                    })}
                </View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    gap: { gap: 14 },
    wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
});
