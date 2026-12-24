import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';
import { router, useLocalSearchParams } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ExerciseDetailsModal } from '../../src/components/ExerciseDetailsModal';
import { Chip, ExerciseThumb, TipBox } from '../../src/components/workout/parts';
import { setText, StrengthChart } from '../../src/components/workout/StrengthChart';
import { fonts, spacing } from '../../src/constants/theme';
import { doseFor } from '../../src/engine/planner';
import { profileOf } from '../../src/engine/profile';
import { adviseLoad, LoadAdvice } from '../../src/engine/progression';
import { direction, MEASURE_TEXT, within } from '../../src/engine/trend';
import { useStrengthTrend } from '../../src/services/strengthData';
import { loadPastSessions } from '../../src/services/trainingHistory';
import { useTheme } from '../../src/store/useTheme';
import { useTrainingPrefs } from '../../src/store/useTrainingPrefs';
import { useWorkoutStore } from '../../src/store/useWorkoutStore';

const RANGES = [{ label: '6 weeks', days: 42 }, { label: '6 months', days: 183 }, { label: 'All', days: null }];
const WAY = { up: { text: 'Going up', icon: 'trending-up' }, steady: { text: 'Holding steady', icon: 'remove' }, down: { text: 'Down lately', icon: 'trending-down' } } as const;

