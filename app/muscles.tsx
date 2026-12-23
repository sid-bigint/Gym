import { MuscleRecoveryTracker, RecoveryData } from '@/components/MuscleRecoveryTracker';
import { MuscleVisualizer } from '@/components/MuscleVisualizer';
import { MuscleProgressChart, WeeklyMuscleHeatmap } from '@/components/MuscleVisualizerCard';
import MuscleRepository from '@/repositories/MuscleRepository';
import { fonts } from '@/constants/theme';
import { useUserStore } from '@/store/useUserStore';
import useMuscleStore, { MuscleGroup } from '@/store/useMuscleStore';
import { useWorkoutStore } from '@/store/useWorkoutStore';
import { useTheme } from '@/store/useTheme';
import { getMuscleGroupsForExercise } from '@/services/muscleCalculationService';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { format } from 'date-fns';
import React, { useCallback, useMemo, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import {
    ActivityIndicator,
    Alert,
    Pressable,
    ScrollView,
    StyleSheet,
    Text,
    View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const MuscleVisualizerScreen: React.FC = () => {
    const insets = useSafeAreaInsets();
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);
    const { user } = useUserStore();
    const userId = user?.id;
    const storeMuscleData = useMuscleStore(state => state.muscleData);
    const storeWeeklyData = useMuscleStore(state => state.weeklyData);
    const setMuscleDataStore = useMuscleStore(state => state.setMuscleData);
    const setWeeklyDataStore = useMuscleStore(state => state.setWeeklyData);
    const activeWorkout = useWorkoutStore(state => state.activeWorkout);
    const exercises = useWorkoutStore(state => state.exercises);

    const [loading, setLoading] = useState(false);
    const [activeTab, setActiveTab] = useState<'visualizer' | 'recovery' | 'analytics'>('visualizer');
    const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | null>(null);

    const mergedMuscleData = useMemo(() => {
        const merged = new Map(storeMuscleData);

        storeWeeklyData.forEach((volumes, muscle) => {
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
    }, [storeMuscleData, storeWeeklyData, activeWorkout, exercises]);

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

    const loadMuscleData = useCallback(async () => {
        if (!userId) return;
        try {
            setLoading(true);
            const userIdStr = String(userId);
            const todayStats = await MuscleRepository.getTodaysMuscleStats(userIdStr);
            setMuscleDataStore(todayStats);
            
            const weekly = await MuscleRepository.getWeeklyMuscleStats(userIdStr);
            setWeeklyDataStore(weekly);
        } catch (error) {
            console.error('Error loading muscle data:', error);
        } finally {
            setLoading(false);
        }
    }, [userId, setMuscleDataStore, setWeeklyDataStore]);

    useFocusEffect(
        useCallback(() => {
            loadMuscleData();
        }, [loadMuscleData])
    );

    const handleRecoverySave = useCallback(async (data: RecoveryData) => {
        if (!userId) return;
        try {
            setLoading(true);
            const today = format(new Date(), 'yyyy-MM-dd');
            const userIdStr = String(userId);

            for (const [muscleGroup, recoveryInfo] of Object.entries(data)) {
                await MuscleRepository.saveMuscleRecovery({
                    userId: userIdStr,
                    muscleGroup: muscleGroup as MuscleGroup,
                    date: today,
                    soreness: recoveryInfo.soreness,
                    recoveryStatus: recoveryInfo.recoveryStatus,
                });
            }
            await loadMuscleData();
        } catch (error) {
            console.error('Error saving recovery data:', error);
            Alert.alert('Error', 'Failed to save recovery data');
        } finally {
            setLoading(false);
        }
    }, [userId, loadMuscleData]);

    const renderTabContent = () => {
        switch (activeTab) {
            case 'visualizer':
                return (
                    <View style={styles.tabContent}>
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
                    <View style={styles.tabContent}>
                        <MuscleRecoveryTracker 
                            initialData={recoveryInitialData}
                            muscleData={mergedMuscleData} 
                            onSave={handleRecoverySave} 
                        />
                    </View>
                );
            case 'analytics':
                if (!Array.from(storeWeeklyData.values()).some(volumes => volumes.some(v => v > 0))) {
                    return (
                        <View style={styles.emptyCard}>
                            <MaterialCommunityIcons name="chart-box-outline" size={36} color={colors.text.tertiary} />
                            <Text style={styles.emptyText}>No muscle data this week. Log a workout to fill this in.</Text>
                        </View>
                    );
                }
                return (
                    <View style={styles.tabContent}>
                        <WeeklyMuscleHeatmap weeklyData={storeWeeklyData} />
                        <MuscleProgressChart 
                            muscleData={new Map(Array.from(storeWeeklyData.entries()).map(([mg, volumes]) => {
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

    return (
        <View style={[styles.container, { paddingTop: insets.top }]}>
            <View style={styles.header}>
                <View>
                    <Text style={styles.headerTitle}>Body map</Text>
                    <Text style={styles.headerSubtitle}>Muscle activity and recovery</Text>
                </View>
                {loading && <ActivityIndicator size="small" color={colors.accent.primary} />}
            </View>

            <View style={styles.tabBar}>
                {[
                    { id: 'visualizer', label: 'Visualization', icon: 'human' },
                    { id: 'recovery', label: 'Recovery', icon: 'shield-check' },
                    { id: 'analytics', label: 'Analytics', icon: 'chart-box' },
                ].map(tab => (
                    <Pressable
                        key={tab.id}
                        onPress={() => setActiveTab(tab.id as any)}
                        style={[
                            styles.tabItem,
                            activeTab === tab.id && styles.tabItemActive
                        ]}
                    >
                        <MaterialCommunityIcons 
                            name={tab.icon as any} 
                            size={16} 
                            color={activeTab === tab.id ? colors.tint.accentText : colors.text.tertiary} 
                        />
                        <Text style={[
                            styles.tabLabel,
                            activeTab === tab.id && styles.tabLabelActive
                        ]} numberOfLines={1}>
                            {tab.label}
                        </Text>
                    </Pressable>
                ))}
            </View>

            <ScrollView 
                style={styles.mainScroll}
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {renderTabContent()}
            </ScrollView>
        </View>
    );
};

const createStyles = (colors: any) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.background.primary,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingTop: 12,
        paddingBottom: 14,
    },
    headerTitle: {
        fontFamily: fonts.heading,
        fontSize: 30,
        lineHeight: 36,
        color: colors.text.primary,
    },
    headerSubtitle: {
        fontSize: 13,
        marginTop: 2,
        color: colors.text.tertiary,
    },
    tabBar: {
        flexDirection: 'row',
        marginHorizontal: 20,
        borderRadius: 16,
        padding: 4,
        backgroundColor: colors.background.card,
        borderWidth: 1,
        borderColor: colors.border.primary,
    },
    tabItem: {
        flexGrow: 1,
        minHeight: 44,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: 6,
        borderRadius: 12,
        gap: 5,
    },
    tabItemActive: {
        backgroundColor: colors.background.elevated,
    },
    tabLabel: {
        flexShrink: 1,
        fontSize: 12,
        fontWeight: '600',
        color: colors.text.tertiary,
    },
    tabLabelActive: {
        color: colors.tint.accentText,
    },
    mainScroll: {
        flex: 1,
    },
    scrollContent: {
        padding: 20,
        paddingTop: 14,
        paddingBottom: 40,
    },
    tabContent: {
        flex: 1,
    },
    emptyCard: {
        alignItems: 'center',
        justifyContent: 'center',
        padding: 28,
        borderRadius: 26,
        backgroundColor: colors.background.card,
        borderWidth: 1,
        borderColor: colors.border.primary,
    },
    emptyText: {
        fontSize: 14,
        color: colors.text.tertiary,
        textAlign: 'center',
        marginTop: 8,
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

export default MuscleVisualizerScreen;
