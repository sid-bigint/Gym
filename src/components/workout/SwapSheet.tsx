import { Ionicons } from '@expo/vector-icons';
import React, { useMemo, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { fonts, modalTopPadding, spacing } from '../../constants/theme';
import { isCardioBlock } from '../../engine/cardio';
import { findSwaps, Swap, SwapKind } from '../../engine/similar';
import { useTheme } from '../../store/useTheme';
import { maxLevelFor, useEquipmentSet, useTrainingPrefs } from '../../store/useTrainingPrefs';
import type { Exercise } from '../../types';
import { ExerciseDetailsModal } from '../ExerciseDetailsModal';
import { useSuggestable } from '../../hooks/useSuggestable';
import { profileOf } from '../../engine/profile';
import { ExerciseThumb, restText, Stepper, TipBox } from './parts';

export interface EditableDose { sets: number; repsMin: number; repsMax: number; restSeconds: number }

interface SwapSheetProps {
    /** The exercise to replace; null keeps the sheet closed. */
    exercise: Exercise | null;
    /** Already in this workout, so not offered again. */
    excludeIds: number[];
    onSwap: (exercise: Exercise, reason: string) => void;
    onRemove?: () => void;
    onClose: () => void;
    /** Shown on top, for example "no progress in 4 workouts". */
    hint?: string;
    /** With these, sets, reps and rest can be changed here too. */
    dose?: EditableDose;
    onDose?: (dose: EditableDose) => void;
}

const GROUPS: { kind: SwapKind; title: string; hint: string }[] = [
    { kind: 'variation', title: 'Another version', hint: 'Same movement and equipment, different grip or side' },
    { kind: 'equipment', title: 'Other equipment', hint: 'Same movement, handy when the machine is taken' },
    { kind: 'similar', title: 'Same muscles', hint: 'A different movement for the same area' },
];

export function SwapSheet({ exercise, excludeIds, onSwap, onRemove, onClose, hint, dose, onDose }: SwapSheetProps) {
    const { colors } = useTheme();
    const library = useSuggestable();
    const level = useTrainingPrefs(s => s.level);
    const have = useEquipmentSet();
    const [details, setDetails] = useState<Exercise | null>(null);
    const excludeKey = excludeIds.join(',');

    const swaps = useMemo(
        () => (exercise ? findSwaps(exercise, library, { have, excludeIds, limit: 10, maxLevel: maxLevelFor(level) }) : []),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [exercise, library, have, excludeKey, level]
    );

    const cardio = !!exercise && isCardioBlock(exercise);
    const row = (swap: Swap<Exercise>) => (
        <TouchableOpacity
            key={swap.exercise.id}
            style={[styles.row, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}
            onPress={() => onSwap(swap.exercise, swap.reason)}
            accessibilityRole="button"
            accessibilityLabel={`Swap to ${swap.exercise.name}. ${swap.reason}`}
        >
            <TouchableOpacity onPress={() => setDetails(swap.exercise)} accessibilityRole="button" accessibilityLabel={`Details for ${swap.exercise.name}`}>
                <ExerciseThumb exercise={swap.exercise} size={58} />
            </TouchableOpacity>
            <View style={{ flex: 1 }}>
                <Text style={[styles.name, { color: colors.text.primary }]} numberOfLines={2}>{swap.exercise.name}</Text>
                <Text style={[styles.reason, { color: colors.text.tertiary }]}>{swap.reason}</Text>
            </View>
            {!cardio && (
                <View style={[styles.match, { backgroundColor: colors.background.elevated }]}>
                    <Text style={[styles.matchText, { color: colors.text.secondary }]}>{swap.match}%</Text>
                </View>
            )}
        </TouchableOpacity>
    );

    return (
        <Modal visible={!!exercise} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
            <View style={{ flex: 1, backgroundColor: colors.background.primary }}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={onClose} style={[styles.close, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]} accessibilityRole="button" accessibilityLabel="Close">
                        <Ionicons name="close" size={22} color={colors.text.primary} />
                    </TouchableOpacity>
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.title, { color: colors.text.primary }]}>{dose ? 'Change exercise' : 'Swap exercise'}</Text>
                        <Text style={[styles.reason, { color: colors.text.tertiary }]} numberOfLines={2}>{exercise?.name}</Text>
                    </View>
                </View>
                <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                    {!!hint && <TipBox text={hint} />}
                    {exercise && dose && onDose && (
                        <View style={[styles.dose, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                            {!cardio && <Stepper label="Sets" value={dose.sets} min={1} max={10} onChange={sets => onDose({ ...dose, sets })} />}
                            {cardio ? (
                                <Stepper label="Minutes" value={dose.repsMin} step={5} min={5} max={90} onChange={v => onDose({ ...dose, repsMin: v, repsMax: v })} />
                            ) : (
                                <>
                                    <Stepper
                                        label={profileOf(exercise).timed ? 'Seconds, from' : 'Reps, from'} value={dose.repsMin} step={profileOf(exercise).timed ? 5 : 1} max={120}
                                        onChange={v => onDose({ ...dose, repsMin: v, repsMax: Math.max(v, dose.repsMax) })}
                                    />
                                    <Stepper
                                        label="Up to" value={dose.repsMax} step={profileOf(exercise).timed ? 5 : 1} max={180}
                                        onChange={v => onDose({ ...dose, repsMax: v, repsMin: Math.min(v, dose.repsMin) })}
                                    />
                                    <Stepper label="Rest" value={dose.restSeconds} step={15} min={15} max={300} format={restText} onChange={restSeconds => onDose({ ...dose, restSeconds })} />
                                </>
                            )}
                        </View>
                    )}
                    {GROUPS.map(group => {
                        const list = swaps.filter(s => s.kind === group.kind);
                        if (list.length === 0) return null;
                        return (
                            <View key={group.kind} style={styles.group}>
                                <View>
                                    <Text style={[styles.groupTitle, { color: colors.text.primary }]}>{cardio ? 'Other cardio' : group.title}</Text>
                                    <Text style={[styles.reason, { color: colors.text.tertiary }]}>{cardio ? 'Same time, different feel' : group.hint}</Text>
                                </View>
                                {list.map(row)}
                            </View>
                        );
                    })}
                    {swaps.length === 0 && (
                        <TipBox text="Nothing similar with your equipment. You can change your equipment in the plan builder, or pick any exercise yourself." />
                    )}
                    {onRemove && (
                        <TouchableOpacity style={[styles.remove, { backgroundColor: colors.tint.redBg }]} onPress={onRemove} accessibilityRole="button">
                            <Ionicons name="trash-outline" size={18} color={colors.tint.redText} />
                            <Text style={[styles.removeText, { color: colors.tint.redText }]}>Remove from workout</Text>
                        </TouchableOpacity>
                    )}
                </ScrollView>
                <ExerciseDetailsModal visible={!!details} exercise={details} onClose={() => setDetails(null)} />
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    header: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: spacing.xl, paddingTop: modalTopPadding, paddingBottom: 14 },
    close: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    title: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 28 },
    content: { paddingHorizontal: spacing.xl, paddingBottom: 48, gap: 22 },
    group: { gap: 10 },
    dose: { borderWidth: 1, borderRadius: 22, paddingHorizontal: 16, paddingVertical: 10, gap: 6 },
    groupTitle: { fontFamily: fonts.heading, fontSize: 17, lineHeight: 23 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 22, borderWidth: 1 },
    name: { fontSize: 15, fontWeight: '600', lineHeight: 20 },
    reason: { fontSize: 13, lineHeight: 18 },
    match: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 14 },
    matchText: { fontSize: 13, fontFamily: fonts.heading },
    remove: { height: 50, borderRadius: 25, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
    removeText: { fontSize: 15, fontWeight: '600' },
});
