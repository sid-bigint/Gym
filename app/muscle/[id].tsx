import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MuscleCloseUp } from '../../src/components/body/BodyFigure';
import { heatColor, SORE, usePalette } from '../../src/components/body/palette';
import { Card, CardHeader, Swatch } from '../../src/components/body/parts';
import { ExerciseDetailsModal } from '../../src/components/ExerciseDetailsModal';
import { ExerciseThumb } from '../../src/components/workout/parts';
import { fonts, spacing } from '../../src/constants/theme';
import { AMOUNT_LABEL, lastText, MAP_ORDER, nextExercise, readyText, shown } from '../../src/engine/muscleMap';
import { Muscle, MUSCLE_LABEL } from '../../src/engine/profile';
import { useBottomSpace } from '../../src/hooks/useBottomSpace';
import { useSuggestable } from '../../src/hooks/useSuggestable';
import { useAlertStore } from '../../src/store/useAlertStore';
import { setSore, useMuscleMap } from '../../src/store/useMuscleMap';
import { useTheme } from '../../src/store/useTheme';
import { maxLevelFor, useEquipmentSet, useTrainingPrefs } from '../../src/store/useTrainingPrefs';
import { useWorkoutStore } from '../../src/store/useWorkoutStore';
import type { Exercise } from '../../src/types';

