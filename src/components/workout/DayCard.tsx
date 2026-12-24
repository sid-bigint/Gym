/** One day of a plan: what it is for, the exercises with their extras, and the cardio at the end. */
import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { fonts } from '../../constants/theme';
import type { PlanDay, PlanItem } from '../../engine/planner';
import { useTheme } from '../../store/useTheme';
import type { Exercise } from '../../types';
import { ExerciseThumb, restText, targetText, TechniqueTag } from './parts';

interface DayCardProps {
    day: PlanDay<Exercise>;
    number: number;
    startOpen?: boolean;
    onShuffle: () => void;
    onAdd: () => void;
    onEdit: (item: number | 'cardio') => void;
    onDetails: (exercise: Exercise) => void;
}

export function DayCard({ day, number, startOpen = false, onShuffle, onAdd, onEdit, onDetails }: DayCardProps) {
    const { colors } = useTheme();
    const [open, setOpen] = useState(startOpen);
    const sets = day.items.reduce((sum, i) => sum + i.sets, 0);

    const editButton = (name: string, item: number | 'cardio') => (
        <TouchableOpacity style={[styles.round, { backgroundColor: colors.background.elevated }]} onPress={() => onEdit(item)} accessibilityRole="button" accessibilityLabel={`Change ${name}`}>
            <Ionicons name="create-outline" size={19} color={colors.text.primary} />
        </TouchableOpacity>
    );
    const row = (item: PlanItem<Exercise>, i: number) => {
        const first = !!item.superset && day.items[i + 1]?.superset === item.superset;
        const second = !!item.superset && day.items[i - 1]?.superset === item.superset;
        const rest = first ? 'no rest, go to the next one' : `rest ${restText(item.restSeconds)}${second ? ' after both' : ''}`;
        return (
            <View key={item.exercise.id} style={[styles.item, first && styles.first]}>
                {(first || second) && <View style={[styles.link, { backgroundColor: colors.tint.blueText }, first ? styles.linkDown : styles.linkUp]} />}
                <TouchableOpacity style={styles.main} onPress={() => onDetails(item.exercise)} accessibilityRole="button" accessibilityLabel={`${item.exercise.name}, tap for how to do it`}>
                    <ExerciseThumb exercise={item.exercise} />
                    <View style={styles.text}>
                        {item.technique === 'pump' && <TechniqueTag kind="pump" />}
                        {first && <TechniqueTag kind="superset" />}
                        <Text style={[styles.name, { color: colors.text.primary }]} numberOfLines={2}>{item.exercise.name}</Text>
                        <Text style={[styles.target, { color: colors.text.secondary }]}>{targetText(item.exercise, item.sets, item.repsMin, item.repsMax)} · {rest}</Text>
                        <Text style={[styles.muted, { color: colors.text.tertiary }]}>{item.why}</Text>
                    </View>
                </TouchableOpacity>
                {editButton(item.exercise.name, i)}
            </View>
        );
    };

    return (
        <View style={[styles.card, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
            <TouchableOpacity style={styles.header} onPress={() => setOpen(v => !v)} accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`Day ${number}, ${day.name}`}>
                <View style={[styles.number, { backgroundColor: open ? colors.accent.primary : colors.background.elevated }]}>
                    <Text style={[styles.numberText, { color: open ? colors.text.inverse : colors.text.primary }]}>{number}</Text>
                </View>
                <View style={styles.text}>
                    <Text style={[styles.day, { color: colors.text.primary }]}>{day.name}</Text>
                    <Text style={[styles.muted, { color: colors.text.tertiary }]}>{day.focus}</Text>
                </View>
                <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.text.tertiary} />
            </TouchableOpacity>

            <View style={styles.facts}>
                {[['time-outline', `${day.minutes} min`], ['barbell-outline', `${day.items.length} exercises`], ['layers-outline', `${sets} sets`], ...(day.cardio ? [['heart-outline', `${day.cardio.minutes} min cardio`]] : [])].map(([icon, text]) => (
                    <View key={text} style={styles.fact}>
                        <Ionicons name={icon as React.ComponentProps<typeof Ionicons>['name']} size={14} color={colors.text.tertiary} />
                        <Text style={[styles.factText, { color: colors.text.secondary }]}>{text}</Text>
                    </View>
                ))}
            </View>

            {open && (
                <>
                    <Text style={[styles.purpose, { color: colors.text.secondary }]}>{day.purpose}</Text>
                    <View style={[styles.warmup, { backgroundColor: colors.background.elevated }]}>
                        <Ionicons name="body-outline" size={18} color={colors.tint.orangeText} />
                        <Text style={[styles.warmupText, { color: colors.text.secondary }]}>Warm up 3-5 min, then 2 light sets of {day.items[0].exercise.name}</Text>
                    </View>
                    {day.items.map(row)}
                    {day.cardio && (
                        <View style={[styles.item, styles.cardio, { borderTopColor: colors.border.primary }]}>
                            <TouchableOpacity style={styles.main} onPress={() => onDetails(day.cardio!.exercise)} accessibilityRole="button">
                                <ExerciseThumb exercise={day.cardio.exercise} />
                                <View style={styles.text}>
                                    <Text style={[styles.name, { color: colors.text.primary }]} numberOfLines={2}>{day.cardio.exercise.name}</Text>
                                    <Text style={[styles.target, { color: colors.text.secondary }]}>{day.cardio.minutes} min cardio. {day.cardio.how}</Text>
                                    <Text style={[styles.muted, { color: colors.text.tertiary }]}>{day.cardio.why}</Text>
                                </View>
                            </TouchableOpacity>
                            {editButton(day.cardio.exercise.name, 'cardio')}
                        </View>
                    )}
                    <View style={styles.actions}>
                        {([['add', 'Add exercise', onAdd], ['shuffle', 'New exercises', onShuffle]] as const).map(([icon, label, press]) => (
                            <TouchableOpacity key={label} style={[styles.action, { backgroundColor: colors.background.elevated }]} onPress={press} accessibilityRole="button">
                                <Ionicons name={icon} size={18} color={colors.text.primary} />
                                <Text style={[styles.actionText, { color: colors.text.primary }]}>{label}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    card: { borderWidth: 1, borderRadius: 24, padding: 14, gap: 14 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    number: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    numberText: { fontFamily: fonts.heading, fontSize: 20 },
    text: { flex: 1 },
    day: { fontFamily: fonts.heading, fontSize: 18, lineHeight: 24 },
    muted: { fontSize: 13, lineHeight: 18 },
    facts: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 14, rowGap: 6 },
    fact: { flexDirection: 'row', alignItems: 'center', gap: 5 },
    factText: { fontSize: 13 },
    purpose: { fontSize: 14, lineHeight: 20 },
    warmup: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 14 },
    warmupText: { flex: 1, fontSize: 13, lineHeight: 18 },
    item: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    first: { marginBottom: -2 },
    link: { position: 'absolute', left: -8, width: 3, borderRadius: 2 },
    linkDown: { top: 8, bottom: -8 },
    linkUp: { top: -8, bottom: 8 },
    main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12 },
    name: { fontSize: 15, fontWeight: '600', lineHeight: 20 },
    target: { fontSize: 13, lineHeight: 19 },
    round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    cardio: { paddingTop: 14, borderTopWidth: 1 },
    actions: { flexDirection: 'row', gap: 8 },
    action: { flex: 1, height: 46, borderRadius: 23, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
    actionText: { fontSize: 14, fontWeight: '600' },
});
