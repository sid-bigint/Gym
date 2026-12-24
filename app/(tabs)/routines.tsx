import React, { useEffect, useState, useRef, useCallback } from 'react';
import { View, Text, FlatList, StyleSheet, TouchableOpacity, Modal, Animated, BackHandler, Pressable } from 'react-native';
import { useWorkoutStart } from '../../src/components/workout/WorkoutPreview';
import { useWorkoutStore } from '../../src/store/useWorkoutStore';
import { useAlertStore } from '../../src/store/useAlertStore';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useTheme } from '../../src/store/useTheme';
import { useScreenPadding } from '../../src/store/useScreenPadding';
import { spacing, fonts, modalTopPadding } from '../../src/constants/theme';
import { PREDEFINED_BUNDLES } from '../../src/data/exploreBundles';
import { isGifUrl } from '../../src/data/exerciseMedia';
import { RoutineCard } from '../../src/components/RoutineCard';
import { ProgramCard } from '../../src/components/ProgramCard';
import { LogPastWorkoutModal } from '../../src/components/routines/LogPastWorkoutModal';
import { TutorialOverlay, TourStepConfig } from '../../src/components/dashboard/TutorialOverlay';
import { TourHighlightWrapper } from '../../src/components/dashboard/TourHighlightWrapper';
import { ContextualTipBanner } from '../../src/components/ContextualTipBanner';
import AsyncStorage from '@react-native-async-storage/async-storage';

type CreateAction = {
    action: string;
    label: string;
    hint: string;
    icon: React.ComponentProps<typeof Ionicons>['name'];
    tint: 'purple' | 'orange' | 'blue' | 'accent';
};

const CREATE_ACTIONS: CreateAction[] = [
    { action: 'ai', label: 'AI generate', hint: 'Build a personalized plan', icon: 'sparkles', tint: 'purple' },
    { action: 'explore', label: 'Explore', hint: 'Browse ready-made programs', icon: 'compass', tint: 'orange' },
    { action: 'custom', label: 'Custom', hint: 'Create your own workout', icon: 'create', tint: 'blue' },
    /* HIDING IMPORT FEATURE FOR NOW
    { action: 'import', label: 'Import bulk', hint: 'Add routines from text', icon: 'document-text', tint: 'orange' },
    */
    { action: 'log', label: 'Log past', hint: 'Record a workout you already did', icon: 'calendar', tint: 'accent' },
];

