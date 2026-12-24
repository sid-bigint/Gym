import React, { useEffect, useState, useMemo } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, router, Stack } from 'expo-router';
import { useWorkoutStore } from '../../src/store/useWorkoutStore';
import { useTheme } from '../../src/store/useTheme';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useScreenPadding } from '../../src/store/useScreenPadding';
import { spacing, borderRadius, fonts } from '../../src/constants/theme';
import { WorkedCard } from '../../src/components/body/cards';
import { format } from 'date-fns';

export default function WorkoutSummaryScreen() {
    const { id } = useLocalSearchParams();
    const { getWorkoutHistory, getExerciseHistory, streak } = useWorkoutStore();
    const { colors } = useTheme();
    const { safeTop } = useScreenPadding();
    const insets = useSafeAreaInsets();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const [workout, setWorkout] = useState<any>(null);
    const [isLoading, setIsLoading] = useState(true);
    const [stats, setStats] = useState({
        duration: 0,
        volume: 0,
        sets: 0,
        records: 0
    });
    const [exerciseStats, setExerciseStats] = useState<any[]>([]);

    useEffect(() => {
        loadData();
    }, [id]);

    const loadData = async () => {
        setIsLoading(true);
        if (!id) return;

        // 1. Get This Workout
        const history = await getWorkoutHistory(10); // Get recent history
        const currentWorkout = history.find((w: any) => w.id === Number(id));

        if (currentWorkout) {
            setWorkout(currentWorkout);

            // 2. Fetch full details to get individual sets
            // (We might need a specific getWorkoutDetails if summary isn't enough, 
            // but for now let's assume getWorkoutHistory returns enriched summaries, wait, 
            // getWorkoutHistory returns summary, but we need details for comparison)
            // Let's rely on calculating "improvements" by checking full history for each exercise.

            const db_sets = currentWorkout.sets || [];
            const volume = db_sets.reduce((acc: number, s: any) => acc + (Number(s.weight || 0) * Number(s.reps || 0)), 0);

            // 3. Comparisons
            const exStatsPromises = currentWorkout.exercises.map(async (exName: string) => {
                const exerciseSets = db_sets.filter((s: any) => s.exerciseName === exName);
                if (exerciseSets.length === 0) return null;

                const exId = exerciseSets[0].exerciseId;
                const fullHistory = await getExerciseHistory(exId);

                // Compare with previous session (not just any set, but the last SESSION's sets)
                // Filter out CURRENT workout sets
                const prevHistory = fullHistory.filter((h: any) => h.session_id !== currentWorkout.id);

                let improvement = null; // 'weight', 'reps', 'volume', or null
                let isPR = false;

                if (prevHistory.length > 0) {
                    const currentMax = Math.max(...exerciseSets.map((s: any) => Number(s.weight || 0)));
                    const prevMax = Math.max(...prevHistory.map((s: any) => Number(s.weight || 0)));

                    if (currentMax > prevMax && prevMax > 0) isPR = true;

                    const lastSessionId = prevHistory[prevHistory.length - 1].session_id;
                    const lastSessionSets = prevHistory.filter((h: any) => h.session_id === lastSessionId);
                    const lastMax = Math.max(...lastSessionSets.map((s: any) => Number(s.weight || 0)));

                    if (currentMax > lastMax) improvement = 'Heavier';
                    else {
                        const curVol = exerciseSets.reduce((a: number, b: any) => a + (Number(b.weight || 0) * Number(b.reps || 0)), 0);
                        const lastVol = lastSessionSets.reduce((a: number, b: any) => a + (Number(b.weight || 0) * Number(b.reps || 0)), 0);
                        if (curVol > lastVol) improvement = 'More Volume';
                    }
                }

                return {
                    name: exName,
                    sets: exerciseSets.length,
                    bestWeight: Math.max(...exerciseSets.map((s: any) => Number(s.weight || 0))),
                    improvement,
                    isPR,
                    totalVolume: exerciseSets.reduce((a: number, b: any) => a + (Number(b.weight || 0) * Number(b.reps || 0)), 0)
                };
            });

            const resolvedStats = await Promise.all(exStatsPromises);
            setExerciseStats(resolvedStats.filter(Boolean));

            setStats({
                duration: currentWorkout.duration,
                volume: volume,
                sets: db_sets.length,
                records: resolvedStats.filter((s: any) => s?.isPR).length
            });
        }
        setIsLoading(false);
    };

    // Helper to get sets directly is no longer needed since currentWorkout.sets has everything.

    const handleDone = () => {
        router.replace('/(tabs)/routines');
    };

    if (isLoading) {
        return (
            <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
                <ActivityIndicator size="large" color={colors.accent.primary} />
                <Text style={{ marginTop: 20, color: colors.text.secondary }}>Calculating stats...</Text>
            </View>
        );
    }

    return (
        <View style={styles.container}>
            <Stack.Screen options={{ headerShown: false }} />

            <ScrollView
                style={{ flex: 1 }}
                contentContainerStyle={[styles.content, { paddingTop: safeTop + 24 }]}
                showsVerticalScrollIndicator={false}
            >

                {/* Header Section */}
                <View style={styles.header}>
                    <View style={styles.congratsIcon}>
                        <Ionicons name="trophy" size={34} color={colors.tint.accentText} />
                    </View>
                    <Text style={styles.title}>Workout complete!</Text>
                    <Text style={styles.date}>{format(new Date(), 'EEEE, MMMM do')}</Text>
                </View>

                {/* Main Stats Grid */}
                <View style={styles.statsGrid}>
                    <View style={styles.statCard}>
                        <View style={[styles.iconTile, { backgroundColor: colors.tint.accentBg }]}>
                            <Ionicons name="time-outline" size={22} color={colors.tint.accentText} />
                        </View>
                        <Text style={styles.statValue}>{Math.floor(stats.duration)}m</Text>
                        <Text style={styles.statLabel}>Duration</Text>
                    </View>
                    <View style={styles.statCard}>
                        <View style={[styles.iconTile, { backgroundColor: colors.tint.blueBg }]}>
                            <Ionicons name="barbell-outline" size={22} color={colors.tint.blueText} />
                        </View>
                        <Text style={styles.statValue}>{(stats.volume / 1000).toFixed(1)}k</Text>
                        <Text style={styles.statLabel}>Volume (kg)</Text>
                    </View>
                    <View style={styles.statCard}>
                        <View style={[styles.iconTile, { backgroundColor: colors.tint.purpleBg }]}>
                            <Ionicons name="layers-outline" size={22} color={colors.tint.purpleText} />
                        </View>
                        <Text style={styles.statValue}>{stats.sets}</Text>
                        <Text style={styles.statLabel}>Sets</Text>
                    </View>
                    <View style={[styles.statCard, stats.records > 0 && { borderColor: colors.tint.orangeText }]}>
                        <View style={[styles.iconTile, { backgroundColor: stats.records > 0 ? colors.tint.orangeBg : colors.background.elevated }]}>
                            <Ionicons name="ribbon-outline" size={22} color={stats.records > 0 ? colors.tint.orangeText : colors.text.tertiary} />
                        </View>
                        <Text style={[styles.statValue, stats.records > 0 && { color: colors.tint.orangeText }]}>{stats.records}</Text>
                        <Text style={styles.statLabel}>Records</Text>
                    </View>
                </View>

                <View style={styles.streakHighlight}>
                    <View style={[styles.iconTile, { backgroundColor: colors.tint.orangeBg }]}>
                        <Ionicons name="flame" size={22} color={colors.tint.orangeText} />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.streakHighlightValue}>
                            {streak.current} day streak
                        </Text>
                        <Text style={styles.streakHighlightText}>
                            {streak.current > 0
                                ? `Best streak ${streak.longest} days. Keep showing up tomorrow to grow it.`
                                : 'Today started your next wave of consistency.'}
                        </Text>
                    </View>
                </View>

                {!!workout?.sets && (
                    <View style={{ gap: 12, marginBottom: 24 }}>
                        <WorkedCard sets={workout.sets} date={workout.date} />
                    </View>
                )}

                <Text style={styles.sectionTitle}>Exercise summary</Text>

                {exerciseStats.map((ex, idx) => (
                    <View key={idx} style={styles.exerciseCard}>
                        <View style={styles.exHeader}>
                            <Text style={styles.exName}>{ex.name}</Text>
                            {ex.isPR && (
                                <View style={styles.prBadge}>
                                    <Text style={styles.prText}>New PR</Text>
                                </View>
                            )}
                        </View>

                        <View style={styles.exStatsRow}>
                            <Text style={styles.exStat}>{ex.sets} {ex.sets === 1 ? 'set' : 'sets'}</Text>
                            <Text style={styles.exStat}>Best: {ex.bestWeight} kg</Text>
                            {ex.improvement && (
                                <Text style={styles.improvedText}>
                                    <Ionicons name="trending-up" size={14} /> {ex.improvement}
                                </Text>
                            )}
                        </View>
                    </View>
                ))}

            </ScrollView>

            <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 10) + 8 }]}>
                <TouchableOpacity style={styles.doneBtn} onPress={handleDone}>
                    <Text style={styles.doneBtnText}>Back to home</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
}

