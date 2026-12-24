import { useBottomSpace } from '../../hooks/useBottomSpace';
import React, { useState, useMemo } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, TextInput, Dimensions, Image } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../store/useTheme';
import { spacing, fonts, modalTopPadding } from '../../constants/theme';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, startOfWeek, endOfWeek, isSameDay, isSameMonth, isAfter, startOfDay, subMonths, addMonths } from 'date-fns';
import { useWorkoutStore } from '../../store/useWorkoutStore';
import { useAlertStore } from '../../store/useAlertStore';
import { ExerciseSelector } from '../ExerciseSelector';
import { Exercise } from '../../types';
import { KeyboardAwareScreen } from '../KeyboardAwareScreen';
import { Button } from '../Button';

const { width } = Dimensions.get('window');

interface LogPastWorkoutModalProps {
    visible: boolean;
    onClose: () => void;
}

interface LogSet {
    id: string;
    exerciseId: number;
    exerciseName: string;
    exerciseImage?: string;
    setNumber: number;
    weight: string;
    reps: string;
    type: string;
}

export function LogPastWorkoutModal({ visible, onClose }: LogPastWorkoutModalProps) {
    const { colors } = useTheme();
    const bottomSpace = useBottomSpace(20);
    const { exercises, saveWorkoutLog } = useWorkoutStore();
    
    const [selectedDate, setSelectedDate] = useState(new Date());
    const [durationStr, setDurationStr] = useState('45');
    const [notes, setNotes] = useState('');
    const [workoutName, setWorkoutName] = useState('Manual Entry');
    
    const [activeSets, setActiveSets] = useState<LogSet[]>([]);
    const [showExerciseSelector, setShowExerciseSelector] = useState(false);
    const [step, setStep] = useState<1 | 2>(1);
    
    // Get unique exercise IDs currently in the list to pass to the selector
    const initialSelectedIds = useMemo(() => {
        return Array.from(new Set(activeSets.map(s => s.exerciseId)));
    }, [activeSets]);

    const handleSave = async () => {
        if (!workoutName.trim()) return useAlertStore.getState().showAlert("Required", "Please enter a workout name.");
        if (activeSets.length === 0) return useAlertStore.getState().showAlert("Required", "Please add at least one exercise.");

        // Validate
        for (const s of activeSets) {
            // If they left it completely blank, that's fine, it will default to 0. 
            // We just ensure they don't enter invalid strings, but parseInt/parseFloat handles that.
        }

        try {
            const durationSecs = (parseInt(durationStr) || 45) * 60;
            
            const formattedSets = activeSets.map(s => ({
                exerciseId: s.exerciseId,
                weight: parseFloat(s.weight) || 0,
                reps: parseInt(s.reps) || 0,
                type: s.type,
                completed: 1 // Always true for past logs
            }));

            await saveWorkoutLog(null, workoutName, durationSecs, notes, formattedSets, selectedDate);
            useAlertStore.getState().showAlert('Success', 'Past workout logged successfully!');
            onClose();
            
            // Reset state
            setActiveSets([]);
            setWorkoutName('Manual Entry');
            setDurationStr('45');
            setNotes('');
            setStep(1);
        } catch (e) {
            useAlertStore.getState().showAlert('Error', 'Failed to save workout.');
        }
    };

    const handleExerciseSelection = (newExercises: Exercise[]) => {
        // Keep existing sets for exercises that are still selected
        const newExerciseIds = new Set(newExercises.map(e => e.id));
        let nextSets = activeSets.filter(s => newExerciseIds.has(s.exerciseId));
        
        // Add 1 default set for newly selected exercises
        newExercises.forEach(ex => {
            if (!activeSets.some(s => s.exerciseId === ex.id)) {
                nextSets.push({
                    id: Math.random().toString(),
                    exerciseId: ex.id,
                    exerciseName: ex.name,
                    exerciseImage: ex.images?.[0],
                    setNumber: 1,
                    weight: '',
                    reps: '',
                    type: 'Normal'
                });
            }
        });

        // Re-number the sets
        let exCountMap: Record<number, number> = {};
        nextSets = nextSets.map(s => {
            exCountMap[s.exerciseId] = (exCountMap[s.exerciseId] || 0) + 1;
            return { ...s, setNumber: exCountMap[s.exerciseId] };
        });

        setActiveSets(nextSets);
        setShowExerciseSelector(false);
    };

    const addSetToExercise = (exerciseId: number) => {
        const existingSets = activeSets.filter(s => s.exerciseId === exerciseId);
        if (existingSets.length === 0) return;
        
        const lastSet = existingSets[existingSets.length - 1];
        const newSet: LogSet = {
            id: Math.random().toString(),
            exerciseId,
            exerciseName: lastSet.exerciseName,
            exerciseImage: lastSet.exerciseImage,
            setNumber: lastSet.setNumber + 1,
            weight: lastSet.weight, // Copy previous weight
            reps: lastSet.reps, // Copy previous reps
            type: 'Normal'
        };

        // Insert it right after the last set of this exercise
        const insertIndex = activeSets.lastIndexOf(lastSet) + 1;
        const nextSets = [...activeSets];
        nextSets.splice(insertIndex, 0, newSet);
        setActiveSets(nextSets);
    };

    const removeSet = (id: string) => {
        let nextSets = activeSets.filter(s => s.id !== id);
        // Re-number
        let exCountMap: Record<number, number> = {};
        nextSets = nextSets.map(s => {
            exCountMap[s.exerciseId] = (exCountMap[s.exerciseId] || 0) + 1;
            return { ...s, setNumber: exCountMap[s.exerciseId] };
        });
        setActiveSets(nextSets);
    };

    const updateSet = (id: string, field: keyof LogSet, value: string) => {
        setActiveSets(prev => prev.map(s => s.id === id ? { ...s, [field]: value } : s));
    };

    const getNextType = (currentType: string) => {
        const types = ['Normal', 'Warmup', 'Drop', 'Super', 'Failure'];
        const idx = types.indexOf(currentType || 'Normal');
        return types[(idx + 1) % types.length];
    };

    const getTypeColor = (type: string) => {
        switch (type) {
            case 'Warmup': return { bg: colors.tint.orangeBg, text: colors.tint.orangeText };
            case 'Drop': return { bg: colors.tint.redBg, text: colors.tint.redText };
            case 'Super': return { bg: colors.tint.purpleBg, text: colors.tint.purpleText };
            case 'Failure': return { bg: colors.tint.accentBg, text: colors.tint.accentText };
            default: return { bg: 'transparent', text: colors.text.tertiary };
        }
    };

    const getTypeName = (type: string) => {
        switch (type) {
            case 'Warmup': return 'Warmup';
            case 'Drop': return 'Drop';
            case 'Super': return 'Super';
            case 'Failure': return 'Failure';
            default: return 'Normal';
        }
    };

    const renderCalendar = () => {
        const start = startOfMonth(selectedDate);
        const end = endOfMonth(selectedDate);
        const days = eachDayOfInterval({
          start: startOfWeek(start, { weekStartsOn: 0 }),
          end: endOfWeek(end, { weekStartsOn: 0 })
        });
    
        return (
          <View style={styles.calendarGrid}>
            {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, idx) => (
              <Text key={`label-${idx}`} style={[styles.calendarDayLabel, { color: colors.text.tertiary }]}>{d}</Text>
            ))}
            {days.map((day, idx) => {
              const isSelected = isSameDay(day, selectedDate);
              const isCurrentMonth = isSameMonth(day, selectedDate);
              const isFuture = isAfter(startOfDay(day), startOfDay(new Date()));
    
              return (
                <TouchableOpacity
                  key={`day-${idx}`}
                  disabled={isFuture}
                  style={styles.calendarDay}
                  onPress={() => setSelectedDate(day)}
                  accessibilityRole="button"
                  accessibilityLabel={format(day, 'd MMMM yyyy')}
                  accessibilityState={{ selected: isSelected, disabled: isFuture }}
                >
                  <View style={[styles.calendarDayCircle, isSelected && { backgroundColor: colors.accent.primary }]}>
                    <Text style={[
                      styles.calendarDayText,
                      { color: isCurrentMonth ? colors.text.primary : colors.text.tertiary },
                      isFuture && { color: colors.text.disabled },
                      isSelected && { color: colors.text.inverse }
                    ]}>
                      {format(day, 'd')}
                    </Text>
                  </View>
                </TouchableOpacity>
              );
            })}
          </View>
        );
    };

    const uniqueExerciseIds = Array.from(new Set(activeSets.map(s => s.exerciseId)));

    return (
        <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
            <View style={[styles.container, { backgroundColor: colors.background.primary }]}>
                <View style={[styles.header, { backgroundColor: colors.background.primary }]}>
                    <TouchableOpacity
                        onPress={onClose}
                        style={[styles.navBack, { backgroundColor: colors.background.elevated }]}
                        accessibilityRole="button"
                        accessibilityLabel="Close"
                    >
                        <Ionicons name="close" size={22} color={colors.text.primary} />
                    </TouchableOpacity>
                    <Text style={[styles.headerTitle, { color: colors.text.primary }]}>Log past workout</Text>
                    <View style={{ width: 44 }} />
                </View>

                <KeyboardAwareScreen
                    style={styles.container}
                    contentContainerStyle={styles.mainContent}
                    footer={
                        <View style={[styles.footer, { paddingBottom: bottomSpace, backgroundColor: colors.background.primary, borderTopColor: colors.border.primary }]}>
                            {step === 1 ? (
                                <Button title="Next: add exercises" onPress={() => setStep(2)} style={styles.footerButton} textStyle={styles.footerButtonText} />
                            ) : (
                                <View style={{ flexDirection: 'row', gap: 12 }}>
                                    <Button title="Back" onPress={() => setStep(1)} style={{ ...styles.footerButton, flex: 1, backgroundColor: colors.background.elevated }} textStyle={{ ...styles.footerButtonText, color: colors.text.primary }} />
                                    <Button title="Save workout" onPress={handleSave} style={{ ...styles.footerButton, flex: 2 }} textStyle={styles.footerButtonText} />
                                </View>
                            )}
                        </View>
                    }
                >
                    {step === 1 && (
                        <View>
                            {/* CALENDAR SECTION */}
                            <View style={[styles.card, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                                <View style={styles.calendarHeader}>
                                    <Text style={[styles.monthText, { color: colors.text.primary }]}>
                                        {format(selectedDate, 'MMMM yyyy')}
                                    </Text>
                                    <View style={{ flexDirection: 'row', gap: 8 }}>
                                        <TouchableOpacity
                                            style={[styles.monthButton, { backgroundColor: colors.background.elevated }]}
                                            onPress={() => setSelectedDate(subMonths(selectedDate, 1))}
                                            accessibilityRole="button"
                                            accessibilityLabel="Previous month"
                                        >
                                            <Ionicons name="chevron-back" size={20} color={colors.text.primary} />
                                        </TouchableOpacity>
                                        <TouchableOpacity
                                            style={[styles.monthButton, { backgroundColor: colors.background.elevated }]}
                                            onPress={() => setSelectedDate(addMonths(selectedDate, 1))}
                                            accessibilityRole="button"
                                            accessibilityLabel="Next month"
                                        >
                                            <Ionicons name="chevron-forward" size={20} color={colors.text.primary} />
                                        </TouchableOpacity>
                                    </View>
                                </View>
                                {renderCalendar()}
                            </View>

                            {/* BASIC INFO */}
                            <View style={styles.section}>
                                <View style={styles.row}>
                                    <View style={[styles.formGroup, { flex: 2 }]}>
                                        <Text style={[styles.label, { color: colors.text.tertiary }]}>Workout name</Text>
                                        <TextInput
                                            style={[styles.input, { color: colors.text.primary, backgroundColor: colors.background.card, borderColor: colors.border.primary }]}
                                            value={workoutName}
                                            onChangeText={setWorkoutName}
                                            placeholder="e.g., Pull Day"
                                            placeholderTextColor={colors.text.tertiary}
                                        />
                                    </View>
                                    <View style={[styles.formGroup, { flex: 1 }]}>
                                        <Text style={[styles.label, { color: colors.text.tertiary }]}>Minutes</Text>
                                        <TextInput
                                            style={[styles.input, { color: colors.text.primary, backgroundColor: colors.background.card, borderColor: colors.border.primary }]}
                                            value={durationStr}
                                            onChangeText={setDurationStr}
                                            keyboardType="numeric"
                                            placeholder="45"
                                            placeholderTextColor={colors.text.tertiary}
                                        />
                                    </View>
                                </View>
                            </View>

                            {/* NOTES */}
                            <View style={styles.section}>
                                <Text style={[styles.label, { color: colors.text.tertiary }]}>Notes (optional)</Text>
                                <TextInput
                                    style={[styles.input, { color: colors.text.primary, backgroundColor: colors.background.card, borderColor: colors.border.primary, height: 96, textAlignVertical: 'top' }]}
                                    value={notes}
                                    onChangeText={setNotes}
                                    multiline
                                    placeholder="How did it feel?"
                                    placeholderTextColor={colors.text.tertiary}
                                />
                            </View>
                        </View>
                    )}

                    {step === 2 && (
                        <View>
                            {/* EXERCISES (Active.tsx Style) */}
                            <View style={styles.section}>
                                <Text style={[styles.sectionTitle, { color: colors.text.primary }]}>Exercises</Text>

                        {uniqueExerciseIds.map((exId) => {
                            const sets = activeSets.filter(s => s.exerciseId === exId);
                            const exerciseName = sets[0]?.exerciseName || 'Unknown Exercise';

                            return (
                                <View key={exId} style={[styles.exerciseCard, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                                    {/* Exercise Header */}
                                    <View style={[styles.exerciseHeaderContainer, { borderBottomColor: colors.border.primary }]}>
                                        <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center' }}>
                                            {sets[0]?.exerciseImage ? (
                                                <Image
                                                    source={{ uri: sets[0].exerciseImage }}
                                                    style={styles.exerciseImage}
                                                />
                                            ) : (
                                                <View style={[styles.exerciseTile, { backgroundColor: colors.tint.accentBg }]}>
                                                    <Ionicons name="barbell" size={20} color={colors.tint.accentText} />
                                                </View>
                                            )}
                                            <View style={styles.exerciseHeaderContent}>
                                                <Text style={[styles.exerciseTitle, { color: colors.text.primary }]}>{exerciseName}</Text>
                                            </View>
                                        </View>

                                        <TouchableOpacity
                                            style={[styles.headerAddBtn, { backgroundColor: colors.background.elevated }]}
                                            onPress={() => addSetToExercise(exId)}
                                            accessibilityRole="button"
                                            accessibilityLabel="Add set"
                                        >
                                            <Ionicons name="add" size={22} color={colors.tint.accentText} />
                                        </TouchableOpacity>
                                    </View>

                                    <View style={styles.tableBlock}>
                                        <View style={styles.tableHeader}>
                                            <Text style={[styles.col, { flex: 0.8, color: colors.text.tertiary }]}>Set / type</Text>
                                            <Text style={[styles.col, { flex: 1, color: colors.text.tertiary }]}>kg</Text>
                                            <Text style={[styles.col, { flex: 1, color: colors.text.tertiary }]}>Reps</Text>
                                            <Text style={[styles.col, { flex: 0.5, color: colors.text.tertiary }]}></Text>
                                        </View>

                                        {sets.map((set) => {
                                            const isSpecial = set.type && set.type !== 'Normal';
                                            const typeColor = getTypeColor(set.type);

                                            return (
                                                <View key={set.id} style={styles.setRow}>
                                                    <TouchableOpacity
                                                        style={[styles.setNumberBtn, { flex: 0.8 }]}
                                                        onPress={() => updateSet(set.id, 'type', getNextType(set.type))}
                                                    >
                                                        <Text style={[styles.setNumberText, { color: colors.text.primary }]}>{set.setNumber}</Text>
                                                        {isSpecial ? (
                                                            <View style={[styles.setTypeBadge, { backgroundColor: typeColor.bg }]}>
                                                                <Text style={[styles.setTypeText, { color: typeColor.text }]}>{getTypeName(set.type)}</Text>
                                                            </View>
                                                        ) : (
                                                            <Text style={{ fontSize: 11, color: colors.text.tertiary, marginTop: 2 }}>Normal</Text>
                                                        )}
                                                    </TouchableOpacity>

                                                    <TextInput
                                                        style={[styles.tableInput, { flex: 1, backgroundColor: colors.background.elevated, color: colors.text.primary, borderColor: colors.border.primary }]}
                                                        keyboardType="numeric"
                                                        placeholder="0"
                                                        placeholderTextColor={colors.text.tertiary}
                                                        value={set.weight}
                                                        onChangeText={(v) => updateSet(set.id, 'weight', v)}
                                                    />
                                                    <TextInput
                                                        style={[styles.tableInput, { flex: 1, backgroundColor: colors.background.elevated, color: colors.text.primary, borderColor: colors.border.primary }]}
                                                        keyboardType="numeric"
                                                        placeholder="0"
                                                        placeholderTextColor={colors.text.tertiary}
                                                        value={set.reps}
                                                        onChangeText={(v) => updateSet(set.id, 'reps', v)}
                                                    />
                                                    <TouchableOpacity
                                                        style={{ flex: 0.5, height: 44, alignItems: 'center', justifyContent: 'center' }}
                                                        onPress={() => removeSet(set.id)}
                                                        accessibilityRole="button"
                                                        accessibilityLabel="Remove set"
                                                    >
                                                        <Ionicons name="trash-outline" size={20} color={colors.tint.redText} />
                                                    </TouchableOpacity>
                                                </View>
                                            );
                                        })}
                                    </View>
                                </View>
                            );
                        })}

                        <TouchableOpacity
                            style={[styles.addNewExerciseBtn, { backgroundColor: colors.tint.accentBg, borderColor: colors.tint.accentBorder }]}
                            onPress={() => setShowExerciseSelector(true)}
                        >
                            <Ionicons name="add" size={22} color={colors.tint.accentText} />
                            <Text style={[styles.addNewExerciseText, { color: colors.tint.accentText }]}>Add exercise</Text>
                        </TouchableOpacity>
                    </View>
                    </View>
                    )}
                </KeyboardAwareScreen>
            </View>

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
                        buttonLabel="Add Selected"
                    />
                </View>
            </Modal>
        </Modal>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    mainContent: {
        padding: spacing.xl,
        paddingTop: spacing.sm,
        paddingBottom: 40,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: spacing.xl,
        paddingTop: modalTopPadding,
        paddingBottom: 12,
    },
    navBack: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
    },
    headerTitle: {
        fontFamily: fonts.heading,
        fontSize: 20,
    },
    section: {
        marginBottom: spacing.xl,
    },
    sectionTitle: {
        fontFamily: fonts.heading,
        fontSize: 18,
        marginBottom: spacing.md,
    },
    row: { flexDirection: 'row', gap: spacing.md },
    formGroup: { flex: 1 },
    label: {
        fontSize: 13,
        fontWeight: '600',
        marginBottom: 8,
    },
    input: {
        borderRadius: 16,
        padding: 16,
        fontSize: 16,
        borderWidth: 1,
    },
    card: {
        padding: spacing.lg,
        borderRadius: 24,
        borderWidth: 1,
        marginBottom: spacing.xl,
    },

    // Calendar Styles
    calendarHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
        paddingLeft: 8,
    },
    monthText: { fontFamily: fonts.heading, fontSize: 18 },
    monthButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
    },
    calendarGrid: { flexDirection: 'row', flexWrap: 'wrap' },
    calendarDayLabel: {
        width: (width - spacing.xl * 2 - spacing.lg * 2 - 16) / 7,
        textAlign: 'center',
        fontSize: 12,
        fontWeight: '600',
        marginBottom: 8,
    },
    calendarDay: {
        width: (width - spacing.xl * 2 - spacing.lg * 2 - 16) / 7,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
    },
    calendarDayCircle: {
        width: 38,
        height: 38,
        borderRadius: 19,
        alignItems: 'center',
        justifyContent: 'center',
    },
    calendarDayText: { fontSize: 14, fontWeight: '600' },

    // Exercise Card Styles
    exerciseCard: {
        marginBottom: 14,
        borderRadius: 22,
        borderWidth: 1,
        overflow: 'hidden',
    },
    exerciseHeaderContainer: {
        flexDirection: 'row',
        padding: 14,
        borderBottomWidth: 1,
        marginBottom: spacing.md,
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    exerciseImage: {
        width: 44,
        height: 44,
        borderRadius: 14,
        marginRight: 12,
    },
    exerciseTile: {
        width: 44,
        height: 44,
        borderRadius: 14,
        marginRight: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    exerciseHeaderContent: {
        flex: 1,
    },
    exerciseTitle: {
        fontFamily: fonts.heading,
        fontSize: 17,
    },
    headerAddBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        marginLeft: 8,
        alignItems: 'center',
        justifyContent: 'center',
    },
    tableBlock: {
        paddingHorizontal: spacing.md,
        paddingBottom: spacing.sm,
    },
    tableHeader: {
        flexDirection: 'row',
        marginBottom: spacing.sm,
    },
    col: {
        textAlign: 'center',
        fontSize: 13,
        fontWeight: '500',
    },
    setRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 8,
    },
    setNumberBtn: {
        minHeight: 44,
        alignItems: 'center',
        justifyContent: 'center',
    },
    setNumberText: {
        fontFamily: fonts.heading,
        fontSize: 15,
    },
    setTypeBadge: {
        paddingHorizontal: 8,
        paddingVertical: 2,
        borderRadius: 999,
        marginTop: 2,
    },
    setTypeText: {
        fontSize: 11,
        fontWeight: '600',
    },
    tableInput: {
        borderRadius: 14,
        textAlign: 'center',
        paddingVertical: 0,
        height: 44,
        marginHorizontal: 4,
        borderWidth: 1,
        fontSize: 16,
        fontWeight: '600',
    },
    addNewExerciseBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        height: 50,
        borderRadius: 25,
        borderWidth: 1,
    },
    addNewExerciseText: {
        fontSize: 15,
        fontWeight: '700',
        marginLeft: 6,
    },

    footer: {
        paddingHorizontal: spacing.xl,
        paddingVertical: spacing.lg,
        borderTopWidth: 1,
    },
    footerButton: {
        minHeight: 52,
        paddingVertical: 0,
        borderRadius: 26,
        shadowOpacity: 0,
        elevation: 0,
    },
    footerButtonText: {
        fontSize: 16,
        letterSpacing: 0,
    },
});
