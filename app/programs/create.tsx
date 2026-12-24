import { useBottomSpace } from '../../src/hooks/useBottomSpace';
import React, { useEffect, useRef, useState, useMemo } from 'react';
import { View, Text, TextInput, StyleSheet, TouchableOpacity, Modal, Platform } from 'react-native';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { Button } from '../../src/components/Button';
import { useWorkoutStore } from '../../src/store/useWorkoutStore';
import { useTheme } from '../../src/store/useTheme';
import { Ionicons } from '@expo/vector-icons';
import { Exercise } from '../../src/types';
import { fonts, spacing } from '../../src/constants/theme';
import { ExerciseSelector } from '../../src/components/ExerciseSelector';
import { ExerciseDetailsModal } from '../../src/components/ExerciseDetailsModal';
import { useAlertStore } from '../../src/store/useAlertStore';
import { KeyboardAwareScreen } from '../../src/components/KeyboardAwareScreen';
import { Chip, ExerciseThumb, SuggestionList, TipBox } from '../../src/components/workout/parts';
import { CardioPicker } from '../../src/components/workout/CardioPicker';
import { SwapSheet } from '../../src/components/workout/SwapSheet';
import { isCardioBlock, pickCardio } from '../../src/engine/cardio';
import { doseFor } from '../../src/engine/planner';
import { PUMP_DOSE } from '../../src/engine/goals';
import { readTechnique, writeTechnique } from '../../src/engine/technique';
import { useSuggestable } from '../../src/hooks/useSuggestable';
import { profileOf } from '../../src/engine/profile';
import { defaultRest, reviewSession, sessionMinutes, sessionName, suggestNext } from '../../src/engine/session';
import { useTrainingHistory } from '../../src/services/trainingHistory';
import { maxLevelFor, useEquipmentSet, useTrainingPrefs } from '../../src/store/useTrainingPrefs';

interface Row {
    exercise: Exercise; sets: string; reps: string; repsMax: string; rest: string;
    pump?: boolean;
    /** Done back to back with the next exercise. */
    linked?: boolean;
}
type Field = 'sets' | 'reps' | 'repsMax' | 'rest';

/** Sensible starting numbers for this exercise and the user's goal. They can all be changed. */
function rowFor(exercise: Exercise): Row {
    const { goal, level, cardio } = useTrainingPrefs.getState();
    if (isCardioBlock(exercise)) return { exercise, sets: '1', reps: String(cardio || 10), repsMax: String(cardio || 10), rest: '0' };
    const dose = doseFor(exercise, profileOf(exercise).compound ? 'second' : 'small', goal, level);
    return { exercise, sets: '3', reps: String(dose.repsMin), repsMax: String(dose.repsMax), rest: String(dose.restSeconds) };
}

/** Numbers the pairs: each linked exercise belongs together with the one after it. Cardio cannot be part of one. */
function pairNumbers(rows: Row[]): (number | undefined)[] {
    const numbers: (number | undefined)[] = rows.map(() => undefined);
    let pair = 0;
    rows.forEach((row, i) => {
        const next = rows[i + 1];
        if (!row.linked || numbers[i] || !next || isCardioBlock(row.exercise) || isCardioBlock(next.exercise)) return;
        pair++;
        numbers[i] = pair;
        numbers[i + 1] = pair;
    });
    return numbers;
}