const createStyles = (colors: any) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.background.primary,
    },
    content: {
        paddingHorizontal: spacing.xl,
        paddingBottom: spacing.xl,
    },
    header: {
        alignItems: 'center',
        marginBottom: spacing.xxl,
    },
    congratsIcon: {
        width: 72,
        height: 72,
        borderRadius: 24,
        backgroundColor: colors.tint.accentBg,
        borderWidth: 1,
        borderColor: colors.tint.accentBorder,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 16,
    },
    title: {
        fontFamily: fonts.heading,
        fontSize: 30,
        lineHeight: 36,
        textAlign: 'center',
        color: colors.text.primary,
        marginBottom: 4,
    },
    date: {
        fontSize: 14,
        color: colors.text.tertiary,
    },
    iconTile: {
        width: 42,
        height: 42,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    statsGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
        marginBottom: 12,
    },
    statCard: {
        flexBasis: '45%',
        flexGrow: 1,
        backgroundColor: colors.background.card,
        borderRadius: 22,
        padding: 16,
        borderWidth: 1,
        borderColor: colors.border.primary,
    },
    statValue: {
        fontFamily: fonts.heading,
        fontSize: 26,
        lineHeight: 32,
        color: colors.text.primary,
        marginTop: 12,
    },
    statLabel: {
        fontSize: 13,
        color: colors.text.tertiary,
    },
    sectionTitle: {
        fontFamily: fonts.heading,
        fontSize: 20,
        lineHeight: 26,
        color: colors.text.primary,
        marginBottom: 12,
    },
    streakHighlight: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        backgroundColor: colors.background.card,
        borderColor: colors.border.primary,
        borderRadius: 22,
        padding: 16,
        borderWidth: 1,
        marginBottom: 24,
    },
    streakHighlightValue: {
        fontFamily: fonts.heading,
        fontSize: 18,
        lineHeight: 24,
        color: colors.text.primary,
    },
    streakHighlightText: {
        fontSize: 13,
        lineHeight: 18,
        color: colors.text.tertiary,
    },
    exerciseCard: {
        backgroundColor: colors.background.card,
        borderRadius: 22,
        padding: 16,
        marginBottom: 12,
        borderWidth: 1,
        borderColor: colors.border.primary,
    },
    exHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 12,
        marginBottom: 6,
    },
    exName: {
        flex: 1,
        fontFamily: fonts.heading,
        fontSize: 17,
        lineHeight: 22,
        color: colors.text.primary,
    },
    prBadge: {
        backgroundColor: colors.tint.orangeBg,
        paddingHorizontal: 10,
        paddingVertical: 4,
        borderRadius: borderRadius.full,
    },
    prText: {
        fontSize: 12,
        fontWeight: '700',
        color: colors.tint.orangeText,
    },
    exStatsRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        alignItems: 'center',
        columnGap: 16,
        rowGap: 4,
    },
    exStat: {
        fontSize: 14,
        color: colors.text.tertiary,
    },
    improvedText: {
        fontSize: 14,
        color: colors.tint.accentText,
        fontWeight: '600',
    },
    footer: {
        paddingHorizontal: spacing.xl,
        paddingTop: 12,
        backgroundColor: colors.background.primary,
        borderTopWidth: 1,
        borderTopColor: colors.border.primary,
    },
    doneBtn: {
        height: 52,
        backgroundColor: colors.accent.primary,
        borderRadius: borderRadius.full,
        alignItems: 'center',
        justifyContent: 'center',
    },
    doneBtnText: {
        fontSize: 16,
        fontWeight: '700',
        color: colors.text.inverse,
    },
});
