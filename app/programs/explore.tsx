import { useBottomSpace } from '../../src/hooks/useBottomSpace';
import React, { useEffect, useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, Platform, TextInput, Modal, Animated } from 'react-native';
import { useWorkoutStore } from '../../src/store/useWorkoutStore';
import { useTheme } from '../../src/store/useTheme';
import { Ionicons } from '@expo/vector-icons';
import { router, Stack } from 'expo-router';
import { fonts, spacing, modalTopPadding } from '../../src/constants/theme';
import { LinearGradient } from 'expo-linear-gradient';
import { PREDEFINED_BUNDLES } from '../../src/data/exploreBundles';
import { ExerciseDetailsModal } from '../../src/components/ExerciseDetailsModal';
import { CardioPicker } from '../../src/components/workout/CardioPicker';
import { EquipmentPicker } from '../../src/components/workout/EquipmentPicker';
import { Chip, ExerciseThumb, targetText, TipBox } from '../../src/components/workout/parts';
import { EQUIPMENT } from '../../src/engine/equipment';
import { isCardioBlock, pickCardio } from '../../src/engine/cardio';
import { adaptProgram, missingText, rankPrograms } from '../../src/engine/programs';
import { useAlertStore } from '../../src/store/useAlertStore';
import { useEquipmentSet, useTrainingPrefs } from '../../src/store/useTrainingPrefs';
import type { Exercise } from '../../src/types';

const EVERYTHING = new Set(EQUIPMENT.map(e => e.value));