export default function CreateRoutineScreen() {
    const { id } = useLocalSearchParams();
    const isEditing = !!id;

    const loadExercises = useWorkoutStore(state => state.loadExercises);
    const createRoutine = useWorkoutStore(state => state.createRoutine);
    const updateRoutine = useWorkoutStore(state => state.updateRoutine);
    const routines = useWorkoutStore(state => state.routines);
    const { colors } = useTheme();
    const bottomSpace = useBottomSpace(20);
    const styles = useMemo(() => createStyles(colors), [colors]);

    const [name, setName] = useState('');
    const [selectedExercises, setSelectedExercises] = useState<Row[]>([]);
    const [swapIndex, setSwapIndex] = useState<number | null>(null);
    const [saving, setSaving] = useState(false);
    const library = useWorkoutStore(state => state.exercises);
    const level = useTrainingPrefs(s => s.level);
    const have = useEquipmentSet();
    const history = useTrainingHistory(library);
    const [showExerciseSelector, setShowExerciseSelector] = useState(false);
    const [detailExercise, setDetailExercise] = useState<any>(null);
    const initialSelectedIds = useMemo(() => selectedExercises.map(item => item.exercise.id), [selectedExercises]);

    useEffect(() => {
        loadExercises();
    }, []); // Only load once on mount

    const loadedId = useRef<number | null>(null);
    useEffect(() => {
        // Only once: a refresh of the list must not undo what the user is typing.
        if (!isEditing || loadedId.current === Number(id)) return;

        const routine = routines.find(r => r.id === Number(id));
        if (!routine) return;

        loadedId.current = Number(id);
        setName(routine.name);
        setSelectedExercises(
            (routine.exercises || []).map((re, i, all) => ({
                pump: readTechnique(re.technique).technique === 'pump',
                linked: !!readTechnique(re.technique).superset && all[i + 1]?.technique === re.technique,
                exercise: re.exercise,
                sets: String(re.sets || 3),
                reps: String(re.reps || 10),
                repsMax: String(re.repsMax || re.reps || 10),
                rest: String(re.restSeconds || defaultRest(profileOf(re.exercise)))
            }))
        );
    }, [id, isEditing, routines]);

    const pairs = useMemo(() => pairNumbers(selectedExercises), [selectedExercises]);
    const suggestable = useSuggestable();
    const session = useMemo(() => selectedExercises.map((row, i) => ({
        exercise: row.exercise,
        sets: Number(row.sets) || 0,
        reps: ((Number(row.reps) || 0) + (Number(row.repsMax) || Number(row.reps) || 0)) / 2,
        restSeconds: Number(row.rest) || undefined,
        superset: pairs[i],
    })), [selectedExercises, pairs]);
    const tips = useMemo(() => reviewSession(session), [session]);
    const suggestions = useMemo(
        () => (library.length === 0 ? [] : suggestNext({ picked: session, library: suggestable, have, history, limit: 4, maxLevel: maxLevelFor(level) })),
        [session, library, suggestable, have, history, level]
    );

    // Cardio is just the last row, so it can be edited, moved or removed like any other exercise.
    const cardioRow = selectedExercises.find(row => isCardioBlock(row.exercise));
    const setCardio = (minutes: number) => {
        useTrainingPrefs.getState().update({ cardio: minutes });
        const { goal, avoid } = useTrainingPrefs.getState();
        setSelectedExercises(prev => {
            const lifts = prev.filter(row => !isCardioBlock(row.exercise));
            if (minutes === 0) return lifts;
            const kept = prev.find(row => isCardioBlock(row.exercise))?.exercise;
            const exercise = kept ?? pickCardio(library, { have, minutes, goal, avoid, lifted: lifts.map(row => row.exercise) })?.exercise;
            return exercise ? [...lifts, { exercise, sets: '1', reps: String(minutes), repsMax: String(minutes), rest: '0' }] : lifts;
        });
    };

    const setField = (idx: number, field: Field, value: string) =>
        setSelectedExercises(prev => prev.map((row, i) => (i === idx ? { ...row, [field]: value.replace(/[^0-9]/g, '') } : row)));
    const togglePump = (idx: number) => setSelectedExercises(prev => prev.map((row, i) => {
        if (i !== idx) return row;
        if (row.pump) return { ...rowFor(row.exercise), sets: row.sets };
        return { ...row, pump: true, linked: false, reps: String(PUMP_DOSE.reps[0]), repsMax: String(PUMP_DOSE.reps[1]), rest: String(PUMP_DOSE.rest) };
    }));
    const toggleLink = (idx: number) => setSelectedExercises(prev => prev.map((row, i) => (i === idx ? { ...row, linked: !row.linked, pump: false } : row)));

    const move = (idx: number, by: number) => setSelectedExercises(prev => {
        const next = [...prev];
        [next[idx], next[idx + by]] = [next[idx + by], next[idx]];
        return next;
    });

    const handleBack = () => {
        if (router.canGoBack()) {
            router.back();
        } else {
            router.navigate('/(tabs)/routines');
        }
    };

    const handleSave = async () => {
        if (saving) return;
        if (selectedExercises.length === 0) return useAlertStore.getState().showAlert("Required", "Please add at least one exercise");

        // Validate Inputs
        for (const ex of selectedExercises) {
            const sets = Number(ex.sets);
            const reps = Number(ex.reps);
            if (!Number.isFinite(sets) || sets < 1) return useAlertStore.getState().showAlert("Invalid Input", `Invalid sets for ${ex.exercise.name}`);
            if (!Number.isFinite(reps) || reps < 1) return useAlertStore.getState().showAlert("Invalid Input", `Invalid reps for ${ex.exercise.name}`);
            if (!isCardioBlock(ex.exercise) && ex.repsMax && Number(ex.repsMax) < reps) return useAlertStore.getState().showAlert("Check the reps", `For ${ex.exercise.name}, "up to" is lower than the reps.`);
        }

        const payload = selectedExercises.map((e, i) => ({
            exerciseId: e.exercise.id,
            sets: Number(e.sets),
            reps: Number(e.reps),
            repsMax: isCardioBlock(e.exercise) ? Number(e.reps) : Number(e.repsMax) || Number(e.reps),
            restSeconds: Number(e.rest) || null,
            technique: writeTechnique({ superset: pairs[i], technique: e.pump ? 'pump' : undefined })
        }));
        const finalName = name.trim() || sessionName(session);

        setSaving(true);
        try {
            if (isEditing) await updateRoutine(Number(id), finalName, payload);
            else await createRoutine(finalName, payload);
            handleBack();
        } catch {
            useAlertStore.getState().showAlert('Could not save', 'Something went wrong while saving. Please try again.');
        } finally {
            setSaving(false);
        }
    };

    const handleExerciseSelection = (newExercises: Exercise[]) => {
        setSelectedExercises(prev => {
            const previousById = new Map(prev.map(item => [item.exercise.id, item]));

            // Keep the order the user made; new ones go at the end.
            const picked = new Set(newExercises.map(ex => ex.id));
            return [...prev.filter(row => picked.has(row.exercise.id)), ...newExercises.filter(ex => !previousById.has(ex.id)).map(rowFor)];
        });
        setShowExerciseSelector(false);
    };

    return (
        <View style={styles.container}>
            <Stack.Screen options={{ headerShown: false }} />

            <KeyboardAwareScreen
                style={styles.container}
                contentContainerStyle={styles.mainContent}
                footer={
                    <View style={[styles.footer, { paddingBottom: bottomSpace }]}>
                        <Button
                            title={isEditing ? "Update routine" : "Save routine"}
                            style={styles.saveButton}
                            textStyle={styles.saveButtonText}
                            onPress={handleSave}
                        />
                    </View>
                }
            >
                <View style={styles.header}>
                    <TouchableOpacity style={styles.navBack} onPress={handleBack} accessibilityLabel="Go back">
                        <Ionicons name="arrow-back" size={20} color={colors.text.primary} />
                    </TouchableOpacity>
                    <Text style={styles.headerTitle}>{isEditing ? 'Edit routine' : 'Create routine'}</Text>
                    <View style={{ width: 44 }} />
                </View>

                <View style={styles.section}>
                    <Text style={styles.label}>Routine name</Text>
                    <TextInput
                        style={styles.input}
                        placeholder={session.length > 0 ? sessionName(session) : 'e.g., Chest & Triceps'}
                        placeholderTextColor={colors.text.tertiary}
                        value={name}
                        onChangeText={setName}
                    />
                </View>

                <View style={styles.section}>
                    <View style={styles.sectionRow}>
                        <View style={{ flex: 1 }}>
                            <Text style={styles.sectionLabel}>Exercises</Text>
                            {session.length > 0 && <Text style={styles.hint}>{sessionName(session)} · about {sessionMinutes(session)} min</Text>}
                        </View>
                        <TouchableOpacity style={styles.addExerciseButton} onPress={() => setShowExerciseSelector(true)}>
                            <Ionicons name="add" size={18} color={colors.tint.accentText} />
                            <Text style={styles.addExerciseLink}>Add</Text>
                        </TouchableOpacity>
                    </View>

                    {selectedExercises.map((item, idx) => (
                        <View key={`${item.exercise.id}-${idx}`} style={styles.exerciseRow}>
                            <View style={styles.rowHeader}>
                                <TouchableOpacity style={styles.rowTitle} onPress={() => setDetailExercise(item.exercise)}>
                                    <ExerciseThumb exercise={item.exercise} size={48} />
                                    <Text style={styles.rowName} numberOfLines={2}>{item.exercise.name}</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={styles.swapButton}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Swap ${item.exercise.name}`}
                                    onPress={() => setSwapIndex(idx)}
                                >
                                    <Ionicons name="swap-horizontal" size={19} color={colors.text.primary} />
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={styles.removeButton}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Remove ${item.exercise.name}`}
                                    onPress={() => setSelectedExercises(prev => prev.filter((_, index) => index !== idx))}
                                >
                                    <Ionicons name="trash-outline" size={18} color={colors.tint.redText} />
                                </TouchableOpacity>
                            </View>
                            <View style={styles.rowConfig}>
                                {(isCardioBlock(item.exercise)
                                    ? [['sets', 'Rounds'], ['reps', 'Minutes']] as [Field, string][]
                                    : [['sets', 'Sets'], ['reps', profileOf(item.exercise).timed ? 'Seconds' : 'Reps'], ['repsMax', 'Up to'], ['rest', 'Rest (s)']] as [Field, string][]
                                ).map(([field, label]) => (
                                    <View key={field} style={styles.configItem}>
                                        <Text style={styles.configLabel}>{label}</Text>
                                        <TextInput
                                            style={styles.configInput}
                                            keyboardType="number-pad"
                                            maxLength={3}
                                            value={item[field]}
                                            onChangeText={v => setField(idx, field, v)}
                                            accessibilityLabel={`${label} for ${item.exercise.name}`}
                                        />
                                    </View>
                                ))}
                            </View>
                            {!isCardioBlock(item.exercise) && (
                                <View style={styles.extras}>
                                    <Chip label="Pump set" icon="flame-outline" selected={!!item.pump} onPress={() => togglePump(idx)} />
                                    {selectedExercises[idx + 1] && !isCardioBlock(selectedExercises[idx + 1].exercise) && pairs[idx - 1] !== (pairs[idx] ?? -1) && (
                                        <Chip label="Superset with next" icon="link-outline" selected={!!pairs[idx]} onPress={() => toggleLink(idx)} />
                                    )}
                                </View>
                            )}
                            {!!pairs[idx] && pairs[idx - 1] === pairs[idx] && (
                                <Text style={[styles.hint, { color: colors.tint.blueText }]}>Superset with {selectedExercises[idx - 1].exercise.name}. Rest after both.</Text>
                            )}
                            {selectedExercises.length > 1 && (
                                <View style={styles.moveRow}>
                                    <TouchableOpacity style={[styles.moveButton, idx === 0 && { opacity: 0.35 }]} disabled={idx === 0} onPress={() => move(idx, -1)} accessibilityRole="button" accessibilityLabel={`Move ${item.exercise.name} up`}>
                                        <Ionicons name="arrow-up" size={16} color={colors.text.secondary} />
                                        <Text style={styles.hint}>Earlier</Text>
                                    </TouchableOpacity>
                                    <TouchableOpacity style={[styles.moveButton, idx === selectedExercises.length - 1 && { opacity: 0.35 }]} disabled={idx === selectedExercises.length - 1} onPress={() => move(idx, 1)} accessibilityRole="button" accessibilityLabel={`Move ${item.exercise.name} down`}>
                                        <Ionicons name="arrow-down" size={16} color={colors.text.secondary} />
                                        <Text style={styles.hint}>Later</Text>
                                    </TouchableOpacity>
                                </View>
                            )}
                        </View>
                    ))}

                    {selectedExercises.length === 0 && (
                        <TouchableOpacity style={styles.emptyAddCard} onPress={() => setShowExerciseSelector(true)}>
                            <View style={styles.emptyAddIcon}>
                                <Ionicons name="add" size={24} color={colors.tint.accentText} />
                            </View>
                            <Text style={styles.emptyAddText}>Tap to select exercises</Text>
                        </TouchableOpacity>
                    )}
                </View>

                {selectedExercises.length > 0 && (
                    <View style={styles.tips}>
                        <View>
                            <Text style={styles.sectionLabel}>Cardio at the end?</Text>
                            <Text style={styles.hint}>Picked to suit this workout. Swap it if you like</Text>
                        </View>
                        <CardioPicker value={cardioRow ? Number(cardioRow.reps) || 0 : 0} onChange={setCardio} />
                    </View>
                )}

                {tips.length > 0 && <View style={styles.tips}>{tips.map(tip => <TipBox key={tip.text} text={tip.text} tone={tip.kind} />)}</View>}

                {suggestions.length > 0 && (
                    <View style={styles.tips}>
                        <View>
                            <Text style={styles.sectionLabel}>{session.length > 0 ? 'What to add next' : 'Good to start with'}</Text>
                            <Text style={styles.hint}>Tap to add, tap the picture to see how it works</Text>
                        </View>
                        <SuggestionList
                            suggestions={suggestions}
                            onDetails={setDetailExercise}
                            onAdd={exercise => setSelectedExercises(prev => {
                                if (prev.some(r => r.exercise.id === exercise.id)) return prev;
                                // Cardio stays last.
                                return [...prev.filter(r => !isCardioBlock(r.exercise)), rowFor(exercise), ...prev.filter(r => isCardioBlock(r.exercise))];
                            })}
                        />
                    </View>
                )}
            </KeyboardAwareScreen>

            <SwapSheet
                exercise={swapIndex === null ? null : selectedExercises[swapIndex]?.exercise ?? null}
                excludeIds={initialSelectedIds}
                onClose={() => setSwapIndex(null)}
                onSwap={exercise => {
                    setSelectedExercises(prev => prev.map((row, i) => (i === swapIndex ? { ...rowFor(exercise), sets: row.sets } : row)));
                    setSwapIndex(null);
                }}
            />

            {/* Exercise Selector Modal */}
            <Modal
                visible={showExerciseSelector}
                animationType="slide"
                presentationStyle="pageSheet"
                onRequestClose={() => setShowExerciseSelector(false)}
            >
                <View style={{ flex: 1, backgroundColor: colors.background.primary }}>
                    <ExerciseSelector
                        onClose={() => setShowExerciseSelector(false)}
                        onSelect={handleExerciseSelection}
                        multiSelect={true}
                        initialSelected={initialSelectedIds}
                        buttonLabel="Add selected"
                        onExerciseLongPress={setDetailExercise}
                    />
                </View>
            </Modal>

            {/* Details Modal */}
            <ExerciseDetailsModal
                visible={!!detailExercise}
                exercise={detailExercise}
                onClose={() => setDetailExercise(null)}
            />
        </View>
    );
}