export default function StrengthScreen() {
    const { id } = useLocalSearchParams<{ id: string }>();
    const { colors } = useTheme();
    const insets = useSafeAreaInsets();
    const library = useWorkoutStore(s => s.exercises);
    const routines = useWorkoutStore(s => s.routines);
    const loadExercises = useWorkoutStore(s => s.loadExercises);
    const { goal, level } = useTrainingPrefs();
    const exercise = library.find(e => e.id === Number(id));
    const trend = useStrengthTrend(exercise);
    const [range, setRange] = useState(2);
    const [showAll, setShowAll] = useState(false);
    const [details, setDetails] = useState(false);
    const [next, setNext] = useState<LoadAdvice | null>(null);

    useEffect(() => { if (library.length === 0) loadExercises(); }, [library.length, loadExercises]);

    useEffect(() => {
        if (!exercise || profileOf(exercise).unit === 'min') return;
        let current = true;
        // The same goal as in the user's own routine, when there is one.
        const own = routines.flatMap(r => r.exercises).find(e => e.exerciseId === exercise.id);
        const dose = doseFor(exercise, profileOf(exercise).compound ? 'second' : 'small', goal, level);
        const target = own ? { sets: own.sets, min: own.reps, max: own.repsMax || own.reps } : { sets: 3, min: dose.repsMin, max: dose.repsMax };
        loadPastSessions([exercise.id])
            .then(past => { if (current) setNext(adviseLoad(exercise, past.get(exercise.id) ?? [], target)); })
            .catch(e => console.warn('Could not work out the next weight', e));
        return () => { current = false; };
    }, [exercise, routines, goal, level]);

    const points = useMemo(() => (trend ? within(trend.points, RANGES[range].days) : []), [trend, range]);
    const text = MEASURE_TEXT[trend?.measure ?? 'max'];
    const last = points[points.length - 1];
    const change = points.length > 1 ? Math.round((last.value - points[0].value) * 10) / 10 : null;
    const way = trend ? direction(trend.points) : null;
    const log = trend ? [...trend.points].reverse() : [];
    const card = { backgroundColor: colors.background.card, borderColor: colors.border.primary };

    return (
        <View style={[styles.container, { backgroundColor: colors.background.primary, paddingTop: insets.top }]}>
            <View style={styles.header}>
                <TouchableOpacity style={[styles.back, card]} onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back">
                    <Ionicons name="arrow-back" size={20} color={colors.text.primary} />
                </TouchableOpacity>
                <Text style={[styles.title, { color: colors.text.primary }]}>Strength</Text>
                <View style={{ width: 44 }} />
            </View>
            {!exercise || !trend ? <ActivityIndicator style={{ marginTop: 60 }} color={colors.text.tertiary} /> : (
                <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 28 }]} showsVerticalScrollIndicator={false}>
                    <TouchableOpacity style={styles.exercise} onPress={() => setDetails(true)} accessibilityRole="button" accessibilityLabel={`${exercise.name}, tap for how to do it`}>
                        <ExerciseThumb exercise={exercise} size={56} />
                        <View style={{ flex: 1 }}>
                            <Text style={[styles.name, { color: colors.text.primary }]}>{exercise.name}</Text>
                            <Text style={[styles.muted, { color: colors.text.tertiary }]}>{trend.points.length} {trend.points.length === 1 ? 'workout' : 'workouts'}</Text>
                        </View>
                        <Ionicons name="information-circle-outline" size={22} color={colors.text.tertiary} />
                    </TouchableOpacity>

                    <View style={[styles.card, card]}>
                        {last ? (
                            <>
                                <View style={styles.top}>
                                    <View style={{ flex: 1 }}>
                                        <Text style={[styles.big, { color: colors.text.primary }]}>{last.value} {text.unit}</Text>
                                        <Text style={[styles.muted, { color: colors.text.tertiary }]}>{text.caption}</Text>
                                    </View>
                                    {change !== null && (
                                        <View style={[styles.change, { backgroundColor: colors.background.elevated }]}>
                                            <Ionicons name={change > 0 ? 'arrow-up' : change < 0 ? 'arrow-down' : 'remove'} size={15} color={change > 0 ? colors.accent.success : colors.text.tertiary} />
                                            <Text style={[styles.changeText, { color: colors.text.primary }]}>{Math.abs(change)} {text.unit}</Text>
                                        </View>
                                    )}
                                </View>
                                <StrengthChart points={points} measure={trend.measure} />
                                {points.length === 1 && <Text style={[styles.muted, { color: colors.text.tertiary, textAlign: 'center' }]}>One more workout and this becomes a line.</Text>}
                            </>
                        ) : (
                            <Text style={[styles.muted, { color: colors.text.tertiary, textAlign: 'center', paddingVertical: 50 }]}>
                                {trend.points.length > 0 ? 'Not trained in this period. Pick a longer one.' : 'Not trained yet.'}
                            </Text>
                        )}
                        <View style={styles.ranges}>
                            {RANGES.map((r, i) => <Chip key={r.label} grow label={r.label} selected={range === i} onPress={() => setRange(i)} />)}
                        </View>
                    </View>

                    <View style={styles.tiles}>
                        {trend.best && (
                            <View style={[styles.tile, card]}>
                                <Text style={[styles.muted, { color: colors.text.tertiary }]}>Best set</Text>
                                <Text style={[styles.tileValue, { color: colors.text.primary }]}>{setText(trend.best.best, trend.measure)}</Text>
                                <Text style={[styles.muted, { color: colors.text.tertiary }]}>{format(new Date(trend.best.date), 'd MMM yyyy')}</Text>
                            </View>
                        )}
                        {next && next.weight !== null && (
                            <View style={[styles.tile, card]}>
                                <Text style={[styles.muted, { color: colors.text.tertiary }]}>Next time</Text>
                                <Text style={[styles.tileValue, { color: colors.text.primary }]}>{setText({ weight: next.weight, reps: next.reps }, trend.measure)}</Text>
                                {way && (
                                    <View style={styles.way}>
                                        <Ionicons name={WAY[way].icon} size={15} color={way === 'up' ? colors.accent.success : colors.text.tertiary} />
                                        <Text style={[styles.muted, { color: colors.text.tertiary }]}>{WAY[way].text}</Text>
                                    </View>
                                )}
                            </View>
                        )}
                    </View>
                    {next && next.weight !== null && <TipBox text={`${next.note}.`} />}
                    {next?.stuck && (
                        <TouchableOpacity style={[styles.button, { backgroundColor: colors.background.elevated }]} onPress={() => setDetails(true)} accessibilityRole="button">
                            <Ionicons name="git-compare-outline" size={18} color={colors.text.primary} />
                            <Text style={[styles.buttonText, { color: colors.text.primary }]}>No progress lately. See other versions</Text>
                        </TouchableOpacity>
                    )}

                    {log.length > 0 && (
                        <View style={[styles.card, card, { gap: 0 }]}>
                            <Text style={[styles.section, { color: colors.text.primary }]}>Every workout</Text>
                            {(showAll ? log : log.slice(0, 5)).map((p, i) => (
                                <View key={p.sessionId} style={[styles.log, i > 0 && { borderTopWidth: 1, borderTopColor: colors.border.primary }]}>
                                    <View style={{ flex: 1 }}>
                                        <Text style={[styles.logDate, { color: colors.text.primary }]}>{format(new Date(p.date), 'd MMM yyyy')}</Text>
                                        <Text style={[styles.muted, { color: colors.text.tertiary }]}>{p.sets.map(s => setText(s, trend.measure)).join(', ')}</Text>
                                    </View>
                                    {p.record && <Ionicons name="trophy" size={15} color={colors.tint.orangeText} accessibilityLabel="Record" />}
                                    <Text style={[styles.logValue, { color: colors.text.primary }]}>{p.value}</Text>
                                </View>
                            ))}
                            {log.length > 5 && (
                                <TouchableOpacity style={styles.more} onPress={() => setShowAll(v => !v)} accessibilityRole="button">
                                    <Text style={[styles.buttonText, { color: colors.tint.accentText }]}>{showAll ? 'Show less' : `Show all ${log.length}`}</Text>
                                </TouchableOpacity>
                            )}
                        </View>
                    )}
                </ScrollView>
            )}
            <ExerciseDetailsModal visible={details} exercise={exercise} onClose={() => setDetails(false)} />
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.xl, paddingVertical: 10 },
    back: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    title: { fontFamily: fonts.heading, fontSize: 20, lineHeight: 26 },
    content: { paddingHorizontal: spacing.xl, paddingTop: 8, gap: 14 },
    exercise: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    name: { fontFamily: fonts.heading, fontSize: 19, lineHeight: 25 },
    muted: { fontSize: 13, lineHeight: 18 },
    card: { borderWidth: 1, borderRadius: 24, padding: 16, gap: 14 },
    top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    big: { fontFamily: fonts.heading, fontSize: 32, lineHeight: 38 },
    change: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 11, paddingVertical: 7, borderRadius: 14 },
    changeText: { fontSize: 14, fontWeight: '600' },
    ranges: { flexDirection: 'row', gap: 8 },
    tiles: { flexDirection: 'row', gap: 10 },
    tile: { flex: 1, borderWidth: 1, borderRadius: 22, padding: 14, gap: 3 },
    tileValue: { fontFamily: fonts.heading, fontSize: 18, lineHeight: 24 },
    way: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    button: { minHeight: 48, borderRadius: 24, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14 },
    buttonText: { fontSize: 14, fontWeight: '600' },
    section: { fontFamily: fonts.heading, fontSize: 17, lineHeight: 23, marginBottom: 4 },
    log: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 11 },
    logDate: { fontSize: 14, fontWeight: '600', lineHeight: 19 },
    logValue: { fontFamily: fonts.heading, fontSize: 16, minWidth: 42, textAlign: 'right' },
    more: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
