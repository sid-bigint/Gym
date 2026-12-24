/** What a workout is about, right before it starts: muscles, time, exercises, and other options when something is sore. */
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useCallback, useMemo, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { fonts, modalTopPadding, spacing } from '../../constants/theme';
import { SoreSwap, soreSwaps, workoutNote } from '../../engine/muscleMap';
import { Muscle, MUSCLE_LABEL, profileOf } from '../../engine/profile';
import { SessionItem, sessionMinutes } from '../../engine/session';
import { readTechnique } from '../../engine/technique';
import { useBottomSpace } from '../../hooks/useBottomSpace';
import { useSuggestable } from '../../hooks/useSuggestable';
import { useAlertStore } from '../../store/useAlertStore';
import { useMuscleMap } from '../../store/useMuscleMap';
import { useTheme } from '../../store/useTheme';
import { maxLevelFor, useEquipmentSet, useTrainingPrefs } from '../../store/useTrainingPrefs';
import { planFor, useWorkoutStore } from '../../store/useWorkoutStore';
import type { Exercise, Routine } from '../../types';
import { BodyPair } from '../body/BodyFigure';
import { SORE } from '../body/palette';
import { Card, CardHeader, Swatch } from '../body/parts';
import { RoleKey, useRoleColors } from '../body/roles';
import { ExerciseDetailsModal } from '../ExerciseDetailsModal';
import { ExerciseThumb, targetText, TipBox } from './parts';

type Item = SessionItem & { exercise: Exercise; reps: number; repsMax?: number | null };

export const routineItems = (routine: Pick<Routine, 'exercises'>): Item[] => routine.exercises.filter(e => e.exercise).map(e => ({
    exercise: e.exercise, sets: e.sets || 3, reps: e.reps || 10, repsMax: e.repsMax, restSeconds: e.restSeconds ?? undefined, superset: readTechnique(e.technique).superset,
}));

function PreviewSheet({ routine, onClose }: { routine: Routine; onClose: () => void }) {
    const { colors } = useTheme();
    const bottom = useBottomSpace(16);
    const width = Math.min(useWindowDimensions().width, 560) - spacing.xl * 2 - 34;
    const { map, now } = useMuscleMap();
    const library = useSuggestable();
    const have = useEquipmentSet();
    const level = useTrainingPrefs(s => s.level);
    const { startWorkout, swapActiveExercise } = useWorkoutStore();
    const [swapped, setSwapped] = useState(false);
    const [busy, setBusy] = useState(false);
    const [details, setDetails] = useState<Exercise | null>(null);

    const planned = useMemo(() => routineItems(routine), [routine]);
    const swaps: SoreSwap<Exercise>[] = useMemo(
        () => (map ? soreSwaps(planned, map, library, { have, maxLevel: maxLevelFor(level) }) : []),
        [map, planned, library, have, level]
    );
    const items = useMemo((): Item[] => (swapped ? planned.map(i => {
        const swap = swaps.find(s => s.from.id === i.exercise.id);
        if (!swap) return i;
        const { reps, repsMax } = planFor(swap.to);
        return { ...i, exercise: swap.to, reps, repsMax };
    }) : planned), [planned, swapped, swaps]);
    const body = useRoleColors(items);
    const note = map && swaps.length === 0 ? workoutNote(items, map, now) : null;
    const soreMuscles = [...new Set(swaps.map(s => s.muscle))];
    const soreNames = soreMuscles.map((m: Muscle, i) => (i === 0 ? MUSCLE_LABEL[m] : MUSCLE_LABEL[m].toLowerCase())).join(' and ');

    const begin = async () => {
        if (busy) return;
        setBusy(true);
        try {
            await startWorkout(routine.id);
            if (swapped) for (const s of swaps) await swapActiveExercise(s.from.id, s.to);
            onClose();
            router.push('/workout/active');
        } catch (e) {
            console.warn('Could not start the workout', e);
            setBusy(false);
            useAlertStore.getState().showAlert('Error', 'Failed to start workout');
        }
    };

    return (
        <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
            <View style={{ flex: 1, backgroundColor: colors.background.primary }}>
                <View style={styles.header}>
                    <TouchableOpacity onPress={onClose} style={[styles.close, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]} accessibilityRole="button" accessibilityLabel="Close">
                        <Ionicons name="close" size={22} color={colors.text.primary} />
                    </TouchableOpacity>
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.title, { color: colors.text.primary }]} numberOfLines={2}>{routine.name}</Text>
                        <Text style={[styles.small, { color: colors.text.tertiary }]}>
                            {items.length} {items.length === 1 ? 'exercise' : 'exercises'}, about {sessionMinutes(items)} min
                        </Text>
                    </View>
                </View>
                <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                    {swaps.length > 0 && (
                        <Card style={{ borderColor: colors.tint.redText }}>
                            <View style={styles.soreHead}>
                                <Swatch color={SORE} />
                                <Text style={[styles.soreTitle, { color: colors.text.primary }]}>{soreNames} {soreMuscles.length > 1 || /s$/.test(soreNames) ? 'are' : 'is'} sore</Text>
                            </View>
                            <Text style={[styles.text, { color: colors.text.secondary }]}>You can swap {swaps.length === 1 ? 'one exercise' : `${swaps.length} exercises`} so {soreMuscles.length === 1 && !/s$/.test(soreNames) ? 'it gets' : 'they get'} more rest.</Text>
                            {swaps.map(s => (
                                <View key={s.from.id} style={[styles.swap, { backgroundColor: colors.background.elevated }]}>
                                    <Text style={[styles.small, { color: colors.text.tertiary, textDecorationLine: swapped ? 'line-through' : 'none' }]} numberOfLines={1}>{s.from.name}</Text>
                                    <Text style={[styles.name, { color: colors.text.primary }]} numberOfLines={2}>{s.to.name}</Text>
                                    <Text style={[styles.small, { color: colors.text.tertiary }]}>{s.reason}</Text>
                                </View>
                            ))}
                            <View style={styles.choices}>
                                {[{ on: !swapped, label: swaps.length === 1 ? 'Keep it' : 'Keep them', set: false }, { on: swapped, label: swaps.length === 1 ? 'Swap it' : 'Swap them', set: true }].map(c => (
                                    <TouchableOpacity
                                        key={c.label} onPress={() => setSwapped(c.set)} accessibilityRole="radio" accessibilityState={{ checked: c.on }}
                                        style={[styles.choice, { backgroundColor: c.on ? colors.accent.primary : colors.background.elevated }]}
                                    >
                                        <Text style={[styles.choiceText, { color: c.on ? colors.text.inverse : colors.text.primary }]}>{c.label}</Text>
                                    </TouchableOpacity>
                                ))}
                            </View>
                        </Card>
                    )}
                    <Card>
                        <CardHeader title="What it trains" />
                        <BodyPair width={width * 0.8} colors={body} />
                        <RoleKey />
                    </Card>
                    {note && <TipBox text={note.text} tone={note.kind === 'careful' ? 'warning' : 'idea'} />}
                    <Card gap={2}>
                        <CardHeader title="Exercises" />
                        {items.map(i => (
                            <TouchableOpacity key={i.exercise.id} style={styles.row} onPress={() => setDetails(i.exercise)} accessibilityRole="button" accessibilityLabel={`Details for ${i.exercise.name}`}>
                                <ExerciseThumb exercise={i.exercise} size={46} />
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.name, { color: colors.text.primary }]} numberOfLines={2}>{i.exercise.name}</Text>
                                    <Text style={[styles.small, { color: colors.text.tertiary }]}>{targetText(i.exercise, i.sets, i.reps, profileOf(i.exercise).unit === 'min' ? null : i.repsMax)}</Text>
                                </View>
                            </TouchableOpacity>
                        ))}
                        {items.length === 0 && <Text style={[styles.text, { color: colors.text.tertiary }]}>This workout has no exercises yet. You can add them once it runs.</Text>}
                    </Card>
                </ScrollView>
                <View style={[styles.footer, { paddingBottom: bottom, borderColor: colors.border.primary }]}>
                    <TouchableOpacity style={[styles.start, { backgroundColor: colors.accent.primary, opacity: busy ? 0.6 : 1 }]} onPress={begin} disabled={busy} accessibilityRole="button">
                        <Ionicons name="play" size={18} color={colors.text.inverse} />
                        <Text style={[styles.startText, { color: colors.text.inverse }]}>Start workout</Text>
                    </TouchableOpacity>
                </View>
                <ExerciseDetailsModal visible={!!details} exercise={details} onClose={() => setDetails(null)} />
            </View>
        </Modal>
    );
}