const createStyles = (colors: any) => StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: colors.background.primary,
    },
    mainContent: {
        padding: spacing.xl,
        paddingBottom: 100,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 24,
        marginTop: Platform.OS === 'android' ? 40 : 0,
    },
    navBack: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: colors.background.card,
        borderWidth: 1,
        borderColor: colors.border.primary,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTitle: {
        fontFamily: fonts.heading,
        fontSize: 22,
        lineHeight: 28,
        color: colors.text.primary,
    },
    section: {
        marginBottom: 24,
    },
    label: {
        fontSize: 13,
        fontWeight: '600',
        color: colors.text.tertiary,
        marginBottom: 8,
    },
    input: {
        backgroundColor: colors.background.card,
        borderRadius: 18,
        minHeight: 54,
        paddingHorizontal: 16,
        paddingVertical: 14,
        color: colors.text.primary,
        fontSize: 16,
        borderWidth: 1,
        borderColor: colors.border.primary,
    },
    sectionRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    sectionLabel: {
        fontFamily: fonts.heading,
        fontSize: 20,
        lineHeight: 26,
        color: colors.text.primary,
    },
    addExerciseButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        height: 44,
        paddingLeft: 12,
        paddingRight: 16,
        borderRadius: 22,
        backgroundColor: colors.tint.accentBg,
    },
    addExerciseLink: {
        color: colors.tint.accentText,
        fontWeight: '600',
        fontSize: 14,
    },
    exerciseRow: {
        backgroundColor: colors.background.card,
        borderRadius: 22,
        padding: 14,
        marginBottom: 12,
        gap: 12,
        borderWidth: 1,
        borderColor: colors.border.primary,
    },
    rowHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    rowTitle: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    rowName: {
        flex: 1,
        fontSize: 16,
        fontWeight: '600',
        color: colors.text.primary,
    },
    removeButton: {
        width: 44,
        height: 44,
        borderRadius: 14,
        backgroundColor: colors.tint.redBg,
        alignItems: 'center',
        justifyContent: 'center',
    },
    swapButton: {
        width: 44,
        height: 44,
        borderRadius: 14,
        backgroundColor: colors.background.elevated,
        alignItems: 'center',
        justifyContent: 'center',
    },
    hint: {
        fontSize: 13,
        lineHeight: 18,
        color: colors.text.tertiary,
    },
    tips: {
        gap: 12,
        marginBottom: 24,
    },
    extras: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    moveRow: {
        flexDirection: 'row',
        gap: 8,
    },
    moveButton: {
        flex: 1,
        height: 44,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 6,
    },
    rowConfig: {
        flexDirection: 'row',
        gap: 8,
    },
    configItem: {
        flex: 1,
        backgroundColor: colors.background.elevated,
        borderRadius: 16,
        paddingTop: 8,
    },
    configLabel: {
        textAlign: 'center',
        fontSize: 12,
        color: colors.text.tertiary,
    },
    configInput: {
        minHeight: 44,
        paddingHorizontal: 4,
        paddingVertical: 0,
        color: colors.text.primary,
        fontFamily: fonts.heading,
        fontSize: 18,
        textAlign: 'center',
    },
    emptyAddCard: {
        borderWidth: 1.5,
        borderColor: colors.tint.accentBorder,
        borderStyle: 'dashed',
        borderRadius: 22,
        paddingVertical: 24,
        paddingHorizontal: 16,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
    },
    emptyAddIcon: {
        width: 44,
        height: 44,
        borderRadius: 14,
        backgroundColor: colors.tint.accentBg,
        alignItems: 'center',
        justifyContent: 'center',
    },
    emptyAddText: {
        color: colors.text.secondary,
        fontSize: 15,
        fontWeight: '500',
    },
    footer: {
        paddingHorizontal: spacing.xl,
        paddingTop: 12,
        paddingBottom: spacing.xl,
        backgroundColor: colors.background.secondary,
        borderTopWidth: 1,
        borderTopColor: colors.border.primary,
    },
    saveButton: {
        minHeight: 54,
        paddingVertical: 0,
        borderRadius: 27,
        elevation: 0,
        shadowOpacity: 0,
    },
    saveButtonText: {
        fontSize: 16,
        letterSpacing: 0,
    },
});
