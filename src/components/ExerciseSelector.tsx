import { useBottomSpace } from '../hooks/useBottomSpace';
import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Animated,
    FlatList,
    LayoutAnimation,
    Platform,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
    ScrollView,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../store/useTheme';
import { Exercise } from '../types';
import { fonts, spacing, borderRadius, modalTopPadding } from '../constants/theme';
import { Button } from './Button';
import { canDo, EQUIPMENT } from '../engine/equipment';
import { profileOf } from '../engine/profile';
import { searchExercises } from '../engine/search';
import { suggestNext } from '../engine/session';
import { useTrainingHistory } from '../services/trainingHistory';
import { useSuggestable } from '../hooks/useSuggestable';
import { maxLevelFor, useEquipmentSet, useTrainingPrefs } from '../store/useTrainingPrefs';
import { useWorkoutStore } from '../store/useWorkoutStore';
import { SuggestionList } from './workout/parts';
import { CreateExerciseModal } from './CreateExerciseModal';
import { ExerciseDetailsModal } from './ExerciseDetailsModal';

const CATEGORIES = ["All", "Chest", "Back", "Legs", "Shoulders", "Arms", "Core", "Cardio/Full Body"];
// Equipment groups (the exercise `type` field). "Other" covers balls, rollers, ropes, etc.
const TYPES = ["All", "Bodyweight", "Dumbbell", "Barbell", "Machine", "Cable", "Kettlebell", "Band", "Other"];

// Shown first, in this order, before the user searches or filters. Names come from
// src/data/exerciseData.json and are matched case-insensitively.
const POPULAR_EXERCISES = [
    "Barbell Bench Press",
    "Dumbbell Bench Press",
    "Barbell Incline Bench Press",
    "Dumbbell Fly",
    "Push-Up",
    "Chest Dip",
    "Pull-Up",
    "Cable Pulldown",
    "Cable Seated Row",
    "Barbell Bent Over Row",
    "Dumbbell One Arm Bent-Over Row",
    "Barbell Full Squat",
    "Barbell Deadlift",
    "Barbell Romanian Deadlift",
    "Sled 45° Leg Press",
    "Lever Leg Extension",
    "Lever Lying Leg Curl",
    "Dumbbell Lunge",
    "Barbell Glute Bridge",
    "Lever Standing Calf Raise",
    "Dumbbell Seated Shoulder Press",
    "Barbell Seated Overhead Press",
    "Dumbbell Lateral Raise",
    "Dumbbell Rear Fly",
    "Barbell Curl",
    "Dumbbell Hammer Curl",
    "Cable Pushdown",
    "Triceps Dip",
    "Weighted Front Plank",
    "Crunch Floor",
    "Hanging Leg Raise",
    "Mountain Climber",
];

interface ExerciseSelectorProps {
    onClose: () => void;
    onSelect: (exercises: Exercise[]) => void;
    initialSelected?: number[];
    multiSelect?: boolean;
    buttonLabel?: string;
    onExerciseLongPress?: (ex: Exercise) => void;
    /** Exercises already in the workout: hidden from the list, but the suggestions build on them. */
    alreadyIn?: number[];
}

const NONE: number[] = [];

interface ExerciseRowProps {
    item: Exercise;
    isSelected: boolean;
    colors: any;
    styles: ReturnType<typeof createStyles>;
    onToggle: (ex: Exercise) => void;
    onDetails: (ex: Exercise) => void;
    onDelete: (ex: Exercise) => void;
}

