import React, { useState, useMemo } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl, ScrollView, Dimensions } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useCallback } from 'react';
import { useWorkoutStore } from '../../src/store/useWorkoutStore';
import { useUserStore } from '../../src/store/useUserStore';
import { useNutritionStore } from '../../src/store/useNutritionStore';
import { useProgressStore } from '../../src/store/useProgressStore';
import { useTheme } from '../../src/store/useTheme';
import { useScreenPadding } from '../../src/store/useScreenPadding';
import { Ionicons } from '@expo/vector-icons';
import { fonts, spacing, borderRadius } from '../../src/constants/theme';
import { format } from 'date-fns';
import { buildWorkoutChartData, buildNutritionCharts, buildBodyCharts, buildWorkoutStats, buildTrainingAnalytics } from '../../src/utils/analyticsMath';
import { LineChart } from 'react-native-chart-kit';
import LevelInfoModal from '../../src/components/dashboard/LevelInfoModal';
import { useAlertStore } from '../../src/store/useAlertStore';
import { WeeklyMuscleHeatmap, MuscleProgressChart } from '../../src/components/MuscleVisualizerCard';
import useMuscleStore, { MuscleGroup } from '../../src/store/useMuscleStore';
import MuscleRepository from '../../src/repositories/MuscleRepository';
import { MuscleRecoveryTracker, RecoveryData } from '../../src/components/MuscleRecoveryTracker';
import { MuscleVisualizer } from '../../src/components/MuscleVisualizer';
import { getMuscleGroupsForExercise } from '../../src/services/muscleCalculationService';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ContextualTipBanner } from '../../src/components/ContextualTipBanner';

const SCREEN_WIDTH = Dimensions.get('window').width;
// Page padding (20) + card padding (16) + card border (1), on both sides
const CHART_WIDTH = SCREEN_WIDTH - 74;

