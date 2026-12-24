import { useBottomSpace } from '../hooks/useBottomSpace';
import React, { useState } from 'react';
import { View, Text, StyleSheet, Modal, TextInput, TouchableOpacity, Alert } from 'react-native';
import { useTheme } from '../store/useTheme';
import { Ionicons } from '@expo/vector-icons';
import { Button } from './Button';
import { fonts, spacing, borderRadius, modalTopPadding } from '../constants/theme';
import { useWorkoutStore } from '../store/useWorkoutStore';
import { KeyboardAwareScreen } from './KeyboardAwareScreen';

interface CreateExerciseModalProps {
    visible: boolean;
    onClose: () => void;
    onCreated: (exercise: any) => void;
}

const MUSCLE_GROUPS = ["Chest", "Back", "Legs", "Shoulders", "Arms", "Core", "Cardio/Full Body"];
// Equipment groups - must match the filter chips in ExerciseSelector.
const EXERCISE_TYPES = ["Bodyweight", "Dumbbell", "Barbell", "Machine", "Cable", "Kettlebell", "Band", "Other"];

export const CreateExerciseModal = ({ visible, onClose, onCreated }: CreateExerciseModalProps) => {
    const { colors } = useTheme();
    const bottomSpace = useBottomSpace(20);
    const { addExercise } = useWorkoutStore();

    const [name, setName] = useState('');
    const [muscleGroup, setMuscleGroup] = useState(MUSCLE_GROUPS[0]);
    const [type, setType] = useState(EXERCISE_TYPES[0]);
    const [isLoading, setIsLoading] = useState(false);

    const handleCreate = async () => {
        if (!name.trim()) {
            Alert.alert("Error", "Please enter an exercise name");
            return;
        }

        setIsLoading(true);
        try {
            const newEx = await addExercise({
                name: name.trim(),
                muscleGroup,
                type,
                instructions: [], // Custom exercises start with no instructions
                images: []
            });
            setName(''); // Reset
            onCreated(newEx);
            onClose();
        } catch {
            Alert.alert("Error", "Failed to create exercise");
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Modal
            visible={visible}
            animationType="slide"
            presentationStyle="pageSheet"
            onRequestClose={onClose}
        >
            <KeyboardAwareScreen
                style={[styles.container, { backgroundColor: colors.background.primary }]}
                contentContainerStyle={styles.content}
                footer={
                    <View style={[styles.footer, { paddingBottom: bottomSpace, borderTopColor: colors.border.primary, backgroundColor: colors.tabBar }]}>
                        <Button
                            title={isLoading ? "Creating..." : "Create exercise"}
                            onPress={handleCreate}
                            disabled={isLoading}
                            style={styles.createButton}
                            textStyle={styles.createButtonText}
                        />
                    </View>
                }
            >
                <View style={styles.header}>
                    <Text style={[styles.title, { color: colors.text.primary }]}>Create exercise</Text>
                    <TouchableOpacity
                        onPress={onClose}
                        style={[styles.closeBtn, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}
                        accessibilityRole="button"
                        accessibilityLabel="Close"
                    >
                        <Ionicons name="close" size={22} color={colors.text.primary} />
                    </TouchableOpacity>
                </View>

                {/* Name Input */}
                <View style={styles.formGroup}>
                    <Text style={[styles.label, { color: colors.text.secondary }]}>Exercise name</Text>
                    <TextInput
                        style={[styles.input, {
                            backgroundColor: colors.background.card,
                            color: colors.text.primary,
                            borderColor: colors.border.primary
                        }]}
                        placeholder="e.g. Incline Bench Press"
                        placeholderTextColor={colors.text.tertiary}
                        value={name}
                        onChangeText={setName}
                        autoFocus
                    />
                </View>

                {/* Muscle Group Selector */}
                <View style={styles.formGroup}>
                    <Text style={[styles.label, { color: colors.text.secondary }]}>Muscle group</Text>
                    <View style={styles.chipContainer}>
                        {MUSCLE_GROUPS.map(mg => (
                            <TouchableOpacity
                                key={mg}
                                style={[
                                    styles.chip,
                                    { backgroundColor: colors.background.card, borderColor: colors.border.primary },
                                    muscleGroup === mg && { backgroundColor: colors.accent.primary, borderColor: colors.accent.primary }
                                ]}
                                onPress={() => setMuscleGroup(mg)}
                            >
                                <Text style={[
                                    styles.chipText,
                                    { color: muscleGroup === mg ? colors.text.inverse : colors.text.secondary }
                                ]}>{mg}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>

                {/* Type Selector */}
                <View style={styles.formGroup}>
                    <Text style={[styles.label, { color: colors.text.secondary }]}>Equipment</Text>
                    <View style={styles.chipContainer}>
                        {EXERCISE_TYPES.map(t => (
                            <TouchableOpacity
                                key={t}
                                style={[
                                    styles.chip,
                                    { backgroundColor: colors.background.card, borderColor: colors.border.primary },
                                    type === t && { backgroundColor: colors.accent.primary, borderColor: colors.accent.primary }
                                ]}
                                onPress={() => setType(t)}
                            >
                                <Text style={[
                                    styles.chipText,
                                    { color: type === t ? colors.text.inverse : colors.text.secondary }
                                ]}>{t}</Text>
                            </TouchableOpacity>
                        ))}
                    </View>
                </View>
            </KeyboardAwareScreen>
        </Modal>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: spacing.xxl,
    },
    title: {
        flex: 1,
        fontFamily: fonts.heading,
        fontSize: 26,
        lineHeight: 32,
    },
    closeBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    content: {
        padding: spacing.xl,
        paddingTop: modalTopPadding,
    },
    formGroup: {
        marginBottom: spacing.xxl,
    },
    label: {
        fontSize: 14,
        fontWeight: '600',
        marginBottom: 10,
    },
    input: {
        height: 52,
        borderRadius: 18,
        paddingHorizontal: spacing.lg,
        fontSize: 16,
        borderWidth: 1,
    },
    chipContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.sm,
    },
    chip: {
        minHeight: 44,
        justifyContent: 'center',
        paddingHorizontal: 18,
        borderRadius: borderRadius.full,
        borderWidth: 1,
    },
    chipText: {
        fontSize: 14,
        fontWeight: '600',
    },
    footer: {
        paddingHorizontal: spacing.xl,
        paddingTop: spacing.md,
        paddingBottom: spacing.xxl, // Safe area
        borderTopWidth: 1,
    },
    createButton: {
        minHeight: 54,
        paddingVertical: 0,
        borderRadius: borderRadius.full,
        shadowOpacity: 0,
        elevation: 0,
    },
    createButtonText: {
        fontSize: 16,
        letterSpacing: 0,
    },
});
