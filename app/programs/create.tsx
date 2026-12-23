import React, { useEffect, useState, useMemo } from 'react';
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

export default function CreateRoutineScreen() {
    const { id } = useLocalSearchParams();
    const isEditing = !!id;

    const loadExercises = useWorkoutStore(state => state.loadExercises);
    const createRoutine = useWorkoutStore(state => state.createRoutine);
    const updateRoutine = useWorkoutStore(state => state.updateRoutine);
    const routines = useWorkoutStore(state => state.routines);
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);

    const [name, setName] = useState('');
    const [selectedExercises, setSelectedExercises] = useState<{ exercise: Exercise, sets: string, reps: string }[]>([]);
    const [showExerciseSelector, setShowExerciseSelector] = useState(false);
    const [detailExercise, setDetailExercise] = useState<any>(null);
    const initialSelectedIds = useMemo(() => selectedExercises.map(item => item.exercise.id), [selectedExercises]);

    useEffect(() => {
        loadExercises();
    }, []); // Only load once on mount

    useEffect(() => {
        if (!isEditing) return;

        const routine = routines.find(r => r.id === Number(id));
        if (!routine) return;

        setName(routine.name);
        setSelectedExercises(
            (routine.exercises || []).map(re => ({
                exercise: re.exercise,
                sets: String(re.sets || 3),
                reps: String(re.reps || 10)
            }))
        );
    }, [id, isEditing, routines]);

    const handleBack = () => {
        if (router.canGoBack()) {
            router.back();
        } else {
            router.navigate('/(tabs)/routines');
        }
    };

    const handleSave = async () => {
        if (!name.trim()) return useAlertStore.getState().showAlert("Required", "Please enter a routine name");
        if (selectedExercises.length === 0) return useAlertStore.getState().showAlert("Required", "Please add at least one exercise");

        // Validate Inputs
        for (const ex of selectedExercises) {
            const sets = Number(ex.sets);
            const reps = Number(ex.reps);
            if (!Number.isFinite(sets) || sets < 1) return useAlertStore.getState().showAlert("Invalid Input", `Invalid sets for ${ex.exercise.name}`);
            if (!Number.isFinite(reps) || reps < 1) return useAlertStore.getState().showAlert("Invalid Input", `Invalid reps for ${ex.exercise.name}`);
        }

        const payload = selectedExercises.map(e => ({
            exerciseId: e.exercise.id,
            sets: Number(e.sets),
            reps: Number(e.reps)
        }));

        if (isEditing) {
            await updateRoutine(Number(id), name, payload);
        } else {
            await createRoutine(name, payload);
        }
        handleBack();
    };

    const handleExerciseSelection = (newExercises: Exercise[]) => {
        setSelectedExercises(prev => {
            const previousById = new Map(prev.map(item => [item.exercise.id, item]));

            return newExercises.map(ex => previousById.get(ex.id) ?? {
                exercise: ex,
                sets: '3',
                reps: '10'
            });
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
                    <View style={styles.footer}>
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
                        placeholder="e.g., Chest & Triceps"
                        placeholderTextColor={colors.text.tertiary}
                        value={name}
                        onChangeText={setName}
                    />
                </View>

                <View style={styles.section}>
                    <View style={styles.sectionRow}>
                        <Text style={styles.sectionLabel}>Exercises</Text>
                        <TouchableOpacity style={styles.addExerciseButton} onPress={() => setShowExerciseSelector(true)}>
                            <Ionicons name="add" size={18} color={colors.tint.accentText} />
                            <Text style={styles.addExerciseLink}>Add</Text>
                        </TouchableOpacity>
                    </View>

                    {selectedExercises.map((item, idx) => (
                        <View key={`${item.exercise.id}-${idx}`} style={styles.exerciseRow}>
                            <View style={styles.rowHeader}>
                                <TouchableOpacity style={styles.rowTitle} onPress={() => setDetailExercise(item.exercise)}>
                                    <View style={styles.rowNumber}>
                                        <Text style={styles.rowNumberText}>{idx + 1}</Text>
                                    </View>
                                    <Text style={styles.rowName} numberOfLines={2}>{item.exercise.name}</Text>
                                </TouchableOpacity>
                                <TouchableOpacity
                                    style={styles.removeButton}
                                    accessibilityLabel={`Remove ${item.exercise.name}`}
                                    onPress={() => setSelectedExercises(prev => prev.filter((_, index) => index !== idx))}
                                >
                                    <Ionicons name="trash-outline" size={18} color={colors.tint.redText} />
                                </TouchableOpacity>
                            </View>
                            <View style={styles.rowConfig}>
                                <View style={styles.configItem}>
                                    <Text style={styles.configLabel}>Sets</Text>
                                    <TextInput
                                        style={styles.configInput}
                                        keyboardType="numeric"
                                        value={item.sets}
                                        placeholder="3"
                                        placeholderTextColor={colors.text.tertiary}
                                        onChangeText={(v) => {
                                            setSelectedExercises(prev => prev.map((e, index) => index === idx ? { ...e, sets: v.replace(/[^0-9]/g, '') } : e));
                                        }}
                                    />
                                </View>
                                <View style={styles.configItem}>
                                    <Text style={styles.configLabel}>Reps</Text>
                                    <TextInput
                                        style={styles.configInput}
                                        keyboardType="numeric"
                                        value={item.reps}
                                        placeholder="10"
                                        placeholderTextColor={colors.text.tertiary}
                                        onChangeText={(v) => {
                                            setSelectedExercises(prev => prev.map((e, index) => index === idx ? { ...e, reps: v.replace(/[^0-9]/g, '') } : e));
                                        }}
                                    />
                                </View>
                            </View>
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
            </KeyboardAwareScreen>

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
    rowNumber: {
        width: 44,
        height: 44,
        borderRadius: 14,
        backgroundColor: colors.tint.blueBg,
        alignItems: 'center',
        justifyContent: 'center',
    },
    rowNumberText: {
        fontFamily: fonts.heading,
        fontSize: 16,
        color: colors.tint.blueText,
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
    rowConfig: {
        flexDirection: 'row',
        gap: 10,
    },
    configItem: {
        flex: 1,
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: colors.background.elevated,
        borderRadius: 16,
        paddingLeft: 14,
    },
    configLabel: {
        fontSize: 13,
        color: colors.text.tertiary,
    },
    configInput: {
        flex: 1,
        minHeight: 48,
        paddingHorizontal: 14,
        paddingVertical: 0,
        color: colors.text.primary,
        fontFamily: fonts.heading,
        fontSize: 18,
        textAlign: 'right',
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
