import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { DimensionValue, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import Svg, { Defs, Pattern, Rect } from 'react-native-svg';
import { fonts } from '../../constants/theme';
import { MuscleState } from '../../engine/muscleMap';
import { Muscle, MUSCLE_LABEL } from '../../engine/profile';
import { useTheme } from '../../store/useTheme';
import { heatColor, SORE, SORE_DARK, SORE_LIGHT, usePalette } from './palette';

export const openMuscle = (muscle: Muscle) => router.push({ pathname: '/muscle/[id]', params: { id: muscle } });

/** A block of colour. Sore is striped, like on the body. */
export function Swatch({ color, width = 14, height = 14, radius = 4 }: { color: string; width?: DimensionValue; height?: number; radius?: number }) {
    return (
        <View style={{ width, height, borderRadius: radius, overflow: 'hidden', backgroundColor: color === SORE ? SORE_DARK : color }}>
            {color === SORE && (
                <Svg width="100%" height="100%">
                    <Defs>
                        <Pattern id="stripes" width={6} height={6} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                            <Rect width={3} height={6} fill={SORE_LIGHT} />
                        </Pattern>
                    </Defs>
                    <Rect width="100%" height="100%" fill="url(#stripes)" />
                </Svg>
            )}
        </View>
    );
}

export function ColorKey({ items }: { items: { color: string; label: string }[] }) {
    const { colors } = useTheme();
    return (
        <View style={styles.key} accessible accessibilityLabel={`Colours, from dark to bright: ${items.map(i => i.label).join(', ')}`}>
            {items.map(({ color, label }) => (
                <View key={label} style={styles.keyItem}>
                    <Swatch color={color} width="100%" height={8} radius={3} />
                    <Text style={[styles.keyText, { color: colors.text.tertiary }]} numberOfLines={1}>{label}</Text>
                </View>
            ))}
        </View>
    );
}

export function Card({ children, gap = 12, style }: { children: React.ReactNode; gap?: number; style?: object }) {
    const { colors } = useTheme();
    return <View style={[styles.card, { gap, backgroundColor: colors.background.card, borderColor: colors.border.primary }, style]}>{children}</View>;
}

export function CardHeader({ title, note }: { title: string; note?: string }) {
    const { colors } = useTheme();
    return (
        <View style={styles.cardHeader}>
            <Text style={[styles.cardTitle, { color: colors.text.primary }]}>{title}</Text>
            {!!note && <Text style={[styles.note, { color: colors.text.tertiary }]}>{note}</Text>}
        </View>
    );
}

/** One muscle against its goal. Opens the muscle. */
export function MuscleRow({ state, note }: { state: MuscleState; note: string }) {
    const { colors } = useTheme();
    const palette = usePalette();
    return (
        <TouchableOpacity style={styles.row} onPress={() => openMuscle(state.muscle)} accessibilityRole="button" accessibilityLabel={`${MUSCLE_LABEL[state.muscle]}, ${note}`}>
            <Text style={[styles.rowLabel, { color: colors.text.primary }]} numberOfLines={1}>{MUSCLE_LABEL[state.muscle]}</Text>
            <View style={[styles.track, { backgroundColor: colors.background.elevated }]}>
                <View style={[styles.fill, { width: `${Math.min(100, (state.sets / state.target) * 100)}%`, backgroundColor: heatColor(palette, state.amount) }]} />
            </View>
            <Text style={[styles.rowNote, { color: colors.text.tertiary }]}>{note}</Text>
            <Ionicons name="chevron-forward" size={14} color={colors.text.tertiary} />
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    key: { flexDirection: 'row', gap: 4 },
    keyItem: { flex: 1, gap: 5, alignItems: 'center' },
    keyText: { fontSize: 12 },
    card: { borderWidth: 1, borderRadius: 24, padding: 16 },
    cardHeader: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', gap: 10 },
    cardTitle: { fontFamily: fonts.heading, fontSize: 17, lineHeight: 23, flexShrink: 1 },
    note: { fontSize: 13 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 44 },
    rowLabel: { width: 108, fontSize: 14 },
    track: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden' },
    fill: { height: '100%', borderRadius: 4 },
    rowNote: { minWidth: 54, textAlign: 'right', fontSize: 13 },
});