export default function RoutinesScreen() {
    const { start, preview } = useWorkoutStart();
    const { routines, routineAnalytics, loadRoutines, isLoading, startWorkout, activeWorkout, deleteRoutine, togglePinRoutine } = useWorkoutStore();
    const { colors } = useTheme();
    const { contentTop } = useScreenPadding();
    const [deleteId, setDeleteId] = useState<number | null>(null);
    const [deleteProgramId, setDeleteProgramId] = useState<string | null>(null);
    const [selectedProgram, setSelectedProgram] = useState<{ id: string, name: string, routines: any[], bundle?: any } | null>(null);
    const [selectedRoutineIds, setSelectedRoutineIds] = useState<Set<number>>(new Set());
    const [showPastLogModal, setShowPastLogModal] = useState(false);
    const [fabOpen, setFabOpen] = useState(false);
    const fabOpenAnim = useRef(new Animated.Value(0)).current;
    const [greeting, setGreeting] = useState('');
    const scrollRef = useRef<any>(null);

    // ─── Tutorial State ───
    const [isTourVisible, setIsTourVisible] = useState(false);
    const [tourStep, setTourStep] = useState(1);

    const ROUTINES_TOUR_STEPS: TourStepConfig[] = [
        {
            title: 'Workouts overview',
            description: 'This is where all your workout routines live. The badge at the top shows how many you have.',
            icon: 'barbell',
        },
        {
            title: 'Quick stats',
            description: 'See how many routines you\'ve completed and how many you have in total at a glance.',
            icon: 'stats-chart',
        },
        {
            title: 'Quick start',
            description: 'Tap this banner to instantly begin a freestyle workout without picking a routine.',
            icon: 'flash',
        },
        {
            title: 'Your routine cards',
            description: 'Each card is a workout routine. Tap to start, long-press to select multiple, swipe to pin or delete.',
            icon: 'list',
        },
        {
            title: 'Create a workout',
            description: 'Tap the + button at the top right to open a menu with several ways to create a workout.',
            icon: 'add-circle',
        },
        {
            title: 'AI and custom workouts',
            description: 'Use the AI generator to instantly build a personalized plan, or create your own custom workout from scratch.',
            icon: 'hardware-chip',
            placement: 'top',
        },
        {
            title: 'Log past workouts',
            description: 'Forgot to track a workout? You can easily log a past session here to keep your progress history accurate.',
            icon: 'time',
            placement: 'top',
        },
    ];

    useEffect(() => {
        const checkTour = async () => {
            try {
                const seen = await AsyncStorage.getItem('@has_seen_routines_tour_v1');
                if (!seen) {
                    setTimeout(() => {
                        setIsTourVisible(true);
                        setTourStep(1);
                    }, 800);
                }
            } catch (e) {
                console.error(e);
            }
        };
        checkTour();
    }, []);

    const handleTourStepChange = (nextStep: number) => {
        setTourStep(nextStep);
        const scrollTargets = [0, 0, 50, 200, 0, 0, 0];
        const targetY = scrollTargets[nextStep - 1] || 0;
        scrollRef.current?.scrollTo?.({ y: targetY, animated: true });
        scrollRef.current?.getNode?.()?.scrollTo?.({ y: targetY, animated: true });

        // Step 5 points at the closed "+" in the header; the menu itself opens from step 6.
        if (nextStep >= 6) {
            setFabOpen(true);
        } else {
            setFabOpen(false);
        }
    };

    const finishTour = async () => {
        setIsTourVisible(false);
        setFabOpen(false);
        await AsyncStorage.setItem('@has_seen_routines_tour_v1', 'true');
    };

    useEffect(() => {
        const hour = new Date().getHours();
        if (hour < 12) setGreeting('Good morning ☀️');
        else if (hour < 18) setGreeting('Good afternoon 🌤️');
        else setGreeting('Good evening 🌙');
    }, []);

    // Slide the create sheet in whenever it opens
    useEffect(() => {
        if (fabOpen) {
            Animated.timing(fabOpenAnim, { toValue: 1, duration: 200, useNativeDriver: true }).start();
        } else {
            fabOpenAnim.setValue(0);
        }
    }, [fabOpen]);

    // Android back closes the create sheet first
    useFocusEffect(useCallback(() => {
        if (!fabOpen) return;
        const sub = BackHandler.addEventListener('hardwareBackPress', () => {
            setFabOpen(false);
            return true;
        });
        return () => sub.remove();
    }, [fabOpen]));

    const isSelectionMode = selectedRoutineIds.size > 0;

    const toggleSelection = useCallback((id: number) => {
        const newSet = new Set(selectedRoutineIds);
        if (newSet.has(id)) {
            newSet.delete(id);
        } else {
            newSet.add(id);
        }
        setSelectedRoutineIds(newSet);
    }, [selectedRoutineIds]);

    const handleBulkDelete = useCallback(async () => {
        if (selectedRoutineIds.size === 0) return;

        useAlertStore.getState().showAlert(
            "Delete Workouts",
            `Are you sure you want to delete ${selectedRoutineIds.size} workout(s)?`,
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        for (const id of Array.from(selectedRoutineIds)) {
                            await deleteRoutine(id);
                        }
                        setSelectedRoutineIds(new Set());
                    }
                }
            ]
        );
    }, [selectedRoutineIds, deleteRoutine]);

    // Group routines by program
    const displayedItems = React.useMemo(() => {
        const groups: Record<string, any[]> = {};
        const standaloneRoutines: any[] = [];

        routines.forEach(r => {
            if (r.programId) {
                if (!groups[r.programId]) groups[r.programId] = [];
                groups[r.programId].push(r);
            } else {
                standaloneRoutines.push(r);
            }
        });

        const result: any[] = [];
        const usedImages = new Set<string>();

        const pinned = standaloneRoutines.filter(r => r.isPinned).sort((a, b) => (a.orderIndex || 0) - (b.orderIndex || 0));
        if (pinned.length > 0) {
            result.push({ type: 'section_header', title: 'Pinned', icon: 'pin' });
            pinned.forEach(r => result.push({ type: 'routine', data: r }));
        }

        const uncategorized = standaloneRoutines.filter(r => !r.isPinned).sort((a, b) => (a.orderIndex || 0) - (b.orderIndex || 0));
        if (uncategorized.length > 0) {
            result.push({ type: 'section_header', title: 'All routines', icon: 'fitness' });
            uncategorized.forEach(r => result.push({ type: 'routine', data: r }));
        }

        // Newest first, so a plan you just saved is easy to find.
        const programKeys = Object.keys(groups).sort((a, b) => Math.max(...groups[b].map(r => r.id)) - Math.max(...groups[a].map(r => r.id)));
        if (programKeys.length > 0) {
            result.push({ type: 'section_header', title: 'Programs', icon: 'albums' });
        }

        programKeys.forEach(pid => {
            const bundle = PREDEFINED_BUNDLES.find((b: any) => b.id === pid);
            let name = 'Unknown Program';
            let programBundle = bundle;

            if (pid.startsWith('ai|') || pid.startsWith('ai-')) {
                if (pid.startsWith('ai|')) {
                    const parts = pid.split('|');
                    name = parts[1] || 'AI Workout Plan';
                } else {
                    name = 'AI Generated Plan';
                }

                if (!programBundle) {
                    const charSum = pid.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
                    const hue = charSum % 360;
                    let selectedImage = null;
                    const allImages: string[] = [];

                    try {
                        const programRoutines = groups[pid] || [];
                        programRoutines.forEach(routine => {
                            if (routine.exercises) {
                                routine.exercises.forEach((re: any) => {
                                    if (re.exercise?.images?.length > 0) {
                                        re.exercise.images.forEach((img: string) => {
                                            if (typeof img === 'string' && img.length > 0 && !isGifUrl(img)) {
                                                allImages.push(img);
                                            }
                                        });
                                    }
                                });
                            }
                        });

                        if (allImages.length > 0) {
                            const unusedImages = allImages.filter(img => !usedImages.has(img));
                            const pool = unusedImages.length > 0 ? unusedImages : allImages;
                            const index = charSum % pool.length;
                            selectedImage = pool[index];
                            usedImages.add(selectedImage);
                        }
                    } catch (e) { }

                    programBundle = {
                        id: pid,
                        name: name,
                        description: 'Custom AI Plan',
                        gradient: [
                            `hsl(${hue}, 70%, 45%)`,
                            `hsl(${(hue + 45) % 360}, 75%, 35%)`
                        ],
                        image: selectedImage
                    } as any;
                }
            } else {
                name = bundle ? bundle.name : 'Unknown Program';
            }

            result.push({
                type: 'program',
                id: pid,
                name: name,
                routines: groups[pid],
                bundle: programBundle
            });
        });

        return result;
    }, [routines]);

    useFocusEffect(useCallback(() => {
        loadRoutines();
        setFabOpen(false);
    }, []));

    const handleStartWorkout = useCallback(async (routineId: number | null) => {
        if (activeWorkout) {
            useAlertStore.getState().showAlert(
                "Workout in Progress",
                "You already have an active workout.",
                [
                    { text: "OK", style: "cancel" },
                    { text: "Go to Active", onPress: () => router.push('/workout/active') }
                ]
            );
            return;
        }

        const routine = routines.find(r => r.id === routineId);
        if (routine) {
            setSelectedProgram(null);
            start(routine);
            return;
        }

        try {
            await startWorkout(routineId);
            setSelectedProgram(null);
            router.push('/workout/active');
        } catch (e) {
            useAlertStore.getState().showAlert("Error", "Failed to start workout");
        }
    }, [activeWorkout, startWorkout, routines, start]);

    const handleConfirmDeleteProgram = useCallback(async () => {
        if (!deleteProgramId) return;
        const programRoutines = routines.filter(r => r.programId === deleteProgramId);
        for (const r of programRoutines) {
            await deleteRoutine(r.id);
        }
        setDeleteProgramId(null);
        setSelectedProgram(null);
    }, [deleteProgramId, routines, deleteRoutine]);

    const confirmDelete = useCallback(async () => {
        if (deleteId) {
            await deleteRoutine(deleteId);
            setDeleteId(null);
        }
    }, [deleteId, deleteRoutine]);

    const handleFabAction = useCallback((action: string) => {
        setFabOpen(false);
        setTimeout(() => {
            switch (action) {
                case 'ai':
                    router.push('/programs/generate');
                    break;
                case 'explore':
                    router.push('/programs/explore');
                    break;
                case 'custom':
                    router.push('/programs/create');
                    break;
                case 'import':
                    router.push('/routines/import');
                    break;
                case 'log':
                    setShowPastLogModal(true);
                    break;
            }
        }, 100);
    }, []);

    // The most recently performed standalone routine gets the highlighted card
    const featuredRoutineId = React.useMemo(() => {
        let id: number | null = null;
        let latest = 0;
        routines.forEach(r => {
            const last = routineAnalytics[r.name]?.lastPerformed;
            if (r.programId || !last) return;
            const time = new Date(last).getTime();
            if (time > latest) {
                latest = time;
                id = r.id;
            }
        });
        return id;
    }, [routines, routineAnalytics]);

    const renderItem = useCallback(({ item }: { item: any }) => {
        if (item.type === 'section_header') {
            return (
                <View style={styles.sectionHeaderContainer}>
                    <Text style={[styles.sectionTitle, { color: colors.text.primary }]}>{item.title}</Text>
                </View>
            );
        }

        if (item.type === 'program') {
            return (
                <View style={styles.listContainer}>
                    <ProgramCard
                        item={item}
                        onSelect={setSelectedProgram}
                        onDelete={setDeleteProgramId}
                    />
                </View>
            );
        }
        return (
            <View style={styles.listContainer}>
                <RoutineCard
                    item={item.data}
                    featured={item.data.id === featuredRoutineId}
                    analytics={routineAnalytics[item.data.name]}
                    isSelectable={true}
                    isSelectionMode={isSelectionMode}
                    isSelected={selectedRoutineIds.has(item.data.id)}
                    onToggleSelection={toggleSelection}
                    onDelete={setDeleteId}
                    onPin={togglePinRoutine}
                    onStartWorkout={handleStartWorkout}
                />
            </View>
        );
    }, [colors, routineAnalytics, featuredRoutineId, isSelectionMode, selectedRoutineIds, toggleSelection, handleStartWorkout, togglePinRoutine]);

    const modalRoutines = React.useMemo(() => {
        if (!selectedProgram) return [];
        return routines.filter(r => r.programId === selectedProgram.id);
    }, [routines, selectedProgram]);

    const createTints = {
        purple: { bg: colors.tint.purpleBg, text: colors.tint.purpleText },
        orange: { bg: colors.tint.orangeBg, text: colors.tint.orangeText },
        blue: { bg: colors.tint.blueBg, text: colors.tint.blueText },
        accent: { bg: colors.tint.accentBg, text: colors.tint.accentText },
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background.primary }]}>
            {preview}
            {/* Header */}
            <TourHighlightWrapper isActive={isTourVisible && tourStep === 1} borderRadius={24}>
                <View style={[styles.header, { paddingTop: contentTop }]}>
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.greeting, { color: colors.text.tertiary }]}>{greeting}</Text>
                        <Text style={[styles.title, { color: colors.text.primary }]}>Workouts</Text>
                    </View>
                    <View style={styles.headerActions}>
                        <View style={[styles.statBadge, { backgroundColor: colors.tint.accentBg }]}>
                            <Ionicons name="barbell-outline" size={16} color={colors.tint.accentText} />
                            <Text style={[styles.statText, { color: colors.tint.accentText }]}>{routines.length}</Text>
                        </View>
                        {!isSelectionMode && (
                            <TourHighlightWrapper isActive={isTourVisible && tourStep === 5} borderRadius={23}>
                                <TouchableOpacity
                                    style={[styles.createButton, { backgroundColor: colors.accent.primary }]}
                                    onPress={() => setFabOpen(!fabOpen)}
                                    activeOpacity={0.8}
                                    accessibilityRole="button"
                                    accessibilityLabel="Create workout"
                                >
                                    <Ionicons name="add" size={28} color={colors.text.inverse} />
                                </TouchableOpacity>
                            </TourHighlightWrapper>
                        )}
                    </View>
                </View>
            </TourHighlightWrapper>

            {/* Contextual tip: shown once when user has routines */}
            {routines.length > 0 && (
                <ContextualTipBanner
                    tipKey="routines_longpress"
                    message="Long-press any routine to select multiple and bulk delete"
                    icon="hand-left-outline"
                />
            )}

            {/* Main Content */}
            <FlatList
                ref={scrollRef}
                data={isSelectionMode ? displayedItems.filter(item => item.type === 'routine' || item.type === 'program') : displayedItems}
                keyExtractor={(item: any, index: number) => `select-${item.type}-${item.data?.id || item.id || index}`}
                renderItem={renderItem}
                showsVerticalScrollIndicator={false}
                contentContainerStyle={styles.scrollContent}
                initialNumToRender={8}
                maxToRenderPerBatch={8}
                windowSize={5}
                removeClippedSubviews={true}
                ListHeaderComponent={
                    <>
                        {/* Quick Stats Row */}
                        {!isSelectionMode && routines.length > 0 && (
                            <TourHighlightWrapper isActive={isTourVisible && tourStep === 2} borderRadius={22}>
                                <View style={styles.statsRow}>
                                    <View style={[styles.statCard, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                                        <View style={[styles.iconTile, { backgroundColor: colors.tint.blueBg }]}>
                                            <Ionicons name="calendar-outline" size={20} color={colors.tint.blueText} />
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            <Text style={[styles.statValue, { color: colors.text.primary }]}>
                                                {routines.filter(r => routineAnalytics[r.name]?.lastPerformed).length}
                                            </Text>
                                            <Text style={[styles.statLabel, { color: colors.text.tertiary }]}>Completed</Text>
                                        </View>
                                    </View>
                                    <View style={[styles.statCard, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                                        <View style={[styles.iconTile, { backgroundColor: colors.tint.purpleBg }]}>
                                            <Ionicons name="flame-outline" size={20} color={colors.tint.purpleText} />
                                        </View>
                                        <View style={{ flex: 1 }}>
                                            <Text style={[styles.statValue, { color: colors.text.primary }]}>
                                                {routines.length}
                                            </Text>
                                            <Text style={[styles.statLabel, { color: colors.text.tertiary }]}>Total routines</Text>
                                        </View>
                                    </View>
                                </View>
                            </TourHighlightWrapper>
                        )}

                        {/* Empty State */}
                        {!isSelectionMode && routines.length === 0 && (
                            <View style={[styles.emptyState, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                                <View style={[styles.emptyStateIcon, { backgroundColor: colors.tint.accentBg }]}>
                                    <Ionicons name="fitness" size={36} color={colors.tint.accentText} />
                                </View>
                                <Text style={[styles.emptyStateTitle, { color: colors.text.primary }]}>No workouts yet</Text>
                                <Text style={[styles.emptyStateSubtitle, { color: colors.text.tertiary }]}>
                                    Create your first workout to start tracking
                                </Text>
                                <View style={styles.emptyStateActions}>
                                    <TouchableOpacity
                                        style={[styles.emptyStateButton, { backgroundColor: colors.accent.primary }]}
                                        onPress={() => router.push('/programs/generate')}
                                    >
                                        <Ionicons name="sparkles" size={18} color={colors.text.inverse} />
                                        <Text style={[styles.emptyStateButtonText, { color: colors.text.inverse }]}>AI generate</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity
                                        style={[styles.emptyStateButton, { backgroundColor: colors.background.elevated }]}
                                        onPress={() => router.push('/programs/create')}
                                    >
                                        <Ionicons name="create" size={18} color={colors.tint.accentText} />
                                        <Text style={[styles.emptyStateButtonText, { color: colors.tint.accentText }]}>Custom</Text>
                                    </TouchableOpacity>
                                </View>
                            </View>
                        )}

                        {/* Quick Start Banner - Enhanced */}
                        {!isSelectionMode && routines.length > 0 && (
                            <TourHighlightWrapper isActive={isTourVisible && tourStep === 3} borderRadius={22}>
                                <TouchableOpacity
                                    style={{
                                        flexDirection: 'row',
                                        alignItems: 'center',
                                        gap: 12,
                                        marginHorizontal: spacing.xl,
                                        padding: 14,
                                        borderRadius: 22,
                                        borderWidth: 1,
                                        backgroundColor: colors.background.card,
                                        borderColor: colors.border.primary,
                                        opacity: activeWorkout ? 0.5 : 1,
                                    }}
                                    onPress={() => handleStartWorkout(null)}
                                    disabled={!!activeWorkout}
                                    activeOpacity={0.8}
                                >
                                    <View style={{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.tint.orangeBg }}>
                                        <Ionicons name="flash" size={22} color={colors.tint.orangeText} />
                                    </View>
                                    <View style={{ flex: 1 }}>
                                        <Text style={{ fontSize: 16, fontWeight: '600', color: colors.text.primary }}>Quick start</Text>
                                        <Text style={{ fontSize: 13, color: colors.text.tertiary }}>
                                            {activeWorkout ? 'Workout in progress' : 'Begin an empty session'}
                                        </Text>
                                    </View>
                                    <Ionicons name="chevron-forward" size={20} color={colors.text.tertiary} />
                                </TouchableOpacity>
                            </TourHighlightWrapper>
                        )}
                    </>
                }
            />

            {/* Create sheet. Rendered in the screen, not in a Modal, so the tutorial card stays on top of it. */}
            {fabOpen && !isSelectionMode && (
                <View style={styles.createLayer}>
                    <Animated.View style={[StyleSheet.absoluteFill, { opacity: fabOpenAnim }]}>
                        <Pressable
                            style={styles.createBackdrop}
                            onPress={() => setFabOpen(false)}
                            accessibilityRole="button"
                            accessibilityLabel="Close create menu"
                        />
                    </Animated.View>
                    <Animated.View
                        style={[
                            styles.createSheet,
                            {
                                backgroundColor: colors.background.card,
                                borderColor: colors.border.primary,
                                transform: [{ translateY: fabOpenAnim.interpolate({ inputRange: [0, 1], outputRange: [400, 0] }) }],
                            },
                        ]}
                    >
                        <Text style={[styles.createTitle, { color: colors.text.primary }]}>Create workout</Text>
                        {CREATE_ACTIONS.map(({ action, label, hint, icon, tint }) => (
                            <TouchableOpacity
                                key={action}
                                style={styles.createRow}
                                onPress={() => handleFabAction(action)}
                                activeOpacity={0.7}
                                accessibilityRole="button"
                            >
                                <View style={[styles.iconTile, { backgroundColor: createTints[tint].bg }]}>
                                    <Ionicons name={icon} size={20} color={createTints[tint].text} />
                                </View>
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.createLabel, { color: colors.text.primary }]}>{label}</Text>
                                    <Text style={[styles.createHint, { color: colors.text.tertiary }]}>{hint}</Text>
                                </View>
                                <Ionicons name="chevron-forward" size={20} color={colors.text.tertiary} />
                            </TouchableOpacity>
                        ))}
                    </Animated.View>
                </View>
            )}

            {/* Program details */}
            <Modal
                visible={!!selectedProgram}
                animationType="slide"
                presentationStyle="pageSheet"
                onRequestClose={() => {
                    if (isSelectionMode) {
                        setSelectedRoutineIds(new Set());
                    } else {
                        setSelectedProgram(null);
                    }
                }}
            >
                <View style={[styles.programModalContainer, { backgroundColor: colors.background.primary }]}>
                    <View style={[styles.modalHeader, { borderBottomColor: colors.border.primary }]}>
                        {isSelectionMode ? (
                            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                                <TouchableOpacity
                                    style={[styles.selectionButton, { backgroundColor: colors.background.elevated, borderColor: colors.border.primary }]}
                                    onPress={() => setSelectedRoutineIds(new Set())}
                                >
                                    <Text style={[styles.selectionButtonText, { color: colors.text.primary }]}>Cancel</Text>
                                </TouchableOpacity>
                                <Text style={[styles.selectionTitle, { color: colors.text.primary }]}>
                                    {selectedRoutineIds.size} selected
                                </Text>
                                <TouchableOpacity
                                    style={[styles.selectionButton, { backgroundColor: colors.tint.redBg, borderColor: colors.tint.redBorder }]}
                                    onPress={handleBulkDelete}
                                >
                                    <Ionicons name="trash" size={16} color={colors.tint.redText} />
                                    <Text style={[styles.selectionButtonText, { color: colors.tint.redText }]}>Delete</Text>
                                </TouchableOpacity>
                            </View>
                        ) : (
                            <>
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.modalTitle, { color: colors.text.primary }]}>
                                        {selectedProgram?.name}
                                    </Text>
                                    <Text style={[styles.modalSubtitle, { color: colors.text.tertiary }]}>
                                        {modalRoutines.length} workouts
                                    </Text>
                                </View>
                                <TouchableOpacity
                                    style={[styles.closeButton, { backgroundColor: colors.background.elevated }]}
                                    onPress={() => setSelectedProgram(null)}
                                    accessibilityRole="button"
                                    accessibilityLabel="Close program"
                                >
                                    <Ionicons name="close" size={22} color={colors.text.primary} />
                                </TouchableOpacity>
                            </>
                        )}
                    </View>

                    <FlatList
                        data={modalRoutines}
                        keyExtractor={(routine) => routine.id.toString()}
                        contentContainerStyle={{ padding: 20 }}
                        initialNumToRender={5}
                        maxToRenderPerBatch={5}
                        windowSize={3}
                        removeClippedSubviews={true}
                        renderItem={({ item: routine }) => (
                            <RoutineCard
                                item={routine}
                                analytics={routineAnalytics[routine.name]}
                                isSelectable={true}
                                isSelectionMode={isSelectionMode}
                                isSelected={selectedRoutineIds.has(routine.id)}
                                onToggleSelection={toggleSelection}
                                onDelete={setDeleteId}
                                onPin={togglePinRoutine}
                                onStartWorkout={handleStartWorkout}
                            />
                        )}
                    />
                </View>
            </Modal>

            <Modal
                visible={!!deleteId}
                animationType="fade"
                transparent={true}
                onRequestClose={() => setDeleteId(null)}
            >
                <View style={styles.modalOverlay}>
                    <View style={[styles.confirmModal, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                        <View style={[styles.confirmIcon, { backgroundColor: colors.tint.redBg }]}>
                            <Ionicons name="trash-outline" size={22} color={colors.tint.redText} />
                        </View>
                        <Text style={[styles.confirmTitle, { color: colors.text.primary }]}>Delete routine?</Text>
                        <Text style={[styles.confirmText, { color: colors.text.secondary }]}>
                            This action cannot be undone.
                        </Text>
                        <View style={styles.confirmButtons}>
                            <TouchableOpacity
                                style={[styles.confirmButton, { backgroundColor: colors.background.elevated, borderColor: colors.border.primary }]}
                                onPress={() => setDeleteId(null)}
                            >
                                <Text style={[styles.confirmButtonText, { color: colors.text.primary }]}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.confirmButton, { backgroundColor: colors.tint.redBg, borderColor: colors.tint.redBorder }]}
                                onPress={confirmDelete}
                            >
                                <Text style={[styles.confirmButtonText, { color: colors.tint.redText }]}>Delete</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            <Modal
                visible={!!deleteProgramId}
                animationType="fade"
                transparent={true}
                onRequestClose={() => setDeleteProgramId(null)}
            >
                <View style={styles.modalOverlay}>
                    <View style={[styles.confirmModal, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                        <View style={[styles.confirmIcon, { backgroundColor: colors.tint.redBg }]}>
                            <Ionicons name="trash-outline" size={22} color={colors.tint.redText} />
                        </View>
                        <Text style={[styles.confirmTitle, { color: colors.text.primary }]}>Delete program?</Text>
                        <Text style={[styles.confirmText, { color: colors.text.secondary }]}>
                            All workouts in this program will be removed.
                        </Text>
                        <View style={styles.confirmButtons}>
                            <TouchableOpacity
                                style={[styles.confirmButton, { backgroundColor: colors.background.elevated, borderColor: colors.border.primary }]}
                                onPress={() => setDeleteProgramId(null)}
                            >
                                <Text style={[styles.confirmButtonText, { color: colors.text.primary }]}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.confirmButton, { backgroundColor: colors.tint.redBg, borderColor: colors.tint.redBorder }]}
                                onPress={handleConfirmDeleteProgram}
                            >
                                <Text style={[styles.confirmButtonText, { color: colors.tint.redText }]}>Delete program</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            <LogPastWorkoutModal
                visible={showPastLogModal}
                onClose={() => {
                    setShowPastLogModal(false);
                    loadRoutines();
                }}
            />

            {/* Routines Tutorial Overlay */}
            <TutorialOverlay
                isVisible={isTourVisible}
                step={tourStep}
                steps={ROUTINES_TOUR_STEPS}
                onStepChange={handleTourStepChange}
                onFinish={finishTour}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-end',
        paddingHorizontal: spacing.xl,
        paddingBottom: spacing.lg,
    },
    greeting: {
        fontSize: 14,
        marginBottom: 2,
    },
    title: {
        fontFamily: fonts.heading,
        fontSize: 30,
        lineHeight: 36,
    },
    headerActions: {
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: 46,
        gap: 12,
    },
    statBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 12,
        paddingVertical: 6,
        borderRadius: 20,
        gap: 6,
    },
    statText: {
        fontSize: 14,
        fontWeight: '600',
    },
    createButton: {
        width: 46,
        height: 46,
        borderRadius: 23,
        alignItems: 'center',
        justifyContent: 'center',
    },
    scrollContent: {
        paddingBottom: 40,
    },
    iconTile: {
        width: 44,
        height: 44,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    statsRow: {
        flexDirection: 'row',
        paddingHorizontal: spacing.xl,
        gap: spacing.md,
        marginBottom: spacing.md,
    },
    statCard: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        padding: 12,
        borderRadius: 22,
        borderWidth: 1,
    },
    statValue: {
        fontFamily: fonts.heading,
        fontSize: 22,
        lineHeight: 26,
    },
    statLabel: {
        fontSize: 12,
    },
    sectionHeaderContainer: {
        paddingHorizontal: spacing.xl,
        marginTop: spacing.xl,
        marginBottom: spacing.md,
    },
    sectionTitle: {
        fontFamily: fonts.heading,
        fontSize: 18,
    },
    listContainer: {
        paddingHorizontal: spacing.xl,
    },
    emptyState: {
        marginHorizontal: spacing.xl,
        padding: spacing.xl,
        borderRadius: 26,
        borderWidth: 1,
        alignItems: 'center',
    },
    emptyStateIcon: {
        width: 72,
        height: 72,
        borderRadius: 24,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: spacing.lg,
    },
    emptyStateTitle: {
        fontFamily: fonts.heading,
        fontSize: 20,
        marginBottom: spacing.xs,
    },
    emptyStateSubtitle: {
        fontSize: 14,
        textAlign: 'center',
        marginBottom: spacing.xl,
    },
    emptyStateActions: {
        flexDirection: 'row',
        gap: spacing.md,
    },
    emptyStateButton: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        height: 48,
        borderRadius: 24,
        gap: 8,
    },
    emptyStateButtonText: {
        fontSize: 15,
        fontWeight: '700',
    },
    createLayer: {
        ...StyleSheet.absoluteFillObject,
        zIndex: 100,
        elevation: 100,
        justifyContent: 'flex-end',
        overflow: 'hidden',
    },
    createBackdrop: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)',
    },
    createSheet: {
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        borderWidth: 1,
        borderBottomWidth: 0,
        paddingHorizontal: spacing.xl,
        paddingTop: spacing.xl,
        paddingBottom: spacing.md,
    },
    createTitle: {
        fontFamily: fonts.heading,
        fontSize: 20,
        marginBottom: spacing.sm,
    },
    createRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 10,
    },
    createLabel: {
        fontSize: 16,
        fontWeight: '600',
    },
    createHint: {
        fontSize: 13,
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: spacing.xl,
    },
    confirmModal: {
        width: '100%',
        padding: spacing.xl,
        borderRadius: 26,
        borderWidth: 1,
        alignItems: 'center',
    },
    confirmIcon: {
        width: 44,
        height: 44,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: spacing.md,
    },
    confirmTitle: {
        fontFamily: fonts.heading,
        fontSize: 20,
        marginBottom: spacing.sm,
    },
    confirmText: {
        fontSize: 14,
        textAlign: 'center',
        marginBottom: spacing.xl,
        lineHeight: 20,
    },
    confirmButtons: {
        flexDirection: 'row',
        gap: spacing.md,
        width: '100%',
    },
    confirmButton: {
        flex: 1,
        height: 48,
        borderRadius: 24,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    confirmButtonText: {
        fontSize: 15,
        fontWeight: '700',
    },
    programModalContainer: {
        flex: 1,
    },
    modalHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: 12,
        paddingHorizontal: spacing.xl,
        paddingTop: modalTopPadding,
        paddingBottom: spacing.lg,
        borderBottomWidth: 1,
    },
    modalTitle: {
        fontFamily: fonts.heading,
        fontSize: 22,
    },
    modalSubtitle: {
        fontSize: 14,
        marginTop: 2,
    },
    closeButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
    },
    selectionTitle: {
        fontFamily: fonts.heading,
        fontSize: 18,
    },
    selectionButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        height: 44,
        paddingHorizontal: 16,
        borderRadius: 22,
        borderWidth: 1,
    },
    selectionButtonText: {
        fontSize: 14,
        fontWeight: '600',
    },
});