/** Opens the preview for a routine. Put `preview` somewhere in the screen. */
export function useWorkoutStart() {
    const [routine, setRoutine] = useState<Routine | null>(null);
    const start = useCallback((next: Routine) => {
        if (useWorkoutStore.getState().activeWorkout) {
            useAlertStore.getState().showAlert('Workout in progress', 'You already have a workout running.', [
                { text: 'OK', style: 'cancel' },
                { text: 'Go to workout', onPress: () => router.push('/workout/active') },
            ]);
            return;
        }
        setRoutine(next);
    }, []);
    return { start, preview: routine && <PreviewSheet key={routine.id} routine={routine} onClose={() => setRoutine(null)} /> };
}

const styles = StyleSheet.create({
    header: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: spacing.xl, paddingTop: modalTopPadding, paddingBottom: 14 },
    close: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    title: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 28 },
    content: { paddingHorizontal: spacing.xl, paddingBottom: 24, gap: 12, maxWidth: 560, width: '100%', alignSelf: 'center' },
    small: { fontSize: 13, lineHeight: 18 },
    text: { fontSize: 14, lineHeight: 20 },
    name: { fontSize: 15, fontWeight: '600', lineHeight: 20 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 60, paddingVertical: 6 },
    soreHead: { flexDirection: 'row', alignItems: 'center', gap: 9 },
    soreTitle: { fontFamily: fonts.heading, fontSize: 18, lineHeight: 24 },
    swap: { borderRadius: 16, paddingHorizontal: 14, paddingVertical: 11 },
    choices: { flexDirection: 'row', gap: 10 },
    choice: { flex: 1, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
    choiceText: { fontSize: 14, fontWeight: '700' },
    footer: { paddingHorizontal: spacing.xl, paddingTop: 12, borderTopWidth: 1 },
    start: { height: 54, borderRadius: 27, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
    startText: { fontSize: 16, fontWeight: '700' },
});