export default function ProgressScreen() {
    const { getWorkoutHistory, deleteWorkoutLog, activeWorkout, exercises } = useWorkoutStore();
    const { user } = useUserStore();
    const { getNutritionHistory } = useNutritionStore();
    const { measurements, loadMeasurements } = useProgressStore();
    const { colors } = useTheme();
    const { contentTop } = useScreenPadding();
    const styles = useMemo(() => createStyles(colors, contentTop), [colors, contentTop]);

    const muscleStore = useMuscleStore();
    const [muscleLoading, setMuscleLoading] = useState(false);
    const [activeMuscleTab, setActiveMuscleTab] = useState<'visualizer' | 'recovery' | 'analytics'>('visualizer');
    const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | null>(null);

    const [workouts, setWorkouts] = useState<any[]>([]);
    const [workoutOffset, setWorkoutOffset] = useState(0);
    const [hasMoreWorkouts, setHasMoreWorkouts] = useState(true);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [nutritionHistory, setNutritionHistory] = useState<any[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [viewMode, setViewMode] = useState<'heatmap' | 'history' | 'insights'>('heatmap');
    const [subViewMode, setSubViewMode] = useState<'workout' | 'nutrition' | 'body'>('workout');
    const [showLevelInfo, setShowLevelInfo] = useState(false);

    const mergedMuscleData = useMemo(() => {
        const merged = new Map(muscleStore.muscleData);

        muscleStore.weeklyData.forEach((volumes, muscle) => {
            const weeklyVolume = volumes.reduce((a, b) => a + b, 0);
            if (weeklyVolume > 0 && !merged.has(muscle as MuscleGroup)) {
                const intensity = Math.min(10, weeklyVolume / 100);
                merged.set(muscle as MuscleGroup, {
                    group: muscle as MuscleGroup, volume: 0, setCount: 0, repCount: 0,
                    intensity,
                    soreness: 0, recoveryStatus: 'FRESH',
                    lastTrainedDate: new Date().toISOString(), restDaysSince: 0,
                    color: useMuscleStore.getState().getMuscleColor(muscle as MuscleGroup, intensity, 0)
                });
            }
        });

        if (activeWorkout && activeWorkout.activeSets && activeWorkout.activeSets.length > 0) {
            activeWorkout.activeSets.filter((s: any) => s.completed).forEach((setData: any) => {
                const ex = exercises.find((e: any) => e.id === setData.exerciseId);
                const muscles = getMuscleGroupsForExercise(setData.exerciseName || ex?.name || '', ex?.muscleGroup || '');
                const volume = (Number(setData.weight) || 0) * (Number(setData.reps) || 0);
                muscles.forEach((muscle: MuscleGroup) => {
                    const existing = merged.get(muscle) || { group: muscle, volume: 0, setCount: 0, repCount: 0, intensity: 0, soreness: 0, recoveryStatus: 'FRESH' as any, lastTrainedDate: new Date().toISOString(), restDaysSince: 0, color: '#64748b' };
                    const newVolume = existing.volume + volume;
                    merged.set(muscle, { ...existing, volume: newVolume, setCount: existing.setCount + 1, repCount: existing.repCount + (Number(setData.reps) || 0), intensity: Math.min(10, Math.max(existing.intensity, newVolume / 50)), color: useMuscleStore.getState().getMuscleColor(muscle, Math.min(10, newVolume / 50), existing.soreness) });
                });
            });
        }
        return merged;
    }, [muscleStore.muscleData, muscleStore.weeklyData, activeWorkout, exercises]);

    const recoveryInitialData = useMemo(() => {
        const data: RecoveryData = {};
        mergedMuscleData.forEach((muscle, group) => {
            data[group] = {
                soreness: muscle.soreness,
                recoveryStatus: muscle.recoveryStatus
            };
        });
        return data;
    }, [mergedMuscleData]);

    const handleRecoverySave = useCallback(async (data: RecoveryData) => {
        if (!user?.id) return;
        try {
            setMuscleLoading(true);
            const today = format(new Date(), 'yyyy-MM-dd');
            const userIdStr = String(user.id);

            for (const [muscleGroup, recoveryInfo] of Object.entries(data)) {
                await MuscleRepository.saveMuscleRecovery({
                    userId: userIdStr,
                    muscleGroup: muscleGroup as MuscleGroup,
                    date: today,
                    soreness: recoveryInfo.soreness,
                    recoveryStatus: recoveryInfo.recoveryStatus,
                });
            }
            await loadHistory(true);
        } catch (error) {
            console.error('Error saving recovery data:', error);
            useAlertStore.getState().showAlert('Error', 'Failed to save recovery data');
        } finally {
            setMuscleLoading(false);
        }
    }, [user?.id]);

    const renderMuscleTabContent = () => {
        switch (activeMuscleTab) {
            case 'visualizer':
                return (
                    <View style={{ flex: 1 }}>
                        <MuscleVisualizer 
                            muscleData={mergedMuscleData} 
                            onMuscleSelect={setSelectedMuscle}
                        />
                        {selectedMuscle && mergedMuscleData.has(selectedMuscle) && (
                            <View style={styles.quickStatsRow}>
                                <View style={styles.quickStatCard}>
                                    <Text style={styles.quickStatLabel}>Today's volume</Text>
                                    <Text style={styles.quickStatValue}>
                                        {mergedMuscleData.get(selectedMuscle)?.volume.toFixed(0)}
                                        <Text style={styles.quickStatUnit}> kg</Text>
                                    </Text>
                                </View>
                                <View style={styles.quickStatCard}>
                                    <Text style={styles.quickStatLabel}>Sets</Text>
                                    <Text style={styles.quickStatValue}>
                                        {mergedMuscleData.get(selectedMuscle)?.setCount}
                                    </Text>
                                </View>
                            </View>
                        )}
                    </View>
                );
            case 'recovery':
                return (
                    <View style={{ flex: 1 }}>
                        <MuscleRecoveryTracker 
                            initialData={recoveryInitialData}
                            muscleData={mergedMuscleData} 
                            onSave={handleRecoverySave} 
                        />
                    </View>
                );
            case 'analytics':
                if (!Array.from(muscleStore.weeklyData.values()).some(volumes => volumes.some(v => v > 0))) {
                    return (
                        <View style={styles.emptyChart}>
                            <MaterialCommunityIcons name="chart-box-outline" size={36} color={colors.text.tertiary} />
                            <Text style={styles.emptyText}>No muscle data this week. Log a workout to fill this in.</Text>
                        </View>
                    );
                }
                return (
                    <View style={{ flex: 1 }}>
                        <WeeklyMuscleHeatmap weeklyData={muscleStore.weeklyData} />
                        <MuscleProgressChart 
                            muscleData={new Map(Array.from(muscleStore.weeklyData.entries()).map(([mg, volumes]) => {
                                const vol = volumes.reduce((a, b) => a + b, 0);
                                return [
                                    mg as MuscleGroup, 
                                    { 
                                        group: mg as MuscleGroup, 
                                        volume: vol,
                                        color: useMuscleStore.getState().getMuscleColor(mg as MuscleGroup, vol / 100, 0),
                                        setCount: 0,
                                        repCount: 0,
                                        intensity: vol / 100,
                                        soreness: 0,
                                        recoveryStatus: 'FRESH' as const,
                                        lastTrainedDate: new Date().toISOString(),
                                        restDaysSince: 0
                                    }
                                ];
                            }))} 
                        />
                    </View>
                );
        }
    };

    const loadHistory = async (reset = false) => {
        if (!reset) setIsLoading(true);
        const currentOffset = reset ? 0 : workoutOffset;

        try {
            const [wHistory, nHistory] = await Promise.all([
                getWorkoutHistory(10, currentOffset),
                getNutritionHistory(7),
                loadMeasurements()
            ]);

            if (wHistory.length < 10) {
                setHasMoreWorkouts(false);
            } else if (reset) {
                setHasMoreWorkouts(true);
            }

            if (reset) {
                setWorkouts(wHistory);
                setWorkoutOffset(10);
                setNutritionHistory(nHistory);
            } else {
                setWorkouts(wHistory);
                setWorkoutOffset(wHistory.length);
            }

            // Load muscle data for the heat map
            if (user?.id && reset) {
                try {
                    setMuscleLoading(true);
                    const userIdStr = String(user.id);
                    const todayStats = await MuscleRepository.getTodaysMuscleStats(userIdStr);
                    const weeklyStats = await MuscleRepository.getWeeklyMuscleStats(userIdStr);

                    if (todayStats.size > 0 || muscleStore.muscleData.size === 0) {
                        muscleStore.setMuscleData(todayStats);
                    }
                    if (weeklyStats.size > 0 || muscleStore.weeklyData.size === 0) {
                        muscleStore.setWeeklyData(weeklyStats);
                    }
                } catch (err) {
                    console.error("ProgressScreen failed to load muscle data", err);
                } finally {
                    setMuscleLoading(false);
                }
            }
        } finally {
            setIsLoading(false);
        }
    };

    const loadMoreWorkouts = async () => {
        if (!hasMoreWorkouts || isLoadingMore) return;
        setIsLoadingMore(true);
        try {
            const moreWorkouts = await getWorkoutHistory(10, workoutOffset);
            if (moreWorkouts.length < 10) {
                setHasMoreWorkouts(false);
            }
            setWorkouts(prev => [...prev, ...moreWorkouts]);
            setWorkoutOffset(prev => prev + 10);
        } catch (e) {
            console.error("Failed to load more workouts", e);
        } finally {
            setIsLoadingMore(false);
        }
    };

    const onRefresh = async () => {
        setRefreshing(true);
        await loadHistory(true);

        // Refresh muscle data
        if (user?.id) {
            try {
                const userIdStr = String(user.id);
                const todayStats = await MuscleRepository.getTodaysMuscleStats(userIdStr);
                const weeklyStats = await MuscleRepository.getWeeklyMuscleStats(userIdStr);
                
                if (todayStats.size > 0 || muscleStore.muscleData.size === 0) {
                    muscleStore.setMuscleData(todayStats);
                }
                if (weeklyStats.size > 0 || muscleStore.weeklyData.size === 0) {
                    muscleStore.setWeeklyData(weeklyStats);
                }
            } catch (err) {
                console.error("ProgressScreen failed to refresh muscle data", err);
            }
        }

        setRefreshing(false);
    };

    useFocusEffect(
        useCallback(() => {
            loadHistory(true);
        }, [])
    );

    const chartData = useMemo(() => buildWorkoutChartData(workouts), [workouts]);

    const nutritionCharts = useMemo(() => buildNutritionCharts(nutritionHistory), [nutritionHistory]);

    const bodyCharts = useMemo(() => buildBodyCharts(measurements), [measurements]);

    const stats = useMemo(() => buildWorkoutStats(workouts, nutritionHistory, measurements), [workouts, nutritionHistory, measurements]);

    const trainingAnalytics = useMemo(() => buildTrainingAnalytics(workouts), [workouts]);

    const renderChart = (data: any, decimalPlaces: number, height = 200, yAxisSuffix = '') => (
        <LineChart
            data={data}
            width={CHART_WIDTH}
            height={height}
            yAxisSuffix={yAxisSuffix}
            withVerticalLines={false}
            chartConfig={{
                backgroundColor: colors.background.card,
                backgroundGradientFrom: colors.background.card,
                backgroundGradientTo: colors.background.card,
                decimalPlaces,
                strokeWidth: 3,
                color: () => colors.accent.primary,
                labelColor: () => colors.text.tertiary,
                fillShadowGradientFrom: colors.accent.primary,
                fillShadowGradientFromOpacity: 0.15,
                fillShadowGradientTo: colors.accent.primary,
                fillShadowGradientToOpacity: 0,
                propsForBackgroundLines: { stroke: colors.border.primary, strokeDasharray: '' },
                propsForLabels: { fontSize: 11 },
                propsForDots: { r: '4', strokeWidth: '0' },
            }}
            bezier
            style={styles.chart}
        />
    );

    const renderChartEmpty = (icon: React.ComponentProps<typeof Ionicons>['name'], message: string) => (
        <View style={styles.chartEmpty}>
            <Ionicons name={icon} size={36} color={colors.text.tertiary} />
            <Text style={styles.emptyText}>{message}</Text>
        </View>
    );

    const hasCalories = nutritionCharts.calories.datasets[0].data.some((v: number) => v > 0);
    const hasProtein = nutritionCharts.protein.datasets[0].data.some((v: number) => v > 0);
    const weightChange = parseFloat(stats.weightChange);
    const xpGoal = (user?.level || 1) * 100;
    const xpPercent = ((user?.xp || 0) / xpGoal) * 100;

    const handleDeleteWorkout = (id: number) => {
        useAlertStore.getState().showAlert(
            "Delete Workout",
            "This action cannot be undone.",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await deleteWorkoutLog(id);
                            loadHistory(true);
                        } catch {
                            useAlertStore.getState().showAlert("Error", "Failed to delete workout");
                        }
                    }
                }
            ]
        );
    };

    const renderWorkoutItem = ({ item }: { item: any }) => {
        const date = new Date(item.date);
        const workoutPrs = trainingAnalytics.workoutPrMap[item.id] || [];
        const topExerciseSummaries = [...(item.exerciseSummaries || [])]
            .sort((a: any, b: any) => (b.volume || 0) - (a.volume || 0))
            .slice(0, 3);

        return (
            <TouchableOpacity
                style={styles.workoutCard}
                onPress={() => router.push({ pathname: '/workout/summary', params: { id: item.id } })}
            >
                <View style={styles.cardHeader}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.workoutName}>{item.routineName || 'Quick Workout'}</Text>
                        <Text style={styles.workoutDate}>{format(date, 'MMM d, yyyy • h:mm a')}</Text>
                    </View>
                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        <TouchableOpacity
                            onPress={() => handleDeleteWorkout(item.id)}
                            style={styles.deleteBtn}
                            accessibilityRole="button"
                            accessibilityLabel="Delete workout"
                        >
                            <Ionicons name="trash-outline" size={18} color={colors.tint.redText} />
                        </TouchableOpacity>
                        <Ionicons name="chevron-forward" size={20} color={colors.text.tertiary} />
                    </View>
                </View>

                <View style={styles.statsRow}>
                    <View style={styles.statItem}>
                        <Ionicons name="time-outline" size={14} color={colors.tint.accentText} />
                        <Text style={styles.statText}>{item.duration} min</Text>
                    </View>
                    <View style={styles.statItem}>
                        <Ionicons name="barbell-outline" size={14} color={colors.tint.blueText} />
                        <Text style={styles.statText}>{((item.volume || 0) / 1000).toFixed(1)}k kg</Text>
                    </View>
                    <View style={styles.statItem}>
                        <Ionicons name="list-outline" size={14} color={colors.tint.orangeText} />
                        <Text style={styles.statText}>{item.setsCount || 0} sets</Text>
                    </View>
                </View>

                {workoutPrs.length > 0 && (
                    <View style={styles.prStrip}>
                        {workoutPrs.slice(0, 2).map((pr: any, index: number) => (
                            <View key={`${pr.type}-${index}`} style={styles.prPill}>
                                <Ionicons name={pr.icon as any} size={12} color={colors.tint.purpleText} />
                                <Text style={styles.prPillText} numberOfLines={1}>
                                    {pr.exercise ? `${pr.exercise}: ` : ''}{pr.type}
                                </Text>
                            </View>
                        ))}
                    </View>
                )}

                {topExerciseSummaries.length > 0 && (
                    <View style={styles.exerciseSummaryBlock}>
                        {topExerciseSummaries.map((summary: any) => (
                            <View key={summary.name} style={styles.exerciseSummaryRow}>
                                <Text style={styles.exerciseSummaryName} numberOfLines={1}>{summary.name}</Text>
                                <Text style={styles.exerciseSummaryMeta}>
                                    {summary.sets} sets • {Math.round(summary.volume)}kg • best {summary.bestWeight}x{summary.bestReps}
                                </Text>
                            </View>
                        ))}
                    </View>
                )}

                <View style={styles.exercisesPreview}>
                    <Text style={styles.exercisesText} numberOfLines={1}>
                        {item.exercises?.join(', ') || 'No exercises logged'}
                    </Text>
                </View>
            </TouchableOpacity>
        );
    };

    if (isLoading && workouts.length === 0) {
        return (
            <View style={[styles.container, { justifyContent: 'center' }]}>
                <ActivityIndicator size="large" color={colors.accent.primary} />
            </View>
        );
    }

    return (
            <View style={styles.container}>
            <View style={styles.header}>
                <View style={styles.titleRow}>
                    <Text style={styles.headerTitle}>Progress</Text>
                    {user?.level && (
                        <TouchableOpacity 
                            style={styles.levelBadge}
                            onPress={() => setShowLevelInfo(true)}
                            activeOpacity={0.7}
                        >
                            <Ionicons name="star" size={12} color={colors.tint.orangeText} />
                            <Text style={styles.levelText}>Level {user.level}</Text>
                        </TouchableOpacity>
                    )}
                </View>
                
                <LevelInfoModal 
                    visible={showLevelInfo} 
                    onClose={() => setShowLevelInfo(false)} 
                    user={user} 
                />
                <View style={styles.toggleContainer}>
                    <TouchableOpacity
                        style={[styles.toggleBtn, viewMode === 'heatmap' && styles.toggleBtnActive]}
                        onPress={() => setViewMode('heatmap')}
                    >
                        <Text style={[styles.toggleText, viewMode === 'heatmap' && styles.toggleTextActive]}>Body map</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.toggleBtn, viewMode === 'history' && styles.toggleBtnActive]}
                        onPress={() => setViewMode('history')}
                    >
                        <Text style={[styles.toggleText, viewMode === 'history' && styles.toggleTextActive]}>History</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.toggleBtn, viewMode === 'insights' && styles.toggleBtnActive]}
                        onPress={() => setViewMode('insights')}
                    >
                        <Text style={[styles.toggleText, viewMode === 'insights' && styles.toggleTextActive]}>Insights</Text>
                    </TouchableOpacity>
                </View>
            </View>

            {viewMode === 'heatmap' ? (
                <ScrollView 
                    style={{ flex: 1 }}
                    contentContainerStyle={styles.mapContent}
                    refreshControl={
                        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent.primary} />
                    }
                    showsVerticalScrollIndicator={false}
                >
                    {/* Visualizer Tab Bar */}
                    <View style={styles.visualizerTabBar}>
                        {[
                            { id: 'visualizer', label: 'Visualization', icon: 'human' },
                            { id: 'recovery', label: 'Recovery', icon: 'shield-check' },
                            { id: 'analytics', label: 'Analytics', icon: 'chart-box' },
                        ].map(tab => (
                            <TouchableOpacity
                                key={tab.id}
                                onPress={() => setActiveMuscleTab(tab.id as any)}
                                style={[
                                    styles.visualizerTabItem,
                                    activeMuscleTab === tab.id && styles.chipActive
                                ]}
                            >
                                <MaterialCommunityIcons 
                                    name={tab.icon as any} 
                                    size={16} 
                                    color={activeMuscleTab === tab.id ? colors.text.inverse : colors.text.secondary} 
                                />
                                <Text style={[
                                    styles.visualizerTabLabel,
                                    activeMuscleTab === tab.id && styles.chipTextActive
                                ]} numberOfLines={1}>
                                    {tab.label}
                                </Text>
                            </TouchableOpacity>
                        ))}
                    </View>

                    {renderMuscleTabContent()}
                </ScrollView>
            ) : viewMode === 'history' ? (
                <>
                {workouts.length > 0 && (
                    <ContextualTipBanner
                        tipKey="history_tap_workout"
                        message="Tap any session to see a full breakdown of sets, volume, and PRs"
                        icon="bar-chart-outline"
                    />
                )}
                <FlatList
                    data={workouts}
                    renderItem={renderWorkoutItem}
                    keyExtractor={(item) => item.id.toString()}
                    contentContainerStyle={styles.listContent}
                    initialNumToRender={8}
                    maxToRenderPerBatch={8}
                    windowSize={5}
                    removeClippedSubviews={true}
                    onEndReached={loadMoreWorkouts}
                    onEndReachedThreshold={0.5}
                    ListFooterComponent={isLoadingMore ? <ActivityIndicator color={colors.accent.primary} style={{ margin: 20 }} /> : null}
                    refreshControl={
                        <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent.primary} />
                    }
                    ListEmptyComponent={
                        <View style={styles.emptyState}>
                            <View style={styles.emptyIcon}>
                                <Ionicons name="calendar-outline" size={28} color={colors.tint.accentText} />
                            </View>
                            <Text style={styles.emptyTitle}>No workouts yet</Text>
                            <Text style={styles.emptyText}>Finish your first session and it will show up here.</Text>
                            <TouchableOpacity
                                style={styles.startBtn}
                                onPress={() => router.navigate('/(tabs)/routines')}
                            >
                                <Text style={styles.startBtnText}>Go to routines</Text>
                            </TouchableOpacity>
                        </View>
                    }
                />
                </>
            ) : (
                <ScrollView contentContainerStyle={styles.insightsContent} showsVerticalScrollIndicator={false}>
                    {/* Secondary Toggle for Insights Categories */}
                    <View style={styles.subToggleContainer}>
                        <TouchableOpacity
                            onPress={() => setSubViewMode('workout')}
                            style={[styles.subToggleBtn, subViewMode === 'workout' && styles.chipActive]}
                        >
                            <Ionicons name="barbell" size={16} color={subViewMode === 'workout' ? colors.text.inverse : colors.text.secondary} />
                            <Text style={[styles.subToggleText, subViewMode === 'workout' && styles.chipTextActive]}>Lift</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            onPress={() => setSubViewMode('nutrition')}
                            style={[styles.subToggleBtn, subViewMode === 'nutrition' && styles.chipActive]}
                        >
                            <Ionicons name="nutrition" size={16} color={subViewMode === 'nutrition' ? colors.text.inverse : colors.text.secondary} />
                            <Text style={[styles.subToggleText, subViewMode === 'nutrition' && styles.chipTextActive]}>Food</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                            onPress={() => setSubViewMode('body')}
                            style={[styles.subToggleBtn, subViewMode === 'body' && styles.chipActive]}
                        >
                            <Ionicons name="speedometer" size={16} color={subViewMode === 'body' ? colors.text.inverse : colors.text.secondary} />
                            <Text style={[styles.subToggleText, subViewMode === 'body' && styles.chipTextActive]}>Body</Text>
                        </TouchableOpacity>
                    </View>

                    {subViewMode === 'workout' && (
                        <>
                            <View style={styles.card}>
                                <Text style={styles.heroLabel}>Total volume</Text>
                                <Text style={styles.heroValue}>
                                    {stats.totalVolume}k<Text style={styles.heroUnit}> kg</Text>
                                </Text>
                                {chartData ? (
                                    <>
                                        <Text style={styles.cardSub}>Volume per session, latest 7 workouts</Text>
                                        {renderChart(chartData, 1, 200, 'k')}
                                    </>
                                ) : renderChartEmpty('analytics', 'Track workouts to see volume trends')}
                            </View>

                            <View style={styles.statsGrid}>
                                <View style={styles.miniStatCard}>
                                    <Text style={styles.miniStatLabel}>Workouts</Text>
                                    <Text style={styles.miniStatValue}>{stats.totalWorkouts}</Text>
                                </View>
                                <View style={styles.miniStatCard}>
                                    <Text style={styles.miniStatLabel}>Sets</Text>
                                    <Text style={styles.miniStatValue}>{stats.totalSets}</Text>
                                </View>
                                <View style={styles.miniStatCard}>
                                    <Text style={styles.miniStatLabel}>Avg time</Text>
                                    <Text style={styles.miniStatValue}>
                                        {stats.avgDuration}<Text style={styles.miniStatUnit}> min</Text>
                                    </Text>
                                </View>
                            </View>

                            <View style={styles.statsGrid}>
                                <View style={styles.miniStatCard}>
                                    <Text style={styles.miniStatLabel}>Best session volume</Text>
                                    <Text style={styles.miniStatValue}>
                                        {(trainingAnalytics.bestSessionVolume / 1000).toFixed(1)}k<Text style={styles.miniStatUnit}> kg</Text>
                                    </Text>
                                    <Text style={styles.cardSub} numberOfLines={1}>
                                        {trainingAnalytics.bestSession?.routineName || 'No workout yet'}
                                    </Text>
                                </View>
                                <View style={styles.miniStatCard}>
                                    <Text style={styles.miniStatLabel}>Exercises tracked</Text>
                                    <Text style={styles.miniStatValue}>{stats.uniqueExercises}</Text>
                                    <Text style={styles.cardSub} numberOfLines={1}>with measurable sets</Text>
                                </View>
                            </View>

                            <View style={styles.card}>
                                <Text style={styles.cardTitle}>Personal records</Text>
                                {trainingAnalytics.recentPrs.length > 0 ? (
                                    trainingAnalytics.recentPrs.map((pr, index) => (
                                        <View key={`${pr.workoutId}-${pr.type}-${index}`} style={styles.listRow}>
                                            <View style={styles.prIcon}>
                                                <Ionicons name={pr.icon as any} size={20} color={colors.tint.purpleText} />
                                            </View>
                                            <View style={{ flex: 1 }}>
                                                <Text style={styles.rowTitle}>{pr.type}</Text>
                                                <Text style={styles.rowSub} numberOfLines={1}>
                                                    {pr.exercise ? `${pr.exercise} • ` : ''}{pr.label}
                                                </Text>
                                            </View>
                                        </View>
                                    ))
                                ) : renderChartEmpty('trophy-outline', 'Complete repeat workouts to unlock PRs')}
                            </View>

                            {trainingAnalytics.topExercises.length > 0 && (
                                <View style={styles.card}>
                                    <Text style={styles.cardTitle}>Exercise summary</Text>
                                    {trainingAnalytics.topExercises.map((exercise) => (
                                        <View key={exercise.name} style={styles.listRow}>
                                            <View style={{ flex: 1 }}>
                                                <Text style={styles.rowTitle}>{exercise.name}</Text>
                                                <Text style={styles.rowSub}>
                                                    Best {exercise.bestWeight} kg • est. 1RM {exercise.bestEstimatedOneRepMax} kg
                                                </Text>
                                            </View>
                                            <Text style={styles.leaderboardValue}>{Math.round(exercise.volume)} kg</Text>
                                        </View>
                                    ))}
                                </View>
                            )}

                            <TouchableOpacity
                                style={styles.card}
                                onPress={() => setShowLevelInfo(true)}
                                activeOpacity={0.9}
                            >
                                <View style={styles.levelCardHeader}>
                                    <View style={styles.levelIconContainer}>
                                        <Ionicons name="star" size={20} color={colors.tint.orangeText} />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={styles.cardTitle}>Level {user?.level || 1}</Text>
                                        <Text style={styles.rowSub}>
                                            {user?.xp || 0} / {xpGoal} XP to level {(user?.level || 1) + 1}
                                        </Text>
                                    </View>
                                    <Text style={styles.xpPercentage}>{Math.round(xpPercent)}%</Text>
                                </View>
                                <View style={styles.xpTrack}>
                                    <View style={[styles.xpFill, { width: `${Math.min(xpPercent, 100)}%` }]} />
                                </View>
                            </TouchableOpacity>
                        </>
                    )}

                    {subViewMode === 'nutrition' && (
                        <>
                            <View style={styles.statsGrid}>
                                <View style={styles.miniStatCard}>
                                    <Text style={styles.miniStatLabel}>Avg calories</Text>
                                    <Text style={styles.miniStatValue}>{stats.avgCalories}</Text>
                                </View>
                                <View style={styles.miniStatCard}>
                                    <Text style={styles.miniStatLabel}>Avg protein</Text>
                                    <Text style={styles.miniStatValue}>
                                        {stats.avgProtein}<Text style={styles.miniStatUnit}> g</Text>
                                    </Text>
                                </View>
                            </View>

                            <View style={styles.card}>
                                <Text style={styles.cardTitle}>Daily calories</Text>
                                {hasCalories
                                    ? renderChart(nutritionCharts.calories, 0)
                                    : renderChartEmpty('nutrition', 'Log food to see calorie trends')}
                            </View>

                            <View style={styles.card}>
                                <Text style={styles.cardTitle}>Protein intake (g)</Text>
                                {hasProtein
                                    ? renderChart(nutritionCharts.protein, 1, 180)
                                    : renderChartEmpty('water', 'Log protein to see trends')}
                            </View>
                        </>
                    )}

                    {subViewMode === 'body' && (
                        <>
                            <View style={styles.statsGrid}>
                                <View style={styles.miniStatCard}>
                                    <Text style={styles.miniStatLabel}>Weight</Text>
                                    <Text style={styles.miniStatValue}>
                                        {stats.currentWeight > 0 ? stats.currentWeight : '–'}
                                        {stats.currentWeight > 0 && <Text style={styles.miniStatUnit}> kg</Text>}
                                    </Text>
                                </View>
                                <View style={styles.miniStatCard}>
                                    <Text style={styles.miniStatLabel}>Trend</Text>
                                    <Text style={[styles.miniStatValue, { color: weightChange > 0 ? colors.tint.orangeText : colors.tint.accentText }]}>
                                        {weightChange > 0 ? '+' : ''}{stats.weightChange}
                                        <Text style={styles.miniStatUnit}> kg</Text>
                                    </Text>
                                </View>
                            </View>

                            <View style={styles.card}>
                                <Text style={styles.cardTitle}>Body weight (kg)</Text>
                                {bodyCharts.hasValidData
                                    ? renderChart(bodyCharts.weight, 1)
                                    : renderChartEmpty('pulse', 'Log your weight to see progress charts')}
                            </View>
                        </>
                    )}
                </ScrollView>
            )}
            </View>
    );
}

