import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, Platform, TextInput, Modal, Animated } from 'react-native';
import { useWorkoutStore } from '../../src/store/useWorkoutStore';
import { useTheme } from '../../src/store/useTheme';
import { Ionicons } from '@expo/vector-icons';
import { router, Stack } from 'expo-router';
import { fonts, spacing, modalTopPadding } from '../../src/constants/theme';
import { LinearGradient } from 'expo-linear-gradient';
import { PREDEFINED_BUNDLES } from '../../src/data/exploreBundles';

// Rough muscle-group guess for program exercises that aren't in the built-in library.
const guessMuscleGroup = (name: string): string => {
    const n = name.toLowerCase();
    if (/squat|lunge|leg|calf|glute|hip|clam|jump|step|box|hamstring|adduct|ankle|knee/.test(n)) return 'Legs';
    if (/plank|crunch|sit|twist|wiper|hollow|bird|superman|dragon|wheel|l-sit|woodchop|pallof|cat /.test(n)) return 'Core';
    if (/press|dip|push|fly|chest/.test(n)) return 'Chest';
    if (/row|pull|face|lat|back/.test(n)) return 'Back';
    if (/curl|tricep|bicep|wrist|pinch|carry/.test(n)) return 'Arms';
    if (/shoulder|raise|delt|rotation/.test(n)) return 'Shoulders';
    return 'Cardio/Full Body';
};