export default function ExploreRoutinesScreen() {
    const { colors } = useTheme();
    const bottomSpace = useBottomSpace(20);
    const { exercises, routines, loadExercises, loadRoutines, createProgram } = useWorkoutStore();
    const { equipment, level, goal, days, minutes, saved, avoid, cardio, update } = useTrainingPrefs();
    const have = useEquipmentSet();
    const [showEquipment, setShowEquipment] = useState(false);
    const [adapt, setAdapt] = useState(true);
    const [detailExercise, setDetailExercise] = useState<Exercise | null>(null);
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

    useEffect(() => {
        loadExercises();
        loadRoutines();
    }, [loadExercises, loadRoutines]);

    // Best match for this person first.
    const ranked = useMemo(
        () => rankPrograms(PREDEFINED_BUNDLES, exercises, { level, goal, days, minutes, have }),
        [exercises, level, goal, days, minutes, have]
    );
    const filteredBundles = ranked.filter(({ program: t }) => {
        const query = searchQuery.trim().toLowerCase();
        return (selectedType === 'All' || t.type === selectedType)
            && (selectedLevel === 'All' || t.level === selectedLevel || t.level === 'All')
            && [t.name, t.description, t.level, t.type, ...t.muscles].some(text => text.toLowerCase().includes(query));
    });

    const selectedMatch = ranked.find(r => r.program.id === selectedBundle?.id);
    const preview = useMemo(
        () => (selectedBundle ? adaptProgram<Exercise>(selectedBundle, exercises, adapt ? have : EVERYTHING) : null),
        [selectedBundle, exercises, have, adapt]
    );

    // Programs that are cardio already, or only stretching, do not need more at the end.
    const takesCardio = !!selectedBundle && !['Cardio', 'Mobility'].includes(selectedBundle.type);
    const cardioFor = useMemo(() => {
        if (!preview || !takesCardio || cardio === 0) return [];
        const used: number[] = [];
        return preview.routines.map(routine => {
            const lifted = routine.exercises.map(e => e.exercise);
            const block = lifted.some(isCardioBlock) ? null : pickCardio(exercises, { have, minutes: cardio, goal, avoid, lifted, used });
            if (block) used.push(block.exercise.id);
            return block;
        });
    }, [preview, takesCardio, cardio, exercises, have, goal, avoid]);

    const handleApplyBundle = async (bundle: typeof PREDEFINED_BUNDLES[0]) => {
        if (!preview) return;
        if (routines.some(r => r.programId === bundle.id)) {
            useAlertStore.getState().showAlert('Already added', `${bundle.name} is already in your workouts.`);
            return;
        }
        try {
            await createProgram(bundle.id, preview.routines.map((routine, i) => ({
                name: routine.name,
                exercises: [...routine.exercises.map(e => ({
                    exerciseId: e.exercise.id,
                    sets: e.sets,
                    reps: e.reps,
                    // Low-rep strength work stays exact; the rest gets a small range to grow into.
                    repsMax: e.reps > 6 && !isCardioBlock(e.exercise) ? e.reps + 2 : e.reps,
                })), ...(cardioFor[i] ? [{ exerciseId: cardioFor[i]!.exercise.id, sets: 1, reps: cardio, repsMax: cardio }] : [])],
            })));
            setSelectedBundle(null);
            setAddedRoutinesCount(preview.routines.length);
            setShowSuccessModal(true);
            Animated.spring(modalScale, {
                toValue: 1,
                useNativeDriver: true,
                speed: 20,
                bounciness: 10
            }).start();
        } catch (error) {
            console.error(error);
            useAlertStore.getState().showAlert('Could not add', 'Something went wrong while adding this program. Please try again.');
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

                {/* Equipment decides what matches and what gets swapped */}
                <View style={styles.equipment}>
                    <Chip
                        label={equipment.length === EQUIPMENT.length ? 'Equipment: full gym' : equipment.length === 0 ? 'Equipment: none' : `Equipment: ${equipment.length} selected`}
                        icon={showEquipment ? 'chevron-up' : 'options-outline'}
                        selected={false}
                        onPress={() => setShowEquipment(v => !v)}
                    />
                    {showEquipment && <EquipmentPicker value={equipment} onChange={value => update({ equipment: value })} />}
                </View>

                <View style={styles.sectionHeader}>
                    <Text style={[styles.sectionTitle, { color: colors.text.primary }]}>{saved ? 'Best for you first' : 'Ready-made programs'}</Text>
                    <Text style={[styles.sectionSubtitle, { color: colors.text.tertiary }]}>
                        {saved ? `Based on your ${level} level, ${days} days and equipment` : 'Build a plan once and these will be sorted for you'}
                    </Text>
                </View>
                {filteredBundles.length === 0 && (
                    <View style={styles.equipment}><TipBox text="No program matches this search. Try fewer filters." /></View>
                )}

                {/* Bundle Cards */}
                <View style={styles.cardsContainer}>
                    {filteredBundles.map(({ program: bundle, match, reasons, missing }) => (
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
                                    {saved && match >= 55 && (
                                        <View style={[styles.officialBadge, { backgroundColor: colors.tint.accentBg }]}>
                                            <Text style={[styles.officialText, { color: colors.tint.accentText }]}>{match}% match</Text>
                                        </View>
                                    )}
                                </View>

                                <Text style={[styles.hevyDescription, { color: colors.text.secondary }]}>
                                    {bundle.description}
                                </Text>

                                {saved && (reasons.length > 0 || missing.length > 0) && (
                                    <Text style={[styles.why, { color: missing.length > 0 ? colors.tint.orangeText : colors.tint.accentText }]}>
                                        {missing.length > 0 ? `Uses ${missingText(missing)}. We can swap those for you` : reasons.join(' · ')}
                                    </Text>
                                )}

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
                                        <Text style={[styles.statValue, { color: colors.text.primary }]}>{selectedBundle.routines.length} {selectedBundle.routines.length === 1 ? 'day' : 'days'}</Text>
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

                                {/* Swaps for missing equipment */}
                                {!!selectedMatch?.missing.length && (
                                    <View style={[styles.section, { gap: 12 }]}>
                                        <TipBox
                                            text={adapt
                                                ? `${preview?.swapped ?? 0} ${preview?.swapped === 1 ? 'exercise was' : 'exercises were'} swapped, because the original needs ${missingText(selectedMatch.missing)}.${preview?.dropped.length ? ` No replacement for: ${preview.dropped.join(', ')}.` : ''}`
                                                : `The original needs ${missingText(selectedMatch.missing)}, which you have not selected.`}
                                        />
                                        <View style={{ flexDirection: 'row', gap: 8 }}>
                                            <Chip grow label="For my equipment" selected={adapt} onPress={() => setAdapt(true)} />
                                            <Chip grow label="Original" selected={!adapt} onPress={() => setAdapt(false)} />
                                        </View>
                                    </View>
                                )}

                                {takesCardio && (
                                    <View style={[styles.section, { gap: 12 }]}>
                                        <Text style={[styles.detailHeading, { color: colors.text.primary, marginBottom: 0 }]}>Cardio at the end?</Text>
                                        <CardioPicker value={cardio} onChange={value => update({ cardio: value })} />
                                    </View>
                                )}

                                {/* Routine Breakdown */}
                                <View style={styles.section}>
                                    <Text style={[styles.detailHeading, { color: colors.text.primary }]}>Schedule</Text>
                                    <View style={{ gap: 12 }}>
                                        {preview?.routines.map((routine, index) => (
                                            <View key={index} style={[styles.routineCard, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                                                <View style={styles.routineHeader}>
                                                    <View style={[styles.dayBadge, { backgroundColor: colors.tint.accentBg }]}>
                                                        <Text style={[styles.dayText, { color: colors.tint.accentText }]}>Day {index + 1}</Text>
                                                    </View>
                                                    <Text style={[styles.routineName, { color: colors.text.primary }]}>{routine.name}</Text>
                                                    <Text style={{ fontSize: 13, color: colors.text.tertiary }}>{routine.minutes + (cardioFor[index] ? cardio : 0)} min</Text>
                                                </View>
                                                <View style={{ marginTop: 12, gap: 12 }}>
                                                    {routine.exercises.map((item, i) => (
                                                        <TouchableOpacity
                                                            key={i}
                                                            style={[styles.exerciseRow, { backgroundColor: colors.background.elevated }]}
                                                            onPress={() => setDetailExercise(item.exercise)}
                                                            accessibilityRole="button"
                                                            accessibilityLabel={`${item.exercise.name}, tap for how to do it`}
                                                        >
                                                            <ExerciseThumb exercise={item.exercise} size={48} />
                                                            <View style={{ flex: 1 }}>
                                                                <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text.primary, marginBottom: 2 }}>{item.exercise.name}</Text>
                                                                <Text style={{ fontSize: 13, color: colors.text.tertiary }}>{targetText(item.exercise, item.sets, item.reps)}</Text>
                                                                {!!item.replaced && <Text style={{ fontSize: 13, color: colors.tint.blueText }}>Instead of {item.replaced}</Text>}
                                                            </View>
                                                        </TouchableOpacity>
                                                    ))}
                                                    {cardioFor[index] && (
                                                        <TouchableOpacity
                                                            style={[styles.exerciseRow, { backgroundColor: colors.background.elevated }]}
                                                            onPress={() => setDetailExercise(cardioFor[index]!.exercise)}
                                                            accessibilityRole="button"
                                                        >
                                                            <ExerciseThumb exercise={cardioFor[index]!.exercise} size={48} />
                                                            <View style={{ flex: 1 }}>
                                                                <Text style={{ fontSize: 15, fontWeight: '600', color: colors.text.primary, marginBottom: 2 }}>{cardioFor[index]!.exercise.name}</Text>
                                                                <Text style={{ fontSize: 13, color: colors.text.tertiary }}>{cardio} min. {cardioFor[index]!.why}</Text>
                                                            </View>
                                                        </TouchableOpacity>
                                                    )}
                                                </View>
                                            </View>
                                        ))}
                                    </View>
                                </View>
                            </View>
                        </ScrollView>

                        {/* Bottom Action Bar */}
                        <View style={[styles.actionBar, { paddingBottom: bottomSpace, backgroundColor: colors.background.card, borderTopColor: colors.border.primary }]}>
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.actionTitle, { color: colors.text.primary }]}>Add program</Text>
                                <Text style={[styles.actionSubtitle, { color: colors.text.tertiary }]}>{preview?.routines.length ?? 0} workouts</Text>
                            </View>
                            <TouchableOpacity
                                style={[styles.addButton, { backgroundColor: colors.accent.primary }]}
                                onPress={() => handleApplyBundle(selectedBundle)}
                            >
                                <Text style={[styles.addButtonText, { color: colors.text.inverse }]}>Add to library</Text>
                                <Ionicons name="add" size={20} color={colors.text.inverse} />
                            </TouchableOpacity>
                        </View>
                        <ExerciseDetailsModal visible={!!detailExercise} exercise={detailExercise} onClose={() => setDetailExercise(null)} />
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
    equipment: {
        paddingHorizontal: spacing.xl,
        marginBottom: 14,
        gap: 14,
        alignItems: 'flex-start',
    },
    why: {
        fontSize: 13,
        lineHeight: 18,
        fontWeight: '600',
        marginBottom: 12,
    },
    exerciseRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 10,
        borderRadius: 18,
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