const createStyles = (colors: any, contentTop: number) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.background.primary,
    },
    header: {
        paddingHorizontal: spacing.xl,
        paddingTop: contentTop,
        paddingBottom: 14,
        backgroundColor: colors.background.primary,
    },
    titleRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        minHeight: 44,
        marginBottom: 12,
    },
    headerTitle: {
        fontFamily: fonts.heading,
        fontSize: 30,
        lineHeight: 36,
        color: colors.text.primary,
    },
    levelBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: 44,
        paddingHorizontal: 14,
        borderRadius: borderRadius.full,
        gap: 6,
        backgroundColor: colors.tint.orangeBg,
    },
    levelText: {
        color: colors.tint.orangeText,
        fontSize: 13,
        fontWeight: '700',
    },
    toggleContainer: {
        flexDirection: 'row',
        padding: 4,
        borderRadius: 16,
        backgroundColor: colors.background.card,
        borderWidth: 1,
        borderColor: colors.border.primary,
    },
    toggleBtn: {
        flex: 1,
        minHeight: 44,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: 12,
    },
    toggleBtnActive: {
        backgroundColor: colors.background.elevated,
    },
    toggleText: {
        fontSize: 14,
        fontWeight: '500',
        color: colors.text.tertiary,
    },
    toggleTextActive: {
        fontWeight: '600',
        color: colors.tint.accentText,
    },
    mapContent: {
        paddingHorizontal: spacing.xl,
        paddingBottom: 120,
    },
    listContent: {
        paddingHorizontal: spacing.xl,
        paddingBottom: 100,
    },
    workoutCard: {
        backgroundColor: colors.background.card,
        borderWidth: 1,
        borderColor: colors.border.primary,
        borderRadius: 24,
        padding: 16,
        marginBottom: 12,
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 10,
    },
    deleteBtn: {
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
    },
    workoutName: {
        fontFamily: fonts.heading,
        fontSize: 18,
        color: colors.text.primary,
    },
    workoutDate: {
        fontSize: 13,
        color: colors.text.tertiary,
        marginTop: 2,
    },
    statsRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginBottom: 12,
    },
    statItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: borderRadius.full,
        backgroundColor: colors.background.elevated,
    },
    statText: {
        fontSize: 13,
        color: colors.text.secondary,
        fontWeight: '600',
    },
    exercisesPreview: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    exercisesText: {
        fontSize: 12,
        color: colors.text.tertiary,
    },
    prStrip: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
        marginBottom: 12,
    },
    prPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        maxWidth: '100%',
        paddingHorizontal: 10,
        paddingVertical: 6,
        borderRadius: borderRadius.full,
        backgroundColor: colors.tint.purpleBg,
    },
    prPillText: {
        flexShrink: 1,
        color: colors.tint.purpleText,
        fontSize: 12,
        fontWeight: '600',
    },
    exerciseSummaryBlock: {
        gap: 8,
        marginBottom: 12,
        paddingVertical: 12,
        borderTopWidth: 1,
        borderBottomWidth: 1,
        borderColor: colors.border.primary,
    },
    exerciseSummaryRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 10,
    },
    exerciseSummaryName: {
        flex: 1,
        color: colors.text.primary,
        fontSize: 13,
        fontWeight: '600',
    },
    exerciseSummaryMeta: {
        color: colors.text.tertiary,
        fontSize: 11,
    },
    emptyState: {
        alignItems: 'center',
        justifyContent: 'center',
        padding: 24,
        borderRadius: 26,
        backgroundColor: colors.background.card,
        borderWidth: 1,
        borderColor: colors.border.primary,
    },
    emptyIcon: {
        width: 56,
        height: 56,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.tint.accentBg,
        marginBottom: 12,
    },
    emptyTitle: {
        fontFamily: fonts.heading,
        fontSize: 18,
        color: colors.text.primary,
    },
    emptyText: {
        fontSize: 14,
        color: colors.text.tertiary,
        textAlign: 'center',
        marginTop: 8,
    },
    startBtn: {
        backgroundColor: colors.accent.primary,
        height: 48,
        paddingHorizontal: 24,
        alignItems: 'center',
        justifyContent: 'center',
        borderRadius: borderRadius.full,
        marginTop: 20,
    },
    startBtnText: {
        color: colors.text.inverse,
        fontWeight: '700',
        fontSize: 15,
    },
    insightsContent: {
        paddingHorizontal: spacing.xl,
        paddingBottom: 100,
        gap: 12,
    },
    card: {
        backgroundColor: colors.background.card,
        borderWidth: 1,
        borderColor: colors.border.primary,
        borderRadius: 26,
        padding: 16,
    },
    cardTitle: {
        fontFamily: fonts.heading,
        fontSize: 17,
        color: colors.text.primary,
    },
    cardSub: {
        fontSize: 12,
        color: colors.text.tertiary,
        marginTop: 2,
    },
    heroLabel: {
        fontSize: 13,
        color: colors.text.tertiary,
    },
    heroValue: {
        fontFamily: fonts.heading,
        fontSize: 36,
        lineHeight: 42,
        color: colors.text.primary,
    },
    heroUnit: {
        fontFamily: fonts.headingMedium,
        fontSize: 16,
        color: colors.text.tertiary,
    },
    chart: {
        marginTop: 14,
    },
    chartEmpty: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 28,
    },
    emptyChart: {
        alignItems: 'center',
        justifyContent: 'center',
        padding: 28,
        borderRadius: 26,
        backgroundColor: colors.background.card,
        borderWidth: 1,
        borderColor: colors.border.primary,
    },
    statsGrid: {
        flexDirection: 'row',
        gap: 10,
    },
    miniStatCard: {
        flex: 1,
        backgroundColor: colors.background.card,
        borderWidth: 1,
        borderColor: colors.border.primary,
        borderRadius: 22,
        padding: 14,
    },
    miniStatLabel: {
        fontSize: 12,
        color: colors.text.tertiary,
    },
    miniStatValue: {
        fontFamily: fonts.heading,
        fontSize: 24,
        color: colors.text.primary,
        marginTop: 2,
    },
    miniStatUnit: {
        fontFamily: fonts.headingMedium,
        fontSize: 13,
        color: colors.text.tertiary,
    },
    listRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginTop: 14,
    },
    prIcon: {
        width: 42,
        height: 42,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.tint.purpleBg,
    },
    rowTitle: {
        color: colors.text.primary,
        fontSize: 15,
        fontWeight: '600',
    },
    rowSub: {
        color: colors.text.tertiary,
        fontSize: 12,
        marginTop: 2,
    },
    leaderboardValue: {
        fontFamily: fonts.heading,
        color: colors.tint.accentText,
        fontSize: 15,
    },
    subToggleContainer: {
        flexDirection: 'row',
        gap: 8,
    },
    subToggleBtn: {
        flexGrow: 1,
        minHeight: 44,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 5,
        paddingHorizontal: 8,
        borderRadius: borderRadius.full,
        backgroundColor: colors.background.card,
        borderWidth: 1,
        borderColor: colors.border.primary,
    },
    subToggleText: {
        fontSize: 13,
        fontWeight: '600',
        color: colors.text.secondary,
    },
    chipActive: {
        backgroundColor: colors.accent.primary,
        borderColor: colors.accent.primary,
    },
    chipTextActive: {
        color: colors.text.inverse,
    },
    levelCardHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 14,
    },
    levelIconContainer: {
        width: 44,
        height: 44,
        borderRadius: 14,
        backgroundColor: colors.tint.orangeBg,
        alignItems: 'center',
        justifyContent: 'center',
    },
    xpPercentage: {
        fontFamily: fonts.heading,
        fontSize: 17,
        color: colors.tint.accentText,
    },
    xpTrack: {
        height: 8,
        borderRadius: 4,
        overflow: 'hidden',
        backgroundColor: colors.background.elevated,
    },
    xpFill: {
        height: '100%',
        borderRadius: 4,
        backgroundColor: colors.accent.primary,
    },
    visualizerTabBar: {
        flexDirection: 'row',
        gap: 6,
        marginBottom: 14,
    },
    visualizerTabItem: {
        flexGrow: 1,
        minHeight: 44,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 5,
        paddingHorizontal: 8,
        borderRadius: borderRadius.full,
        backgroundColor: colors.background.card,
        borderWidth: 1,
        borderColor: colors.border.primary,
    },
    visualizerTabLabel: {
        flexShrink: 1,
        fontSize: 12,
        fontWeight: '600',
        color: colors.text.secondary,
    },
    quickStatsRow: {
        flexDirection: 'row',
        gap: 12,
        marginTop: 12,
    },
    quickStatCard: {
        flex: 1,
        padding: 14,
        borderRadius: 22,
        borderWidth: 1,
        backgroundColor: colors.background.card,
        borderColor: colors.border.primary,
    },
    quickStatValue: {
        fontFamily: fonts.heading,
        fontSize: 24,
        color: colors.text.primary,
        marginTop: 2,
    },
    quickStatUnit: {
        fontFamily: fonts.headingMedium,
        fontSize: 13,
        color: colors.text.tertiary,
    },
    quickStatLabel: {
        fontSize: 12,
        color: colors.text.tertiary,
    },
});