export default function ExploreRoutinesScreen() {
    const { colors } = useTheme();
    const { exercises, routines, loadExercises, createRoutine, addExercise } = useWorkoutStore();
    const [selectedType, setSelectedType] = useState('All');
    const [selectedLevel, setSelectedLevel] = useState('All');
    const [searchQuery, setSearchQuery] = useState('');

    // Modal State
    const [showSuccessModal, setShowSuccessModal] = useState(false);
    const [selectedBundle, setSelectedBundle] = useState<typeof PREDEFINED_BUNDLES[0] | null>(null);
    const [addedRoutinesCount, setAddedRoutinesCount] = useState(0);
    const [modalScale] = useState(new Animated.Value(0));

    const types = ['All', ...new Set(PREDEFINED_BUNDLES.map(t => t.type))];
    const levels = ['All', 'Beginner', 'Intermediate', 'Advanced'];

    const recommendedIds = ['ppl-bundle', 'abs-core-sculpt', 'beginner-strength-5x5', 'dumbbell-only', 'upper-lower-bundle'];

    useEffect(() => {
        loadExercises();
    }, []);

    const filteredBundles = PREDEFINED_BUNDLES.filter(t => {
        const matchesType = selectedType === 'All' || t.type === selectedType;
        const matchesLevel = selectedLevel === 'All' || t.level === selectedLevel;
        const query = searchQuery.toLowerCase();

        const matchesSearch = t.name.toLowerCase().includes(query) ||
            t.description.toLowerCase().includes(query) ||
            t.level.toLowerCase().includes(query) ||
            t.type.toLowerCase().includes(query) ||
            t.muscles.some(m => m.toLowerCase().includes(query));

        return matchesType && matchesLevel && matchesSearch;
    }).sort((a, b) => {
        // Only prioritize recommended bundles when Type is All and Search is empty
        if (selectedType === 'All' && searchQuery === '') {
            const indexA = recommendedIds.indexOf(a.id);
            const indexB = recommendedIds.indexOf(b.id);

            // If both are recommended, sort by the recommendedIds order
            if (indexA !== -1 && indexB !== -1) {
                return indexA - indexB;
            }
            // If a is recommended, it comes first
            if (indexA !== -1) return -1;
            // If b is recommended, it comes first
            if (indexB !== -1) return 1;
        }
        // Otherwise keep original order (or you could filter by other things here)
        return 0;
    });

    const handleApplyBundle = async (bundle: typeof PREDEFINED_BUNDLES[0]) => {
        try {
            let addedCount = 0;
            const existingRoutineNames = routines.map(r => r.name.toLowerCase());

            for (const routineTemplate of bundle.routines) {
                // Skip if routine already exists
                if (existingRoutineNames.includes(routineTemplate.name.toLowerCase())) {
                    console.log(`Skipping duplicate routine: ${routineTemplate.name}`);
                    continue;
                }

                const routineExercises: { exerciseId: number; sets: number; reps: number }[] = [];
                for (const te of routineTemplate.exercises) {
                    // Look in the live store each time so exercises created earlier in this loop are found.
                    let ex = useWorkoutStore.getState().exercises.find(e => e.name.toLowerCase() === te.name.toLowerCase());
                    if (!ex) {
                        // Not in the built-in library: create it as a custom exercise instead of dropping it.
                        ex = await addExercise({
                            name: te.name,
                            muscleGroup: guessMuscleGroup(te.name),
                            type: 'Other',
                            instructions: [],
                            images: [],
                        });
                    }
                    routineExercises.push({ exerciseId: ex.id, sets: te.sets, reps: te.reps });
                }

                if (routineExercises.length > 0) {
                    await createRoutine(routineTemplate.name, routineExercises, bundle.id);
                    addedCount++;
                }
            }

            if (addedCount === 0) {
                // Use a simpler alert for errors or just ignore/toast if possible, but for now specific error alert is fine
                // or we can reuse the modal for failure? The user specifically asked for "alert that comes AFTER ADDING"
                alert("These routines are already in your library.");
                return;
            }

            setAddedRoutinesCount(addedCount);
            setShowSuccessModal(true);
            Animated.spring(modalScale, {
                toValue: 1,
                useNativeDriver: true,
                speed: 20,
                bounciness: 10
            }).start();

        } catch (error) {
            console.error(error);
            alert("Failed to add routines.");
        }
    };

    const handleCloseModal = (navigate: boolean) => {
        Animated.timing(modalScale, {
            toValue: 0,
            duration: 150,
            useNativeDriver: true
        }).start(() => {
            setShowSuccessModal(false);
            if (navigate) {
                router.replace('/(tabs)/routines');
            }
        });
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background.primary }]}>
            <Stack.Screen options={{
                headerShown: true,
                headerTitle: 'Explore programs',
                headerLargeTitle: true,
                headerBlurEffect: 'regular',
                headerTransparent: false,
                headerStyle: { backgroundColor: colors.background.primary },
                headerShadowVisible: false,
                headerTintColor: colors.text.primary,
                headerTitleStyle: { color: colors.text.primary, fontFamily: fonts.heading },
                headerLargeTitleStyle: { color: colors.text.primary, fontFamily: fonts.heading },
            }} />

            <ScrollView
                contentContainerStyle={styles.scrollContent}
                showsVerticalScrollIndicator={false}
            >
                {/* Search Bar */}
                <View style={styles.searchContainer}>
                    <View style={[styles.searchBar, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                        <Ionicons name="search" size={20} color={colors.text.tertiary} />
                        <TextInput
                            style={{
                                flex: 1,
                                marginLeft: 10,
                                color: colors.text.primary,
                                fontSize: 15,
                            }}
                            placeholder="Search programs or muscles..."
                            placeholderTextColor={colors.text.tertiary}
                            value={searchQuery}
                            onChangeText={setSearchQuery}
                        />
                    </View>
                </View>

                {/* Filter Chips */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filterContent}>
                    {types.map(type => (
                        <TouchableOpacity
                            key={type}
                            onPress={() => setSelectedType(type)}
                            style={[
                                styles.chip,
                                {
                                    backgroundColor: selectedType === type ? colors.accent.primary : colors.background.card,
                                    borderColor: selectedType === type ? colors.accent.primary : colors.border.primary
                                }
                            ]}
                        >
                            <Text style={[
                                styles.chipText,
                                { color: selectedType === type ? colors.text.inverse : colors.text.secondary }
                            ]}>
                                {type}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </ScrollView>

                {/* Difficulty Filter Chips */}
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterScroll} contentContainerStyle={styles.filterContent}>
                    {levels.map(lvl => (
                        <TouchableOpacity
                            key={lvl}
                            onPress={() => setSelectedLevel(lvl)}
                            style={[
                                styles.chip,
                                {
                                    backgroundColor: selectedLevel === lvl ? colors.accent.primary : colors.background.card,
                                    borderColor: selectedLevel === lvl ? colors.accent.primary : colors.border.primary
                                }
                            ]}
                        >
                            <Text style={[
                                styles.chipText,
                                { color: selectedLevel === lvl ? colors.text.inverse : colors.text.secondary }
                            ]}>
                                {lvl}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </ScrollView>

                <View style={styles.sectionHeader}>
                    <Text style={[styles.sectionTitle, { color: colors.text.primary }]}>Official programs</Text>
                    <Text style={[styles.sectionSubtitle, { color: colors.text.tertiary }]}>Curated by experts for maximum results</Text>
                </View>

                {/* Bundle Cards */}
                <View style={styles.cardsContainer}>
                    {filteredBundles.map(bundle => (
                        <View
                            key={bundle.id}
                            style={[styles.hevyCard, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}
                        >
                            <View style={styles.cardInfo}>
                                <View style={styles.cardHeaderRow}>
                                    <View style={{ flex: 1 }}>
                                        <Text style={[styles.hevyTemplateName, { color: colors.text.primary }]}>{bundle.name}</Text>
                                        <View style={styles.metaRow}>
                                            <Text style={[styles.metaText, { color: colors.text.tertiary }]}>{bundle.level} • {bundle.routines.length} workouts</Text>
                                        </View>
                                    </View>
                                    <View style={[styles.officialBadge, { backgroundColor: colors.tint.accentBg }]}>
                                        <Ionicons name="shield-checkmark" size={14} color={colors.tint.accentText} />
                                        <Text style={[styles.officialText, { color: colors.tint.accentText }]}>Official</Text>
                                    </View>
                                </View>

                                <Text style={[styles.hevyDescription, { color: colors.text.secondary }]}>
                                    {bundle.description}
                                </Text>

                                <View style={styles.muscleTagContainer}>
                                    {bundle.muscles.map(muscle => (
                                        <View key={muscle} style={[styles.muscleTag, { backgroundColor: colors.background.elevated }]}>
                                            <Text style={[styles.muscleTagText, { color: colors.text.secondary }]}>{muscle}</Text>
                                        </View>
                                    ))}
                                </View>

                                <View style={[styles.divider, { backgroundColor: colors.border.primary }]} />

                                <View style={styles.programPreview}>
                                    {bundle.routines.map((r, idx) => (
                                        <View key={idx} style={styles.previewItem}>
                                            <Ionicons name="barbell-outline" size={14} color={colors.text.tertiary} />
                                            <Text style={[styles.previewText, { color: colors.text.secondary }]}>{r.name}</Text>
                                        </View>
                                    ))}
                                </View>

                                <TouchableOpacity
                                    style={[styles.hevyApplyButton, { backgroundColor: colors.tint.accentBg }]}
                                    onPress={() => setSelectedBundle(bundle)}
                                >
                                    <Text style={[styles.hevyApplyButtonText, { color: colors.tint.accentText }]}>View details</Text>
                                    <Ionicons name="arrow-forward" size={18} color={colors.tint.accentText} />
                                </TouchableOpacity>
                            </View>
                        </View>
                    ))}
                </View>

                <View style={{ height: 100 }} />
            </ScrollView>

            {/* Custom Success Modal */}
            <Modal
                transparent
                visible={showSuccessModal}
                animationType="fade"
                onRequestClose={() => handleCloseModal(false)}
            >
                <View style={styles.modalOverlay}>
                    <Animated.View style={[
                        styles.modalContainer,
                        {
                            backgroundColor: colors.background.card,
                            borderColor: colors.border.primary,
                            transform: [{ scale: modalScale }]
                        }
                    ]}>
                        <View style={[styles.modalIconContainer, { backgroundColor: colors.tint.accentBg }]}>
                            <Ionicons name="checkmark-circle" size={44} color={colors.tint.accentText} />
                        </View>

                        <Text style={[styles.modalTitle, { color: colors.text.primary }]}>Success!</Text>
                        <Text style={[styles.modalMessage, { color: colors.text.secondary }]}>
                            Successfully added {addedRoutinesCount} new routine{addedRoutinesCount !== 1 ? 's' : ''} to your library.
                        </Text>

                        <View style={styles.modalButtons}>
                            <TouchableOpacity
                                style={[styles.modalButtonSecondary, { backgroundColor: colors.background.elevated }]}
                                onPress={() => handleCloseModal(false)}
                            >
                                <Text style={[styles.modalButtonTextSecondary, { color: colors.text.primary }]}>Keep exploring</Text>
                            </TouchableOpacity>

                            <TouchableOpacity
                                style={[styles.modalButtonPrimary, { backgroundColor: colors.accent.primary }]}
                                onPress={() => handleCloseModal(true)}
                            >
                                <Text style={[styles.modalButtonTextPrimary, { color: colors.text.inverse }]}>View routines</Text>
                            </TouchableOpacity>
                        </View>
                    </Animated.View>
                </View>
            </Modal>

            {/* Program Details Pop-up Modal */}
            <Modal
                visible={!!selectedBundle}
                animationType="slide"
                presentationStyle="pageSheet"
                onRequestClose={() => setSelectedBundle(null)}
            >
                {selectedBundle && (
                    <View style={[styles.container, { backgroundColor: colors.background.primary }]}>
                        {/* Header with Close Button */}
                        <View style={{
                            position: 'absolute',
                            top: modalTopPadding,
                            right: 20,
                            zIndex: 10,
                        }}>
                            <TouchableOpacity
                                onPress={() => setSelectedBundle(null)}
                                accessibilityLabel="Close"
                                style={{
                                    width: 44,
                                    height: 44,
                                    borderRadius: 22,
                                    backgroundColor: 'rgba(0,0,0,0.5)',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                }}
                            >
                                <Ionicons name="close" size={24} color="white" />
                            </TouchableOpacity>
                        </View>

                        <ScrollView contentContainerStyle={{ paddingBottom: 120 }} showsVerticalScrollIndicator={false}>
                            {/* Hero Section */}
                            <View style={[styles.heroContainer, { backgroundColor: colors.background.elevated }]}>
                                {/* Background Image if available */}
                                {(selectedBundle as any).image && (
                                    <Image
                                        source={{ uri: (selectedBundle as any).image }}
                                        style={[StyleSheet.absoluteFill, { width: '100%', height: '100%' }]}
                                        resizeMode="cover"
                                    />
                                )}

                                {/* Dark overlay keeps the white text readable on any photo */}
                                <LinearGradient
                                    colors={['rgba(0,0,0,0.25)', 'rgba(0,0,0,0.9)']}
                                    style={styles.heroGradient}
                                    start={{ x: 0, y: 0 }}
                                    end={{ x: 0, y: 1 }}
                                >
                                    <View style={styles.heroContent}>
                                        <View style={[styles.levelBadge, { backgroundColor: 'rgba(255,255,255,0.2)' }]}>
                                            <Text style={styles.levelText}>{selectedBundle.level}</Text>
                                        </View>
                                        <Text style={styles.heroTitle}>{selectedBundle.name}</Text>
                                        <Text style={styles.heroType}>{selectedBundle.type} series</Text>
                                    </View>
                                </LinearGradient>
                            </View>

                            <View style={[styles.contentContainer, { backgroundColor: colors.background.primary }]}>
                                {/* Stats Row */}
                                <View style={[styles.statsRow, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                                    <View style={styles.statItem}>
                                        <Ionicons name="calendar-outline" size={20} color={colors.text.tertiary} />
                                        <Text style={[styles.statValue, { color: colors.text.primary }]}>{selectedBundle.routines.length} days</Text>
                                    </View>
                                    <View style={[styles.dividerVertical, { backgroundColor: colors.border.primary }]} />
                                    <View style={styles.statItem}>
                                        <Ionicons name="barbell-outline" size={20} color={colors.text.tertiary} />
                                        <Text style={[styles.statValue, { color: colors.text.primary }]}>
                                            {selectedBundle.routines.reduce((acc, r) => acc + r.exercises.length, 0)} exercises
                                        </Text>
                                    </View>
                                    <View style={[styles.dividerVertical, { backgroundColor: colors.border.primary }]} />
                                    <View style={styles.statItem}>
                                        <Ionicons name="body-outline" size={20} color={colors.text.tertiary} />
                                        <Text style={[styles.statValue, { color: colors.text.primary }]}>{selectedBundle.muscles[0]}</Text>
                                    </View>
                                </View>

                                {/* Description */}
                                <View style={styles.section}>
                                    <Text style={[styles.detailHeading, { color: colors.text.primary }]}>About</Text>
                                    <Text style={[styles.descriptionText, { color: colors.text.secondary }]}>
                                        {selectedBundle.description}
                                    </Text>
                                </View>

                                {/* Routine Breakdown */}
                                <View style={styles.section}>
                                    <Text style={[styles.detailHeading, { color: colors.text.primary }]}>Schedule</Text>
                                    <View style={{ gap: 12 }}>
                                        {selectedBundle.routines.map((routine, index) => (
                                            <View key={index} style={[styles.routineCard, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                                                <View style={styles.routineHeader}>
                                                    <View style={[styles.dayBadge, { backgroundColor: colors.tint.accentBg }]}>
                                                        <Text style={[styles.dayText, { color: colors.tint.accentText }]}>Day {index + 1}</Text>
                                                    </View>
                                                    <Text style={[styles.routineName, { color: colors.text.primary }]}>{routine.name}</Text>
                                                </View>
                                                <View style={{ marginTop: 12, gap: 12 }}>
                                                    {routine.exercises.map((ex, i) => {
                                                        // Find full exercise data to get image
                                                        const fullExercise = exercises.find(e => e.name.toLowerCase() === ex.name.toLowerCase());

                                                        return (
                                                            <View key={i} style={{
                                                                flexDirection: 'row',
                                                                alignItems: 'center',
                                                                backgroundColor: colors.background.elevated,
                                                                padding: 10,
                                                                borderRadius: 18
                                                            }}>
                                                                {/* Exercise Image */}
                                                                <View style={{
                                                                    width: 48,
                                                                    height: 48,
                                                                    borderRadius: 14,
                                                                    // Exercise pictures have a white background, so they sit on a white tile
                                                                    backgroundColor: fullExercise?.images?.[0] ? '#FFFFFF' : colors.tint.blueBg,
                                                                    marginRight: 12,
                                                                    overflow: 'hidden',
                                                                    justifyContent: 'center',
                                                                    alignItems: 'center'
                                                                }}>
                                                                    {fullExercise?.images?.[0] ? (
                                                                        <Image
                                                                            source={{ uri: fullExercise.images[0] }}
                                                                            style={{ width: '100%', height: '100%' }}
                                                                            resizeMode="contain"
                                                                        />
                                                                    ) : (
                                                                        <Ionicons name="barbell" size={20} color={colors.tint.blueText} />
                                                                    )}
                                                                </View>

                                                                {/* Exercise Info */}
                                                                <View style={{ flex: 1 }}>
                                                                    <Text style={{
                                                                        fontSize: 15,
                                                                        fontWeight: '600',
                                                                        color: colors.text.primary,
                                                                        marginBottom: 2
                                                                    }}>
                                                                        {ex.name}
                                                                    </Text>
                                                                    <Text style={{ fontSize: 13, color: colors.text.tertiary }}>
                                                                        {ex.sets} sets × {ex.reps} reps
                                                                    </Text>
                                                                </View>
                                                            </View>
                                                        );
                                                    })}
                                                </View>
                                            </View>
                                        ))}
                                    </View>
                                </View>
                            </View>
                        </ScrollView>

                        {/* Bottom Action Bar */}
                        <View style={[styles.actionBar, { backgroundColor: colors.background.card, borderTopColor: colors.border.primary }]}>
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.actionTitle, { color: colors.text.primary }]}>Add program</Text>
                                <Text style={[styles.actionSubtitle, { color: colors.text.tertiary }]}>{selectedBundle.routines.length} routines</Text>
                            </View>
                            <TouchableOpacity
                                style={[styles.addButton, { backgroundColor: colors.accent.primary }]}
                                onPress={() => {
                                    handleApplyBundle(selectedBundle);
                                    setSelectedBundle(null);
                                }}
                            >
                                <Text style={[styles.addButtonText, { color: colors.text.inverse }]}>Add to library</Text>
                                <Ionicons name="add" size={20} color={colors.text.inverse} />
                            </TouchableOpacity>
                        </View>
                    </View>
                )}
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    scrollContent: {
        paddingTop: spacing.md,
    },
    searchContainer: {
        paddingHorizontal: spacing.xl,
        marginBottom: 14,
    },
    searchBar: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 16,
        height: 50,
        borderRadius: 18,
        borderWidth: 1,
    },
    filterScroll: {
        flexGrow: 0,
        marginBottom: 10,
    },
    filterContent: {
        paddingHorizontal: spacing.xl,
        gap: 8,
    },
    chip: {
        minHeight: 44,
        paddingHorizontal: 18,
        borderRadius: 22,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    chipText: {
        fontWeight: '600',
        fontSize: 14,
    },
    sectionHeader: {
        paddingHorizontal: spacing.xl,
        marginTop: 10,
        marginBottom: spacing.md,
    },
    sectionTitle: {
        fontFamily: fonts.heading,
        fontSize: 20,
        lineHeight: 26,
    },
    sectionSubtitle: {
        fontSize: 13,
        marginTop: 2,
    },
    cardsContainer: {
        paddingHorizontal: spacing.xl,
        gap: 14,
    },
    hevyCard: {
        borderRadius: 24,
        borderWidth: 1,
        overflow: 'hidden',
    },
    cardInfo: {
        padding: 18,
    },
    cardHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        gap: 12,
        marginBottom: 10,
    },
    hevyTemplateName: {
        fontFamily: fonts.heading,
        fontSize: 19,
        lineHeight: 24,
        marginBottom: 2,
    },
    metaRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    metaText: {
        fontSize: 13,
    },
    officialBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 999,
        gap: 4,
    },
    officialText: {
        fontSize: 11,
        fontWeight: '700',
    },
    hevyDescription: {
        fontSize: 14,
        lineHeight: 21,
        marginBottom: 14,
    },
    muscleTagContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
        marginBottom: 14,
    },
    muscleTag: {
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 999,
    },
    muscleTagText: {
        fontSize: 12,
        fontWeight: '600',
    },
    divider: {
        height: 1,
        marginBottom: 14,
    },
    programPreview: {
        marginBottom: 16,
        gap: 8,
    },
    previewItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    previewText: {
        flex: 1,
        fontSize: 13,
        fontWeight: '500',
    },
    hevyApplyButton: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        height: 48,
        borderRadius: 24,
        gap: 8,
    },
    hevyApplyButtonText: {
        fontWeight: '700',
        fontSize: 15,
    },
    // Modal Styles
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    modalContainer: {
        width: '100%',
        maxWidth: 360,
        borderRadius: 28,
        padding: 24,
        alignItems: 'center',
        borderWidth: 1,
    },
    modalIconContainer: {
        width: 76,
        height: 76,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 16,
    },
    modalTitle: {
        fontFamily: fonts.heading,
        fontSize: 24,
        lineHeight: 30,
        marginBottom: 6,
    },
    modalMessage: {
        fontSize: 15,
        textAlign: 'center',
        lineHeight: 22,
        marginBottom: 24,
    },
    modalButtons: {
        flexDirection: 'row',
        width: '100%',
        gap: 10,
    },
    modalButtonSecondary: {
        flex: 1,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
    },
    modalButtonPrimary: {
        flex: 1,
        height: 48,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
    },
    modalButtonTextSecondary: {
        fontWeight: '600',
        fontSize: 15,
    },
    modalButtonTextPrimary: {
        fontWeight: '700',
        fontSize: 15,
    },
    // Pop-up Details Styles
    heroContainer: {
        height: 280,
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
        gap: 6,
        flex: 1,
    },
    dividerVertical: {
        width: 1,
        height: 32,
    },
    statValue: {
        fontFamily: fonts.heading,
        fontSize: 15,
        textAlign: 'center',
    },
    section: {
        gap: 12,
    },
    detailHeading: {
        fontFamily: fonts.heading,
        fontSize: 20,
        lineHeight: 26,
    },
    descriptionText: {
        fontSize: 15,
        lineHeight: 23,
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