const ExerciseRow = React.memo(({ item, isSelected, colors, styles, onToggle, onDetails, onDelete }: ExerciseRowProps) => (
    <TouchableOpacity
        activeOpacity={0.85}
        onPress={() => onToggle(item)}
        onLongPress={() => onDetails(item)}
        delayLongPress={300}
        accessibilityState={{ selected: isSelected }}
        style={[styles.exerciseRow, isSelected && styles.exerciseRowSelected]}
    >
        <TouchableOpacity
            activeOpacity={0.8}
            onPress={() => onDetails(item)}
            accessibilityRole="button"
            accessibilityLabel={`Details for ${item.name}`}
        >
            {item.images?.length ? (
                <View style={[styles.thumbTile, styles.thumbTilePhoto]}>
                    <Image
                        source={{ uri: item.images[0] }}
                        recyclingKey={item.images[0]}
                        style={styles.thumbnail}
                        contentFit="contain"
                        transition={120}
                    />
                </View>
            ) : (
                <View style={[styles.thumbTile, { backgroundColor: colors.tint.blueBg }]}>
                    <Ionicons name="barbell-outline" size={24} color={colors.tint.blueText} />
                </View>
            )}
        </TouchableOpacity>

        <View style={styles.exerciseInfo}>
            <Text style={[styles.exerciseName, isSelected && { color: colors.tint.accentText }]} numberOfLines={2}>
                {item.name}
            </Text>
            <Text style={styles.metaText} numberOfLines={1}>
                {[item.muscleGroup, item.type, item.target].filter(Boolean).join(' · ')}
            </Text>
        </View>

        {item.isCustom && (
            <TouchableOpacity
                onPress={() => onDelete(item)}
                style={styles.iconButton}
                hitSlop={{ top: 6, bottom: 6, left: 6, right: 0 }}
                accessibilityRole="button"
                accessibilityLabel={`Delete ${item.name}`}
            >
                <Ionicons name="trash-outline" size={18} color={colors.tint.redText} />
            </TouchableOpacity>
        )}

        <View style={[styles.checkbox, isSelected && { backgroundColor: colors.accent.primary }]}>
            <Ionicons
                name={isSelected ? 'checkmark' : 'add'}
                size={20}
                color={isSelected ? colors.text.inverse : colors.text.secondary}
            />
        </View>
    </TouchableOpacity>
));
ExerciseRow.displayName = 'ExerciseRow';

