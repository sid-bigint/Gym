import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../../store/useTheme';
import { fonts } from '../../../constants/theme';
import type { Macros } from '../../../utils/recipe';

/** Big calories on the left, the three macros on the right. */
export function MacroSummary({ macros, label }: { macros: Macros; label: string }) {
    const { colors } = useTheme();
    const items = [
        { key: 'Protein', value: macros.protein, color: colors.nutrition.protein },
        { key: 'Carbs', value: macros.carbs, color: colors.nutrition.carbs },
        { key: 'Fats', value: macros.fats, color: colors.nutrition.fats },
    ];
    return (
        <View style={styles.row}>
            <View style={{ flex: 1 }}>
                <Text style={[styles.label, { color: colors.text.tertiary }]}>{label}</Text>
                <Text style={[styles.kcal, { color: colors.text.primary }]} numberOfLines={1} adjustsFontSizeToFit>
                    {macros.calories}<Text style={[styles.unit, { color: colors.text.tertiary }]}> kcal</Text>
                </Text>
            </View>
            {items.map(i => (
                <View key={i.key} style={styles.macro}>
                    <Text style={[styles.value, { color: i.color }]}>{i.value}g</Text>
                    <Text style={[styles.label, { color: colors.text.tertiary }]}>{i.key}</Text>
                </View>
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    label: { fontSize: 12 },
    kcal: { fontFamily: fonts.heading, fontSize: 28, lineHeight: 34 },
    unit: { fontFamily: fonts.headingMedium, fontSize: 14 },
    macro: { alignItems: 'center', minWidth: 46 },
    value: { fontFamily: fonts.heading, fontSize: 16, lineHeight: 20 },
});
