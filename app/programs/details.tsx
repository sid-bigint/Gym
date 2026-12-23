import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Platform, Image } from 'react-native';
import { useLocalSearchParams, router, Stack } from 'expo-router';
import { useTheme } from '../../src/store/useTheme';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useWorkoutStore } from '../../src/store/useWorkoutStore';
import { PREDEFINED_BUNDLES } from '../../src/data/exploreBundles';
import { fonts, spacing } from '../../src/constants/theme';

export default function ProgramDetailsScreen() {
    const { colors } = useTheme();
    const { bundleId } = useLocalSearchParams();
    const { exercises, routines, createRoutine } = useWorkoutStore();
    const [isAdding, setIsAdding] = useState(false);
    const exerciseIdByName = useMemo(
        () => new Map(exercises.map((exercise) => [exercise.name.toLowerCase(), exercise.id])),
        [exercises]
    );

    const bundle = PREDEFINED_BUNDLES.find(b => b.id === bundleId);
    const bundleDetails = useMemo(() => {
        if (!bundle) return null;

        return {
            totalExercises: bundle.routines.reduce((acc, routine) => acc + routine.exercises.length, 0),
            primaryMuscle: bundle.muscles[0],
            muscleTags: bundle.muscles,
            routineCards: bundle.routines.map((routine, index) => ({
                key: `${routine.name}-${index}`,
                dayLabel: `Day ${index + 1}`,
                name: routine.name,
                exercises: routine.exercises.map((exercise, exerciseIndex) => ({
                    key: `${routine.name}-${exercise.name}-${exerciseIndex}`,
                    name: exercise.name,
                    sets: exercise.sets,
                    reps: exercise.reps,
                })),
            })),
        };
    }, [bundle]);

    if (!bundle || !bundleDetails) {
        return (
            <View style={[styles.container, { backgroundColor: colors.background.primary, justifyContent: 'center', alignItems: 'center' }]}>
                <Text style={{ color: colors.text.primary }}>Program not found.</Text>
            </View>
        );
    }

    const handleAddToLibrary = async () => {
        try {
            setIsAdding(true);
            let addedCount = 0;
            const existingRoutineNames = routines.map(r => r.name.toLowerCase());

            for (const routineTemplate of bundle.routines) {
                if (existingRoutineNames.includes(routineTemplate.name.toLowerCase())) {
                    continue;
                }

                const routineExercises = routineTemplate.exercises.map(te => {
                    const exerciseId = exerciseIdByName.get(te.name.toLowerCase()) ?? null;
                    return {
                        exerciseId,
                        sets: te.sets,
                        reps: te.reps
                    };
                }).filter(re => re.exerciseId !== null) as { exerciseId: number; sets: number; reps: number }[];

                if (routineExercises.length > 0) {
                    await createRoutine(routineTemplate.name, routineExercises);
                    addedCount++;
                }
            }

            if (addedCount === 0) {
                alert("You already have this program in your library.");
            } else {
                router.replace('/(tabs)/routines');
                alert(`Successfully added ${bundle.name} to your routines!`);
            }
        } catch (error) {
            console.error(error);
            alert("Failed to add program.");
        } finally {
            setIsAdding(false);
        }
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background.primary }]}>
            <Stack.Screen options={{
                headerShown: true,
                headerTitle: '',
                headerTransparent: true,
                headerTintColor: 'white',
            }} />

            <ScrollView contentContainerStyle={{ paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
                <View style={[styles.heroContainer, { backgroundColor: colors.background.elevated }]}>
                    {(bundle as any).image && (
                        <Image
                            source={{ uri: (bundle as any).image }}
                            style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
                            resizeMode="cover"
                        />
                    )}
                    {/* Dark overlay keeps the white text readable on any photo */}
                    <LinearGradient
                        colors={['rgba(0,0,0,0.35)', 'rgba(0,0,0,0.9)']}
                        style={styles.heroGradient}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 0, y: 1 }}
                    >
                        <View style={styles.heroContent}>
                            <View style={[styles.levelBadge, { backgroundColor: 'rgba(255,255,255,0.2)' }]}>
                                <Text style={styles.levelText}>{bundle.level}</Text>
                            </View>
                            <Text style={styles.heroTitle}>{bundle.name}</Text>
                            <Text style={styles.heroType}>{bundle.type} series</Text>
                        </View>
                    </LinearGradient>
                </View>

                <View style={[styles.contentContainer, { backgroundColor: colors.background.primary }]}>
                    <View style={[styles.statsRow, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                        <View style={styles.statItem}>
                            <Ionicons name="calendar-outline" size={20} color={colors.text.tertiary} />
                            <Text style={[styles.statValue, { color: colors.text.primary }]}>{bundle.routines.length} days</Text>
                            <Text style={[styles.statLabel, { color: colors.text.tertiary }]}>Per rotation</Text>
                        </View>
                        <View style={[styles.dividerVertical, { backgroundColor: colors.border.primary }]} />
                        <View style={styles.statItem}>
                            <Ionicons name="barbell-outline" size={20} color={colors.text.tertiary} />
                            <Text style={[styles.statValue, { color: colors.text.primary }]}>{bundleDetails.totalExercises}</Text>
                            <Text style={[styles.statLabel, { color: colors.text.tertiary }]}>Total exercises</Text>
                        </View>
                        <View style={[styles.dividerVertical, { backgroundColor: colors.border.primary }]} />
                        <View style={styles.statItem}>
                            <Ionicons name="body-outline" size={20} color={colors.text.tertiary} />
                            <Text style={[styles.statValue, { color: colors.text.primary }]}>Focus</Text>
                            <Text style={[styles.statLabel, { color: colors.text.tertiary }]}>{bundleDetails.primaryMuscle}</Text>
                        </View>
                    </View>

                    <View style={styles.section}>
                        <Text style={[styles.sectionHeader, { color: colors.text.primary }]}>About this program</Text>
                        <Text style={[styles.descriptionText, { color: colors.text.secondary }]}>
                            {bundle.description}
                        </Text>
                    </View>

                    <View style={styles.section}>
                        <Text style={[styles.sectionHeader, { color: colors.text.primary }]}>Target muscles</Text>
                        <View style={styles.tagContainer}>
                            {bundleDetails.muscleTags.map(m => (
                                <View key={m} style={[styles.tag, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                                    <Text style={[styles.tagText, { color: colors.text.secondary }]}>{m}</Text>
                                </View>
                            ))}
                        </View>
                    </View>

                    <View style={styles.section}>
                        <Text style={[styles.sectionHeader, { color: colors.text.primary }]}>Workout schedule</Text>
                        <View style={{ gap: 12 }}>
                            {bundleDetails.routineCards.map((routine) => (
                                <View key={routine.key} style={[styles.routineCard, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                                    <View style={styles.routineHeader}>
                                        <View style={[styles.dayBadge, { backgroundColor: colors.tint.accentBg }]}>
                                            <Text style={[styles.dayText, { color: colors.tint.accentText }]}>{routine.dayLabel}</Text>
                                        </View>
                                        <Text style={[styles.routineName, { color: colors.text.primary }]}>{routine.name}</Text>
                                    </View>
                                    <View style={styles.exerciseList}>
                                        {routine.exercises.map((exercise) => (
                                            <Text key={exercise.key} style={[styles.exerciseItem, { color: colors.text.secondary }]}>
                                                {'•'} {exercise.name} <Text style={{ color: colors.text.tertiary }}>({exercise.sets} x {exercise.reps})</Text>
                                            </Text>
                                        ))}
                                    </View>
                                </View>
                            ))}
                        </View>
                    </View>
                </View>
            </ScrollView>

            <View style={[styles.actionBar, { backgroundColor: colors.background.card, borderTopColor: colors.border.primary }]}>
                <View style={{ flex: 1 }}>
                    <Text style={[styles.actionTitle, { color: colors.text.primary }]}>Ready to start?</Text>
                    <Text style={[styles.actionSubtitle, { color: colors.text.tertiary }]}>{bundle.routines.length} routines will be added</Text>
                </View>
                <TouchableOpacity
                    style={[styles.addButton, { backgroundColor: colors.accent.primary, opacity: isAdding ? 0.7 : 1 }]}
                    onPress={handleAddToLibrary}
                    disabled={isAdding}
                >
                    <Text style={[styles.addButtonText, { color: colors.text.inverse }]}>{isAdding ? "Adding..." : "Add to library"}</Text>
                    <Ionicons name="add" size={20} color={colors.text.inverse} />
                </TouchableOpacity>
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    heroContainer: {
        height: 320,
        width: '100%',
    },
    heroGradient: {
        flex: 1,
        padding: spacing.xl,
        paddingBottom: 48, // clears the rounded content sheet that overlaps the photo
        justifyContent: 'flex-end',
    },
    heroContent: {
        gap: 4,
    },
    levelBadge: {
        alignSelf: 'flex-start',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 999,
        marginBottom: 4,
    },
    levelText: {
        color: 'white',
        fontWeight: '700',
        fontSize: 12,
    },
    heroTitle: {
        color: 'white',
        fontFamily: fonts.heading,
        fontSize: 30,
        lineHeight: 36,
    },
    heroType: {
        color: 'rgba(255,255,255,0.9)',
        fontSize: 15,
        fontWeight: '500',
    },
    contentContainer: {
        padding: spacing.xl,
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        marginTop: -28,
        gap: 24,
    },
    statsRow: {
        flexDirection: 'row',
        paddingVertical: 16,
        paddingHorizontal: 8,
        borderRadius: 24,
        borderWidth: 1,
        justifyContent: 'space-between',
        alignItems: 'center',
    },
    statItem: {
        alignItems: 'center',
        gap: 4,
        flex: 1,
    },
    dividerVertical: {
        width: 1,
        height: 32,
    },
    statValue: {
        fontFamily: fonts.heading,
        fontSize: 17,
    },
    statLabel: {
        fontSize: 12,
        textAlign: 'center',
    },
    section: {
        gap: 12,
    },
    sectionHeader: {
        fontFamily: fonts.heading,
        fontSize: 20,
        lineHeight: 26,
    },
    descriptionText: {
        fontSize: 15,
        lineHeight: 23,
    },
    tagContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    tag: {
        paddingHorizontal: 16,
        paddingVertical: 9,
        borderRadius: 999,
        borderWidth: 1,
    },
    tagText: {
        fontWeight: '500',
        fontSize: 14,
    },
    routineCard: {
        padding: 16,
        borderRadius: 24,
        borderWidth: 1,
    },
    routineHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 12,
    },
    dayBadge: {
        minHeight: 40,
        paddingHorizontal: 12,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    dayText: {
        fontFamily: fonts.heading,
        fontSize: 13,
    },
    routineName: {
        fontFamily: fonts.heading,
        fontSize: 17,
        lineHeight: 22,
        flex: 1,
    },
    exerciseList: {
        gap: 6,
        paddingLeft: 4,
    },
    exerciseItem: {
        fontSize: 14,
        lineHeight: 21,
    },
    actionBar: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        paddingHorizontal: 20,
        paddingTop: 14,
        paddingBottom: Platform.OS === 'ios' ? 34 : 20,
        borderTopWidth: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
    },
    actionTitle: {
        fontFamily: fonts.heading,
        fontSize: 17,
    },
    actionSubtitle: {
        fontSize: 13,
    },
    addButton: {
        height: 52,
        paddingHorizontal: 22,
        borderRadius: 26,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
    },
    addButtonText: {
        fontWeight: '700',
        fontSize: 16,
    }
});