export const ExerciseSelector = ({
    onClose,
    onSelect,
    initialSelected = [],
    multiSelect = true,
    buttonLabel = "Done",
    onExerciseLongPress,
    alreadyIn = NONE,
}: ExerciseSelectorProps) => {
    const loadExercises = useWorkoutStore(state => state.loadExercises);
    const library = useWorkoutStore(state => state.exercises);
    const suggestable = useSuggestable();
    const { level, saved, equipment } = useTrainingPrefs();
    const have = useEquipmentSet();
    const history = useTrainingHistory(library);
    const canFilterEquipment = saved && equipment.length < EQUIPMENT.length;
    const [onlyMine, setOnlyMine] = useState(canFilterEquipment);
    const hiddenKey = alreadyIn.join(',');
    const exercises = useMemo(() => {
        const hidden = new Set(hiddenKey.split(',').map(Number));
        return library.filter(ex => !hidden.has(ex.id) && (!onlyMine || ex.isCustom || canDo(profileOf(ex), have)));
    }, [library, hiddenKey, onlyMine, have]);
    const deleteExercise = useWorkoutStore(state => state.deleteExercise);
    const { colors } = useTheme();
    const bottomSpace = useBottomSpace(20);
    const styles = useMemo(() => createStyles(colors), [colors]);

    const [selectedIds, setSelectedIds] = useState<number[]>(initialSelected);
    const [selectedCategory, setSelectedCategory] = useState("All");
    const [selectedType, setSelectedType] = useState("All");
    const [searchQuery, setSearchQuery] = useState("");
    const [showAll, setShowAll] = useState(false);
    const [showTypeFilter, setShowTypeFilter] = useState(false);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [detailExercise, setDetailExercise] = useState<Exercise | null>(null);

    // Keeps typing smooth while the whole library is being ranked.
    const deferredQuery = useDeferredValue(searchQuery);
    const listRef = useRef<FlatList<Exercise>>(null);
    const footerAnim = useRef(new Animated.Value(multiSelect && initialSelected.length === 0 ? 150 : 0)).current;
    const initialSelectedKey = initialSelected.join(',');

    useEffect(() => {
        if (library.length === 0) {
            loadExercises();
        }
    }, [library.length, loadExercises]);

    useEffect(() => {
        setSelectedIds(initialSelected);
    }, [initialSelectedKey]);

    useEffect(() => {
        if (!multiSelect) return;
        Animated.spring(footerAnim, {
            toValue: selectedIds.length > 0 ? 0 : 150,
            useNativeDriver: true,
            friction: 8,
        }).start();
    }, [footerAnim, selectedIds.length, multiSelect]);

    const selectedExercises = useMemo(
        () => selectedIds
            .map(id => library.find(ex => ex.id === id))
            .filter((ex): ex is Exercise => Boolean(ex)),
        [library, selectedIds]
    );

    const suggestions = useMemo(() => {
        if (!multiSelect || library.length === 0) return [];
        const before = hiddenKey.split(',').map(id => library.find(ex => ex.id === Number(id))).filter((ex): ex is Exercise => Boolean(ex));
        const picked = [...before, ...selectedExercises].map(exercise => ({ exercise, sets: 3 }));
        // Nothing picked and nothing trained yet: the popular list is a better start.
        if (picked.length === 0 && history.exercises.size === 0) return [];
        return suggestNext({ picked, library: suggestable, have, history, limit: 3, maxLevel: maxLevelFor(level) });
    }, [multiSelect, library, suggestable, hiddenKey, selectedExercises, history, have, level]);

    const popularList = useMemo(() => {
        const byName = new Map<string, Exercise>();
        exercises.forEach(ex => {
            if (!ex.isCustom) byName.set(ex.name.trim().toLowerCase(), ex);
        });
        const popular = POPULAR_EXERCISES
            .map(name => byName.get(name.toLowerCase()))
            .filter((ex): ex is Exercise => Boolean(ex));
        // No match at all means an unexpected library: fall back to the full list.
        if (popular.length === 0) return [];
        return [...exercises.filter(ex => ex.isCustom), ...popular];
    }, [exercises]);

    const hasFilters = selectedCategory !== "All" || selectedType !== "All" || deferredQuery.trim().length > 0;
    const isPopular = !showAll && !hasFilters && popularList.length > 0;

    const filteredList = useMemo(() => {
        if (isPopular) return popularList;

        return searchExercises(
            exercises.filter(ex => (selectedCategory === 'All' || ex.muscleGroup === selectedCategory) && (selectedType === 'All' || ex.type === selectedType)),
            deferredQuery
        );
    }, [exercises, deferredQuery, selectedCategory, selectedType, isPopular, popularList]);

    // A different list starts from the top.
    useEffect(() => {
        listRef.current?.scrollToOffset({ offset: 0, animated: false });
    }, [deferredQuery, selectedCategory, selectedType, isPopular]);

    const resetFilters = () => {
        setSearchQuery('');
        setSelectedCategory('All');
        setSelectedType('All');
        setShowAll(false);
    };

    const selectCategory = (category: string) => {
        setSelectedCategory(category);
        setShowAll(category === 'All');
    };

    const selectType = (type: string) => {
        setSelectedType(type);
        setShowTypeFilter(false);
    };

    const clearSelection = () => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setSelectedIds([]);
    };

    const toggleSelection = (ex: Exercise) => {
        if (!multiSelect) {
            onSelect([ex]);
            onClose();
            return;
        }

        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setSelectedIds(prev => prev.includes(ex.id) ? prev.filter(id => id !== ex.id) : [...prev, ex.id]);
    };

    const handleDone = () => {
        onSelect(selectedExercises);
        onClose();
    };

    const handleDetails = (ex: Exercise) => {
        if (onExerciseLongPress) {
            onExerciseLongPress(ex);
        } else {
            setDetailExercise(ex);
        }
    };

    const handleCreated = (newEx: Exercise) => {
        if (multiSelect) {
            setSelectedIds(prev => prev.includes(newEx.id) ? prev : [...prev, newEx.id]);
            setShowCreateModal(false);
        } else {
            onSelect([newEx]);
            onClose();
        }
    };

    const handleDeleteStart = (ex: Exercise) => {
        Alert.alert(
            "Delete Exercise",
            `Are you sure you want to delete "${ex.name}"?`,
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await deleteExercise(ex.id);
                            setSelectedIds(prev => prev.filter(id => id !== ex.id));
                    } catch {
                        Alert.alert("Error", "Could not delete exercise. It might be in use.");
                    }
                    },
                },
            ]
        );
    };

    // The row callbacks must keep the same identity between renders so memoized rows stay
    // cheap; they call the newest handlers through this ref.
    const rowHandlers = useRef({ toggleSelection, handleDetails, handleDeleteStart });
    useEffect(() => {
        rowHandlers.current = { toggleSelection, handleDetails, handleDeleteStart };
    });
    const onRowToggle = useCallback((ex: Exercise) => rowHandlers.current.toggleSelection(ex), []);
    const onRowDetails = useCallback((ex: Exercise) => rowHandlers.current.handleDetails(ex), []);
    const onRowDelete = useCallback((ex: Exercise) => rowHandlers.current.handleDeleteStart(ex), []);

    const selectedIdSet = useMemo(() => new Set(selectedIds), [selectedIds]);

    const renderExercise = useCallback(({ item }: { item: Exercise }) => (
        <ExerciseRow
            item={item}
            isSelected={selectedIdSet.has(item.id)}
            colors={colors}
            styles={styles}
            onToggle={onRowToggle}
            onDetails={onRowDetails}
            onDelete={onRowDelete}
        />
    ), [selectedIdSet, colors, styles, onRowToggle, onRowDetails, onRowDelete]);

    const hasTypeFilter = selectedType !== 'All';
    const listTitle = isPopular
        ? (suggestions.length === 0 ? 'Popular' : selectedIds.length + alreadyIn.length > 0 ? 'Goes well with your picks' : 'Rested and ready')
        : hasFilters
            ? `${filteredList.length} ${filteredList.length === 1 ? 'result' : 'results'}`
            : 'All exercises';

    return (
        <View style={styles.selectionView}>
            <View style={styles.selectionHeader}>
                <TouchableOpacity
                    onPress={onClose}
                    style={styles.closeButton}
                    accessibilityRole="button"
                    accessibilityLabel="Close"
                >
                    <Ionicons name="close" size={22} color={colors.text.primary} />
                </TouchableOpacity>
                <View style={styles.headerCenter}>
                    <Text style={styles.selectionTitle} numberOfLines={1}>Add exercises</Text>
                    <Text style={styles.selectionSubtitle}>
                        {filteredList.length.toLocaleString()} shown{selectedIds.length > 0 ? ` • ${selectedIds.length} selected` : ''}
                    </Text>
                </View>
                <TouchableOpacity
                    onPress={() => setShowCreateModal(true)}
                    style={styles.headerAction}
                    accessibilityRole="button"
                    accessibilityLabel="Create exercise"
                >
                    <Ionicons name="add" size={24} color={colors.tint.accentText} />
                </TouchableOpacity>
            </View>

            <View style={styles.searchRow}>
                <View style={styles.searchBar}>
                    <Ionicons name="search" size={20} color={colors.text.tertiary} />
                    <TextInput
                        style={styles.searchInput}
                        placeholder="Search exercises"
                        placeholderTextColor={colors.text.tertiary}
                        value={searchQuery}
                        onChangeText={setSearchQuery}
                        autoCorrect={false}
                    />
                    {searchQuery.length > 0 && (
                        <TouchableOpacity
                            onPress={() => setSearchQuery('')}
                            hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}
                            accessibilityRole="button"
                            accessibilityLabel="Clear search"
                        >
                            <Ionicons name="close-circle" size={18} color={colors.text.tertiary} />
                        </TouchableOpacity>
                    )}
                </View>
                <TouchableOpacity
                    onPress={() => setShowTypeFilter(prev => !prev)}
                    style={[
                        styles.filterButton,
                        showTypeFilter && { backgroundColor: colors.background.elevated },
                        hasTypeFilter && { backgroundColor: colors.accent.primary, borderColor: colors.accent.primary },
                    ]}
                    accessibilityRole="button"
                    accessibilityLabel={hasTypeFilter ? `Equipment filter, ${selectedType}` : 'Equipment filter'}
                    accessibilityState={{ expanded: showTypeFilter }}
                >
                    <Ionicons
                        name="options-outline"
                        size={22}
                        color={hasTypeFilter ? colors.text.inverse : colors.text.primary}
                    />
                </TouchableOpacity>
            </View>

            {showTypeFilter && (
                <View style={styles.filterPanel}>
                    <Text style={styles.filterTitle}>Equipment</Text>
                    <View style={styles.filterChips}>
                        {TYPES.map(type => {
                            const isActive = selectedType === type;
                            return (
                                <TouchableOpacity
                                    key={type}
                                    style={[styles.chip, isActive && styles.chipActive]}
                                    onPress={() => selectType(type)}
                                    accessibilityRole="button"
                                    accessibilityState={{ selected: isActive }}
                                >
                                    <Text style={[styles.chipText, isActive && styles.chipTextActive]}>{type}</Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </View>
            )}

            <View>
                <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={styles.chipScroll}
                >
                    <TouchableOpacity
                        style={[styles.chip, isPopular && styles.chipActive]}
                        onPress={resetFilters}
                        accessibilityRole="button"
                        accessibilityState={{ selected: isPopular }}
                    >
                        <Text style={[styles.chipText, isPopular && styles.chipTextActive]}>Popular</Text>
                    </TouchableOpacity>
                    {CATEGORIES.map(cat => {
                        const isActive = selectedCategory === cat && !isPopular;
                        return (
                            <TouchableOpacity
                                key={cat}
                                style={[styles.chip, isActive && styles.chipActive]}
                                onPress={() => selectCategory(cat)}
                                accessibilityRole="button"
                                accessibilityState={{ selected: isActive }}
                            >
                                <Text style={[styles.chipText, isActive && styles.chipTextActive]}>{cat}</Text>
                            </TouchableOpacity>
                        );
                    })}
                </ScrollView>
            </View>

            <View style={styles.listBar}>
                <Text style={styles.listTitle} numberOfLines={1}>{listTitle}</Text>
                {canFilterEquipment && (
                    <TouchableOpacity
                        style={styles.activeFilter}
                        onPress={() => setOnlyMine(v => !v)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: onlyMine }}
                    >
                        <Ionicons name={onlyMine ? 'checkbox' : 'square-outline'} size={15} color={colors.tint.accentText} />
                        <Text style={styles.activeFilterText}>My equipment</Text>
                    </TouchableOpacity>
                )}
                {hasTypeFilter && (
                    <TouchableOpacity
                        style={styles.activeFilter}
                        onPress={() => setSelectedType('All')}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${selectedType} filter`}
                    >
                        <Text style={styles.activeFilterText}>{selectedType}</Text>
                        <Ionicons name="close" size={14} color={colors.tint.accentText} />
                    </TouchableOpacity>
                )}
                <View style={styles.listBarSpacer} />
                {isPopular ? (
                    <TouchableOpacity style={styles.listBarAction} onPress={() => setShowAll(true)} accessibilityRole="button">
                        <Text style={styles.listBarActionText}>Show all {exercises.length.toLocaleString()}</Text>
                    </TouchableOpacity>
                ) : hasFilters ? (
                    <TouchableOpacity style={styles.listBarAction} onPress={resetFilters} accessibilityRole="button">
                        <Text style={styles.listBarActionText}>Clear all</Text>
                    </TouchableOpacity>
                ) : null}
            </View>

            <FlatList
                ref={listRef}
                style={styles.list}
                data={filteredList}
                keyExtractor={(item) => item.id.toString()}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.listContent}
                renderItem={renderExercise}
                initialNumToRender={10}
                maxToRenderPerBatch={10}
                updateCellsBatchingPeriod={50}
                windowSize={7}
                ListHeaderComponent={isPopular && suggestions.length > 0 ? (
                    <View style={styles.suggestions}>
                        <SuggestionList suggestions={suggestions} onAdd={toggleSelection} onDetails={handleDetails} />
                        <Text style={styles.listTitle}>Popular</Text>
                    </View>
                ) : null}
                ListFooterComponent={
                    isPopular ? (
                        <TouchableOpacity style={styles.showAllButton} onPress={() => setShowAll(true)} accessibilityRole="button">
                            <Text style={styles.showAllText}>Show all {exercises.length.toLocaleString()} exercises</Text>
                        </TouchableOpacity>
                    ) : null
                }
                ListEmptyComponent={
                    <View style={styles.emptyState}>
                        {exercises.length === 0 ? (
                            <>
                                <ActivityIndicator size="small" color={colors.text.tertiary} />
                                <Text style={styles.emptyText}>Loading exercises...</Text>
                            </>
                        ) : (
                            <>
                                <Ionicons name="search-outline" size={40} color={colors.text.tertiary} />
                                <Text style={styles.emptyText}>No exercises found</Text>
                                <TouchableOpacity style={styles.createInline} onPress={() => setShowCreateModal(true)}>
                                    <Ionicons name="add-circle" size={18} color={colors.tint.accentText} />
                                    <Text style={styles.createInlineText}>
                                        {searchQuery ? `Create "${searchQuery}"` : 'Create exercise'}
                                    </Text>
                                </TouchableOpacity>
                            </>
                        )}
                    </View>
                }
            />

            {multiSelect && (
                <Animated.View style={[styles.stickyFooter, { paddingBottom: bottomSpace, transform: [{ translateY: footerAnim }] }]}>
                    {selectedExercises.length > 0 && (
                        <>
                            <View style={styles.footerSummary}>
                                <Text style={styles.footerSummaryText}>
                                    {selectedExercises.length} selected
                                </Text>
                                <TouchableOpacity onPress={clearSelection} hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}>
                                    <Text style={styles.clearSelectionText}>Clear</Text>
                                </TouchableOpacity>
                            </View>
                            <ScrollView
                                horizontal
                                showsHorizontalScrollIndicator={false}
                                keyboardShouldPersistTaps="handled"
                                contentContainerStyle={styles.selectedTray}
                            >
                                {selectedExercises.map(ex => (
                                    <TouchableOpacity
                                        key={ex.id}
                                        style={styles.selectedPill}
                                        onPress={() => toggleSelection(ex)}
                                        accessibilityRole="button"
                                        accessibilityLabel={`Remove ${ex.name}`}
                                    >
                                        <Text style={styles.selectedPillText} numberOfLines={1}>{ex.name}</Text>
                                        <Ionicons name="close" size={14} color={colors.text.tertiary} />
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>
                        </>
                    )}
                    <Button
                        title={selectedIds.length > 0 ? `${buttonLabel} (${selectedIds.length})` : buttonLabel}
                        onPress={handleDone}
                        disabled={selectedIds.length === 0}
                        style={styles.doneButton}
                        textStyle={styles.doneButtonText}
                    />
                </Animated.View>
            )}

            <CreateExerciseModal
                visible={showCreateModal}
                onClose={() => setShowCreateModal(false)}
                onCreated={handleCreated}
            />

            <ExerciseDetailsModal
                visible={!!detailExercise}
                exercise={detailExercise}
                onClose={() => setDetailExercise(null)}
            />
        </View>
    );
};

const createStyles = (colors: any) => StyleSheet.create({
    suggestions: {
        gap: 12,
        marginBottom: 12,
    },
    selectionView: {
        flex: 1,
        backgroundColor: colors.background.primary,
    },
    selectionHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: spacing.md,
        paddingHorizontal: spacing.xl,
        paddingTop: modalTopPadding,
        paddingBottom: 14,
    },
    closeButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: colors.border.primary,
        backgroundColor: colors.background.card,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerAction: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: colors.tint.accentBg,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerCenter: {
        flex: 1,
        alignItems: 'center',
    },
    selectionTitle: {
        fontFamily: fonts.heading,
        fontSize: 22,
        lineHeight: 28,
        color: colors.text.primary,
    },
    selectionSubtitle: {
        fontSize: 12,
        color: colors.text.tertiary,
    },
    searchRow: {
        flexDirection: 'row',
        gap: 10,
        paddingHorizontal: spacing.xl,
        paddingBottom: 14,
    },
    searchBar: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.background.card,
        borderRadius: 18,
        paddingHorizontal: spacing.lg,
        height: 50,
        borderWidth: 1,
        borderColor: colors.border.primary,
    },
    searchInput: {
        flex: 1,
        marginLeft: 10,
        fontSize: 15,
        color: colors.text.primary,
        height: '100%',
    },
    filterButton: {
        width: 50,
        height: 50,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: colors.border.primary,
        backgroundColor: colors.background.card,
        alignItems: 'center',
        justifyContent: 'center',
    },
    filterPanel: {
        marginHorizontal: spacing.xl,
        marginBottom: 14,
        padding: 14,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: colors.border.primary,
        backgroundColor: colors.background.card,
    },
    filterTitle: {
        fontFamily: fonts.heading,
        fontSize: 17,
        color: colors.text.primary,
        marginBottom: 10,
    },
    filterChips: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.sm,
    },
    chipScroll: {
        paddingHorizontal: spacing.xl,
        gap: spacing.sm,
    },
    chip: {
        minHeight: 44,
        justifyContent: 'center',
        paddingHorizontal: 18,
        borderRadius: borderRadius.full,
        borderWidth: 1,
        borderColor: colors.border.primary,
        backgroundColor: colors.background.card,
    },
    chipActive: {
        backgroundColor: colors.accent.primary,
        borderColor: colors.accent.primary,
    },
    chipText: {
        fontSize: 14,
        fontWeight: '600',
        color: colors.text.secondary,
    },
    chipTextActive: {
        fontWeight: '700',
        color: colors.text.inverse,
    },
    listBar: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        minHeight: 44,
        marginTop: 6,
        paddingHorizontal: spacing.xl,
    },
    listTitle: {
        flexShrink: 1,
        fontFamily: fonts.heading,
        fontSize: 17,
        color: colors.text.primary,
    },
    listBarSpacer: {
        flex: 1,
    },
    listBarAction: {
        minHeight: 44,
        justifyContent: 'center',
        paddingLeft: spacing.sm,
    },
    listBarActionText: {
        fontSize: 14,
        fontWeight: '700',
        color: colors.tint.accentText,
    },
    activeFilter: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        minHeight: 44,
        paddingHorizontal: 14,
        borderRadius: borderRadius.full,
        borderWidth: 1,
        borderColor: colors.tint.accentBorder,
        backgroundColor: colors.tint.accentBg,
    },
    activeFilterText: {
        fontSize: 13,
        fontWeight: '700',
        color: colors.tint.accentText,
    },
    list: {
        flex: 1,
    },
    listContent: {
        paddingHorizontal: spacing.xl,
        paddingTop: 6,
        paddingBottom: 200,
    },
    exerciseRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: colors.border.primary,
        backgroundColor: colors.background.card,
        paddingHorizontal: spacing.md,
        paddingVertical: 10,
        marginBottom: 9,
        minHeight: 78,
    },
    exerciseRowSelected: {
        backgroundColor: colors.tint.accentBg,
        borderColor: colors.accent.primary,
    },
    thumbTile: {
        width: 56,
        height: 56,
        borderRadius: 16,
        overflow: 'hidden',
        alignItems: 'center',
        justifyContent: 'center',
    },
    // The library images have a white background, so the tile is white in both themes.
    thumbTilePhoto: {
        backgroundColor: '#FFFFFF',
    },
    thumbnail: {
        width: 52,
        height: 52,
    },
    exerciseInfo: {
        flex: 1,
        minWidth: 0,
    },
    exerciseName: {
        fontSize: 16,
        lineHeight: 20,
        fontWeight: '600',
        color: colors.text.primary,
    },
    metaText: {
        fontSize: 12,
        marginTop: 2,
        color: colors.text.tertiary,
    },
    iconButton: {
        width: 36,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
    },
    checkbox: {
        width: 38,
        height: 38,
        borderRadius: 19,
        backgroundColor: colors.background.elevated,
        alignItems: 'center',
        justifyContent: 'center',
    },
    showAllButton: {
        height: 50,
        marginTop: 5,
        borderRadius: borderRadius.full,
        backgroundColor: colors.tint.accentBg,
        alignItems: 'center',
        justifyContent: 'center',
    },
    showAllText: {
        fontSize: 15,
        fontWeight: '700',
        color: colors.tint.accentText,
    },
    emptyState: {
        alignItems: 'center',
        justifyContent: 'center',
        paddingTop: spacing.xxxl,
    },
    emptyText: {
        marginTop: spacing.md,
        fontSize: 14,
        color: colors.text.tertiary,
    },
    createInline: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        minHeight: 44,
        marginTop: spacing.md,
        paddingHorizontal: 18,
        borderRadius: borderRadius.full,
        backgroundColor: colors.tint.accentBg,
    },
    createInlineText: {
        flexShrink: 1,
        fontWeight: '700',
        color: colors.tint.accentText,
    },
    stickyFooter: {
        position: 'absolute',
        bottom: 0,
        left: 0,
        right: 0,
        paddingHorizontal: spacing.xl,
        paddingTop: spacing.md,
        paddingBottom: Platform.OS === 'ios' ? spacing.xxl : spacing.xl,
        borderTopWidth: 1,
        borderTopColor: colors.border.primary,
        backgroundColor: colors.tabBar,
    },
    selectedTray: {
        gap: spacing.sm,
        paddingBottom: spacing.md,
    },
    footerSummary: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: spacing.sm,
    },
    footerSummaryText: {
        fontSize: 13,
        fontWeight: '700',
        color: colors.text.secondary,
    },
    clearSelectionText: {
        fontSize: 13,
        fontWeight: '700',
        color: colors.tint.redText,
    },
    selectedPill: {
        maxWidth: 180,
        minHeight: 36,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        borderRadius: borderRadius.full,
        paddingHorizontal: 14,
        backgroundColor: colors.background.elevated,
    },
    selectedPillText: {
        flexShrink: 1,
        fontSize: 13,
        fontWeight: '600',
        color: colors.text.primary,
    },
    doneButton: {
        minHeight: 54,
        paddingVertical: 0,
        borderRadius: borderRadius.full,
        shadowOpacity: 0,
        elevation: 0,
    },
    doneButtonText: {
        fontSize: 16,
        letterSpacing: 0,
    },
});
