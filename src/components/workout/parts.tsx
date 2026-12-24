/** Small pieces shared by the workout screens. */
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { fonts } from '../../constants/theme';
import { MuscleWeek } from '../../engine/planner';
import { MUSCLE_LABEL, profileOf } from '../../engine/profile';
import type { Suggestion } from '../../engine/session';
import { useTheme } from '../../store/useTheme';
import type { Exercise } from '../../types';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export function ExerciseThumb({ exercise, size = 52 }: { exercise: Pick<Exercise, 'images'>; size?: number }) {
    const { colors } = useTheme();
    const uri = exercise.images?.[0];
    return (
        // The pictures have a white background, so they sit on a white tile.
        <View style={[styles.thumb, { width: size, height: size, backgroundColor: uri ? '#FFFFFF' : colors.tint.blueBg }]}>
            {uri
                ? <Image source={{ uri }} recyclingKey={uri} style={styles.fill} contentFit="contain" transition={120} />
                : <Ionicons name="barbell-outline" size={size * 0.45} color={colors.tint.blueText} />}
        </View>
    );
}

/** "3 sets x 8-12 reps", or seconds for holds. */
export function targetText(exercise: Exercise, sets: number, reps: number, repsMax?: number | null) {
    if (profileOf(exercise).unit === 'min') return sets > 1 ? `${sets} × ${reps} min` : `${reps} min`;
    const range = repsMax && repsMax > reps ? `${reps}-${repsMax}` : `${reps}`;
    return `${sets} ${sets === 1 ? 'set' : 'sets'} × ${range} ${profileOf(exercise).timed ? 'sec' : 'reps'}`;
}

export const restText = (seconds: number) =>
    seconds < 60 ? `${seconds} sec` : seconds % 60 === 0 ? `${seconds / 60} min` : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')} min`;

export function Chip({ label, icon, selected, onPress, disabled, grow }: {
    label: string; icon?: string; selected: boolean; onPress: () => void; disabled?: boolean; grow?: boolean;
}) {
    const { colors } = useTheme();
    const color = selected ? colors.text.inverse : colors.text.secondary;
    return (
        <TouchableOpacity
            onPress={onPress}
            disabled={disabled}
            style={[
                styles.chip,
                grow && styles.growChip,
                { backgroundColor: selected ? colors.accent.primary : colors.background.card, borderColor: selected ? colors.accent.primary : colors.border.primary, opacity: disabled ? 0.4 : 1 },
            ]}
            accessibilityRole="button"
            accessibilityState={{ selected, disabled }}
        >
            {!!icon && <Ionicons name={icon as IconName} size={17} color={color} />}
            <Text style={[styles.chipText, { color }]} numberOfLines={1}>{label}</Text>
        </TouchableOpacity>
    );
}

export function Stepper({ label, value, onChange, step = 1, min = 1, max = 99, format = String }: {
    label: string; value: number; onChange: (value: number) => void; step?: number; min?: number; max?: number; format?: (value: number) => string;
}) {
    const { colors } = useTheme();
    const button = (icon: IconName, by: number, name: string) => {
        const next = value + by;
        const off = next < min || next > max;
        return (
            <TouchableOpacity
                onPress={() => onChange(next)}
                disabled={off}
                style={[styles.stepButton, { backgroundColor: colors.background.elevated, opacity: off ? 0.35 : 1 }]}
                accessibilityRole="button"
                accessibilityLabel={`${name} ${label}`}
            >
                <Ionicons name={icon} size={20} color={colors.text.primary} />
            </TouchableOpacity>
        );
    };
    return (
        <View style={styles.stepper}>
            <Text style={[styles.stepLabel, { color: colors.text.secondary }]}>{label}</Text>
            {button('remove', -step, 'Less')}
            <Text style={[styles.stepValue, { color: colors.text.primary }]}>{format(value)}</Text>
            {button('add', step, 'More')}
        </View>
    );
}

/** Marks a pump finisher or a superset. */
export function TechniqueTag({ kind }: { kind: 'pump' | 'superset' }) {
    const { colors } = useTheme();
    const pump = kind === 'pump';
    const color = pump ? colors.tint.orangeText : colors.tint.blueText;
    return (
        <View style={[styles.techTag, { backgroundColor: pump ? colors.tint.orangeBg : colors.tint.blueBg }]}>
            <Ionicons name={pump ? 'flame' : 'link'} size={12} color={color} />
            <Text style={[styles.techText, { color }]}>{pump ? 'Pump finisher' : 'Superset'}</Text>
        </View>
    );
}

const KIND_ICON: Record<Suggestion['kind'], IconName> = { variation: 'git-compare-outline', pair: 'add-circle-outline', rested: 'battery-charging-outline' };

