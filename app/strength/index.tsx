import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';
import { router } from 'expo-router';
import React, { useEffect, useMemo } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ExerciseThumb } from '../../src/components/workout/parts';
import { Sparkline } from '../../src/components/workout/StrengthChart';
import { fonts, spacing } from '../../src/constants/theme';
import { direction, Direction, MEASURE_TEXT } from '../../src/engine/trend';
import { TrainedExercise, useTrainedExercises } from '../../src/services/strengthData';
import { useTheme } from '../../src/store/useTheme';
import { useWorkoutStore } from '../../src/store/useWorkoutStore';

const ICON: Record<Direction, React.ComponentProps<typeof Ionicons>['name']> = { up: 'trending-up', steady: 'remove', down: 'trending-down' };

export default function StrengthListScreen() {
    const { colors } = useTheme();
    const insets = useSafeAreaInsets();
    const library = useWorkoutStore(s => s.exercises);
    const loadExercises = useWorkoutStore(s => s.loadExercises);
    const trained = useTrainedExercises(library);

    useEffect(() => { if (library.length === 0) loadExercises(); }, [library.length, loadExercises]);

    const counts = useMemo(() => {
        const known = (trained ?? []).map(t => direction(t.trend.points)).filter(Boolean);
        return { up: known.filter(d => d === 'up').length, known: known.length };
    }, [trained]);

    const row = ({ item: { exercise, trend } }: { item: TrainedExercise }) => {
        const last = trend.points[trend.points.length - 1];
        const way = direction(trend.points);
        return (
            <TouchableOpacity
                style={[styles.row, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}
                onPress={() => router.push({ pathname: '/strength/[id]', params: { id: String(exercise.id) } })}
                accessibilityRole="button"
                accessibilityLabel={`${exercise.name}, ${last.value} ${MEASURE_TEXT[trend.measure].unit}`}
            >
                <ExerciseThumb exercise={exercise} />
                <View style={{ flex: 1 }}>
                    <Text style={[styles.name, { color: colors.text.primary }]} numberOfLines={2}>{exercise.name}</Text>
                    <Text style={[styles.muted, { color: colors.text.tertiary }]} numberOfLines={1}>
                        {trend.points.length} {trend.points.length === 1 ? 'workout' : 'workouts'} · {format(new Date(last.date), 'd MMM')}
                    </Text>
                </View>
                <Sparkline values={trend.points.slice(-12).map(p => p.value)} />
                <View style={styles.value}>
                    <Text style={[styles.number, { color: colors.text.primary }]}>{last.value}</Text>
                    <View style={styles.unit}>
                        {way && <Ionicons name={ICON[way]} size={14} color={way === 'up' ? colors.accent.success : colors.text.tertiary} />}
                        <Text style={[styles.muted, { color: colors.text.tertiary }]}>{MEASURE_TEXT[trend.measure].unit}</Text>
                    </View>
                </View>
            </TouchableOpacity>
        );
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background.primary, paddingTop: insets.top }]}>
            <View style={styles.header}>
                <TouchableOpacity style={[styles.back, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]} onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back">
                    <Ionicons name="arrow-back" size={20} color={colors.text.primary} />
                </TouchableOpacity>
                <Text style={[styles.title, { color: colors.text.primary }]}>Strength</Text>
                <View style={{ width: 44 }} />
            </View>
            {trained === null ? <ActivityIndicator style={{ marginTop: 60 }} color={colors.text.tertiary} /> : (
                <FlatList
                    data={trained}
                    keyExtractor={t => String(t.exercise.id)}
                    renderItem={row}
                    contentContainerStyle={[styles.list, { paddingBottom: insets.bottom + 24 }]}
                    initialNumToRender={10}
                    ListHeaderComponent={trained.length > 0 ? (
                        <Text style={[styles.intro, { color: colors.text.secondary }]}>
                            {counts.known > 0 ? `${counts.up} of ${counts.known} exercises going up. ` : 'After 3 workouts you see if an exercise is going up. '}Weights show what you could probably lift once.
                        </Text>
                    ) : null}
                    ListEmptyComponent={(
                        <View style={styles.empty}>
                            <Ionicons name="trending-up" size={40} color={colors.text.tertiary} />
                            <Text style={[styles.name, { color: colors.text.primary }]}>No lifts yet</Text>
                            <Text style={[styles.muted, { color: colors.text.tertiary, textAlign: 'center' }]}>Finish a workout and every exercise gets its own chart here.</Text>
                        </View>
                    )}
                />
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.xl, paddingVertical: 10 },
    back: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    title: { fontFamily: fonts.heading, fontSize: 20, lineHeight: 26 },
    list: { paddingHorizontal: spacing.xl, paddingTop: 6, gap: 10 },
    intro: { fontSize: 14, lineHeight: 20, marginBottom: 6 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 22, borderWidth: 1 },
    name: { fontSize: 15, fontWeight: '600', lineHeight: 20 },
    muted: { fontSize: 13, lineHeight: 18 },
    value: { alignItems: 'flex-end', minWidth: 46 },
    number: { fontFamily: fonts.heading, fontSize: 18, lineHeight: 23 },
    unit: { flexDirection: 'row', alignItems: 'center', gap: 3 },
    empty: { alignItems: 'center', gap: 8, paddingVertical: 60, paddingHorizontal: 30 },
});