export default function MuscleScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const muscle: Muscle = MAP_ORDER.includes(id as Muscle) ? (id as Muscle) : 'chest';
    const { colors } = useTheme();
    const palette = usePalette();
    const insets = useSafeAreaInsets();
    const bottom = useBottomSpace(16);
    const width = Math.min(useWindowDimensions().width, 560) - spacing.xl * 2 - 2;
    const { map, now } = useMuscleMap();
    const library = useSuggestable();
    const have = useEquipmentSet();
    const level = useTrainingPrefs(s => s.level);
    const { activeWorkout, startWorkout, addActiveExercise } = useWorkoutStore();
    const [details, setDetails] = useState<Exercise | null>(null);
    const [busy, setBusy] = useState(false);

    const state = map?.[muscle];
    const sore = state?.rest === 'sore';
    const next = useMemo(() => (state ? nextExercise(state, library, { have, maxLevel: maxLevelFor(level) }) : null), [state, library, have, level]);
    const body = useMemo(
        () => (map ? Object.fromEntries(MAP_ORDER.map(m => [m, m === muscle && sore ? SORE : heatColor(palette, map[m].amount)])) : {}),
        [map, muscle, sore, palette]
    );

    const add = async () => {
        if (!next || busy) return;
        setBusy(true);
        try {
            if (!activeWorkout) await startWorkout(null);
            await addActiveExercise(next.exercise);
            router.push('/workout/active');
        } catch (e) {
            console.warn('Could not add the exercise', e);
            useAlertStore.getState().showAlert('Error', 'Could not add this exercise. Please try again.');
        } finally {
            setBusy(false);
        }
    };
    const toggleSore = () => setSore(muscle, !sore).catch(e => {
        console.warn('Could not save', e);
        useAlertStore.getState().showAlert('Error', 'Could not save this. Please try again.');
    });

    const scale = state ? Math.max(state.sets, state.target) * 1.15 : 1;
    return (
        <View style={[styles.container, { backgroundColor: colors.background.primary, paddingTop: insets.top }]}>
            <View style={styles.header}>
                <TouchableOpacity style={[styles.back, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]} onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back">
                    <Ionicons name="arrow-back" size={20} color={colors.text.primary} />
                </TouchableOpacity>
                <Text style={[styles.title, { color: colors.text.primary }]}>{MUSCLE_LABEL[muscle]}</Text>
                <View style={{ width: 44 }} />
            </View>
            {!state ? <ActivityIndicator style={{ marginTop: 80 }} color={colors.text.tertiary} /> : (
                <>
                    <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
                        <Card style={styles.picture}>
                            <MuscleCloseUp muscle={muscle} width={width} height={Math.round(width * 0.62)} colors={body} />
                        </Card>
                        <Card gap={14}>
                            <View style={styles.amount}>
                                <Text style={[styles.number, { color: colors.text.primary }]}>{shown(state.sets)}</Text>
                                <Text style={[styles.of, { color: colors.text.tertiary }]}>of {state.target} sets in 7 days</Text>
                                <View style={[styles.badge, { backgroundColor: colors.background.elevated }]}>
                                    <Swatch color={heatColor(palette, state.amount)} width={11} height={11} radius={3} />
                                    <Text style={[styles.badgeText, { color: colors.text.primary }]}>{AMOUNT_LABEL[state.amount]}</Text>
                                </View>
                            </View>
                            <View style={[styles.meter, { backgroundColor: colors.background.elevated }]}>
                                <View style={[styles.meterFill, { width: `${(state.sets / scale) * 100}%`, backgroundColor: heatColor(palette, state.amount) }]} />
                                <View style={[styles.goal, { left: `${(state.target / scale) * 100}%`, backgroundColor: colors.text.primary }]} />
                            </View>
                        </Card>
                        <View style={styles.facts}>
                            <Card gap={2} style={styles.fact}>
                                <Text style={[styles.small, { color: colors.text.tertiary }]}>Last trained</Text>
                                <Text style={[styles.factText, { color: colors.text.primary }]}>{lastText(state.daysAgo, now)}</Text>
                            </Card>
                            <Card gap={2} style={styles.fact}>
                                <Text style={[styles.small, { color: colors.text.tertiary }]}>{sore ? 'Sore, ready' : 'Ready'}</Text>
                                <Text style={[styles.factText, { color: colors.text.primary }]}>{readyText(state.readyAt, now)}</Text>
                            </Card>
                        </View>
                        <Card gap={4}>
                            <CardHeader title="What trained it" />
                            {state.from.length === 0 && <Text style={[styles.text, { color: colors.text.tertiary }]}>Nothing in the last 7 days.</Text>}
                            {state.from.map(({ exercise, sets, share }) => (
                                <TouchableOpacity key={exercise.id} style={styles.line} onPress={() => setDetails(exercise)} accessibilityRole="button">
                                    <Text style={[styles.lineName, { color: colors.text.primary }]} numberOfLines={2}>{exercise.name}</Text>
                                    <Text style={[styles.small, { color: colors.text.tertiary }]}>{sets} {sets === 1 ? 'set' : 'sets'}{share < 0.8 ? ', helped' : ''}</Text>
                                </TouchableOpacity>
                            ))}
                        </Card>
                        {next && (
                            <Card>
                                <CardHeader title={sore ? 'When it feels better' : 'Do this next'} />
                                <TouchableOpacity style={styles.next} onPress={() => setDetails(next.exercise)} accessibilityRole="button" accessibilityLabel={`Details for ${next.exercise.name}`}>
                                    <ExerciseThumb exercise={next.exercise} size={56} />
                                    <View style={{ flex: 1 }}>
                                        <Text style={[styles.nextName, { color: colors.text.primary }]} numberOfLines={2}>{next.exercise.name}</Text>
                                        <Text style={[styles.small, { color: colors.text.tertiary }]}>{next.reason}</Text>
                                    </View>
                                </TouchableOpacity>
                            </Card>
                        )}
                    </ScrollView>
                    <View style={[styles.footer, { paddingBottom: bottom, borderColor: colors.border.primary, backgroundColor: colors.background.primary }]}>
                        <TouchableOpacity
                            style={[styles.button, { backgroundColor: sore ? colors.tint.redBg : colors.background.elevated }]} onPress={toggleSore}
                            accessibilityRole="switch" accessibilityState={{ checked: sore }} accessibilityLabel="Sore"
                        >
                            <Text style={[styles.buttonText, { color: sore ? colors.tint.redText : colors.text.primary }]}>{sore ? 'Marked sore' : 'It’s sore'}</Text>
                        </TouchableOpacity>
                        {next && !sore && (
                            <TouchableOpacity style={[styles.button, { backgroundColor: colors.accent.primary, opacity: busy ? 0.6 : 1 }]} onPress={add} disabled={busy} accessibilityRole="button">
                                <Text style={[styles.buttonText, { color: colors.text.inverse }]}>{activeWorkout ? 'Add to workout' : 'Start with this'}</Text>
                            </TouchableOpacity>
                        )}
                    </View>
                </>
            )}
            <ExerciseDetailsModal visible={!!details} exercise={details} onClose={() => setDetails(null)} />
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.xl, paddingVertical: 10 },
    back: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    title: { fontFamily: fonts.heading, fontSize: 24, lineHeight: 30 },
    content: { paddingHorizontal: spacing.xl, paddingTop: 6, paddingBottom: 24, gap: 12, maxWidth: 560, width: '100%', alignSelf: 'center' },
    picture: { padding: 0, overflow: 'hidden' },
    amount: { flexDirection: 'row', alignItems: 'baseline', gap: 7 },
    number: { fontFamily: fonts.heading, fontSize: 32, lineHeight: 38 },
    of: { flex: 1, fontSize: 14 },
    badge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 14 },
    badgeText: { fontSize: 13, fontWeight: '600' },
    meter: { height: 10, borderRadius: 5 },
    meterFill: { height: '100%', borderRadius: 5 },
    goal: { position: 'absolute', top: -4, bottom: -4, width: 2, borderRadius: 1 },
    facts: { flexDirection: 'row', gap: 12 },
    fact: { flex: 1, borderRadius: 20, paddingVertical: 12 },
    factText: { fontSize: 16, fontWeight: '600' },
    small: { fontSize: 13, lineHeight: 18 },
    text: { fontSize: 14, lineHeight: 20 },
    line: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, minHeight: 44 },
    lineName: { flex: 1, fontSize: 14, lineHeight: 19 },
    next: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    nextName: { fontSize: 15, fontWeight: '600', lineHeight: 20 },
    footer: { flexDirection: 'row', gap: 10, paddingHorizontal: spacing.xl, paddingTop: 12, borderTopWidth: 1 },
    button: { flex: 1, height: 50, borderRadius: 25, alignItems: 'center', justifyContent: 'center' },
    buttonText: { fontSize: 15, fontWeight: '700' },
});