/** Suggested exercises with the reason for each. Tapping the row adds it, tapping the picture shows how to do it. */
export function SuggestionList({ suggestions, onAdd, onDetails }: {
    suggestions: Suggestion<Exercise>[]; onAdd: (exercise: Exercise) => void; onDetails?: (exercise: Exercise) => void;
}) {
    const { colors } = useTheme();
    return (
        <View style={styles.list}>
            {suggestions.map(({ exercise, kind, title, reason }) => (
                <TouchableOpacity
                    key={exercise.id}
                    style={[styles.suggestion, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}
                    onPress={() => onAdd(exercise)}
                    accessibilityRole="button"
                    accessibilityLabel={`Add ${exercise.name}. ${reason}`}
                >
                    <TouchableOpacity onPress={() => onDetails?.(exercise)} disabled={!onDetails} accessibilityRole="button" accessibilityLabel={`Details for ${exercise.name}`}>
                        <ExerciseThumb exercise={exercise} />
                    </TouchableOpacity>
                    <View style={styles.grow}>
                        <View style={styles.tag}>
                            <Ionicons name={KIND_ICON[kind]} size={13} color={colors.tint.accentText} />
                            <Text style={[styles.tagText, { color: colors.tint.accentText }]} numberOfLines={1}>{kind === 'variation' ? 'Try another version' : title}</Text>
                        </View>
                        <Text style={[styles.name, { color: colors.text.primary }]} numberOfLines={2}>{exercise.name}</Text>
                        <Text style={[styles.reason, { color: colors.text.tertiary }]}>{reason}</Text>
                    </View>
                    <View style={[styles.add, { backgroundColor: colors.background.elevated }]}>
                        <Ionicons name="add" size={22} color={colors.text.primary} />
                    </View>
                </TouchableOpacity>
            ))}
        </View>
    );
}

export function TipBox({ text, tone = 'idea' }: { text: string; tone?: 'idea' | 'warning' }) {
    const { colors } = useTheme();
    const warn = tone === 'warning';
    return (
        <View style={[styles.tip, { backgroundColor: warn ? colors.tint.orangeBg : colors.tint.blueBg }]}>
            <Ionicons name={warn ? 'alert-circle-outline' : 'bulb-outline'} size={18} color={warn ? colors.tint.orangeText : colors.tint.blueText} />
            <Text style={[styles.tipText, { color: colors.text.secondary }]}>{text}</Text>
        </View>
    );
}

/** Weekly sets per muscle against the target. */
export function WeekBars({ week }: { week: MuscleWeek[] }) {
    const { colors } = useTheme();
    return (
        <View style={styles.bars}>
            {week.map(({ muscle, sets, target, status }) => {
                const color = status === 'low' ? colors.tint.orangeText : status === 'high' ? colors.tint.redText : colors.accent.primary;
                return (
                    <View key={muscle} style={styles.barRow} accessible accessibilityLabel={`${MUSCLE_LABEL[muscle]}: ${sets} sets a week, aim for ${target}`}>
                        <Text style={[styles.barLabel, { color: colors.text.secondary }]} numberOfLines={1}>{MUSCLE_LABEL[muscle]}</Text>
                        <View style={[styles.track, { backgroundColor: colors.background.elevated }]}>
                            <View style={[styles.barFill, { width: `${Math.min(100, (sets / target) * 100)}%`, backgroundColor: color }]} />
                        </View>
                        <Text style={[styles.barValue, { color: status === 'good' ? colors.text.tertiary : color }]}>{sets} / {target}</Text>
                    </View>
                );
            })}
        </View>
    );
}

const styles = StyleSheet.create({
    fill: { width: '100%', height: '100%' },
    grow: { flex: 1 },
    growChip: { flex: 1, paddingHorizontal: 4 },
    thumb: { borderRadius: 14, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
    chip: { minHeight: 46, paddingHorizontal: 16, borderRadius: 23, borderWidth: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
    chipText: { fontSize: 14, fontWeight: '600' },
    list: { gap: 10 },
    stepper: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48 },
    stepLabel: { flex: 1, fontSize: 15 },
    stepButton: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    stepValue: { minWidth: 62, textAlign: 'center', fontFamily: fonts.heading, fontSize: 18 },
    techTag: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, marginBottom: 3 },
    techText: { fontSize: 12, fontWeight: '600' },
    suggestion: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 22, borderWidth: 1 },
    tag: { flexDirection: 'row', alignItems: 'center', gap: 5, marginBottom: 2 },
    tagText: { flex: 1, fontSize: 12, fontWeight: '600' },
    name: { fontSize: 15, fontWeight: '600', lineHeight: 20 },
    reason: { fontSize: 13, lineHeight: 18, marginTop: 1 },
    add: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    tip: { flexDirection: 'row', gap: 10, padding: 14, borderRadius: 18 },
    tipText: { flex: 1, fontSize: 14, lineHeight: 20 },
    bars: { gap: 9 },
    barRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    barLabel: { width: 108, fontSize: 13 },
    track: { flex: 1, height: 8, borderRadius: 4, overflow: 'hidden' },
    barFill: { height: '100%', borderRadius: 4 },
    barValue: { width: 54, textAlign: 'right', fontSize: 13, fontFamily: fonts.heading },
});
