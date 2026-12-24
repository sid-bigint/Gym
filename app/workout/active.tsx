import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, View, Text, StyleSheet, TextInput, TouchableOpacity, Modal, Image } from 'react-native';
import { Stack, router } from 'expo-router';
import { useWorkoutStore } from '../../src/store/useWorkoutStore';
import { useTheme } from '../../src/store/useTheme';
import { useScreenPadding } from '../../src/store/useScreenPadding';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAlertStore } from '../../src/store/useAlertStore';
import { ExerciseDetailsModal } from '../../src/components/ExerciseDetailsModal';
import { ExerciseSelector } from '../../src/components/ExerciseSelector';
import { RestTimerOverlay } from '../../src/components/RestTimerOverlay';
import { spacing, fonts } from '../../src/constants/theme';
import { KeyboardAwareScreen } from '../../src/components/KeyboardAwareScreen';
import { KeyboardAwareModal } from '../../src/components/KeyboardAwareModal';
import { restText, SuggestionList, TechniqueTag } from '../../src/components/workout/parts';
import { EffortBar } from '../../src/components/workout/EffortBar';
import { LiveBodyCard } from '../../src/components/body/cards';
import { SwapSheet } from '../../src/components/workout/SwapSheet';
import { effortLabel } from '../../src/engine/effort';
import { profileOf } from '../../src/engine/profile';
import type { LoadStatus } from '../../src/engine/progression';
import { defaultRest, suggestNext } from '../../src/engine/session';
import { useTrainingHistory } from '../../src/services/trainingHistory';
import { maxLevelFor, useEquipmentSet, useTrainingPrefs } from '../../src/store/useTrainingPrefs';
import { readTechnique } from '../../src/engine/technique';
import { useSuggestable } from '../../src/hooks/useSuggestable';
import type { Exercise } from '../../src/types';

const ADVICE_ICON: Record<LoadStatus, React.ComponentProps<typeof Ionicons>['name']> = {
    first: 'flag-outline', up: 'trending-up', hold: 'repeat', lighter: 'trending-down', back: 'time-outline',
};

export default function ActiveWorkoutScreen() {
    const { activeWorkout, updateActiveSet, toggleActiveSet, rateActiveSet, finishActiveWorkout, cancelActiveWorkout, addActiveSet, addActiveExercise, swapActiveExercise, removeActiveExercise, removeActiveSet, exercises } = useWorkoutStore();
    const level = useTrainingPrefs(s => s.level);
    const askEffort = useTrainingPrefs(s => s.askEffort);
    /** The set the app is asking about; the note appears once it is answered. */
    const [rating, setRating] = useState<{ exerciseId: number; setNumber: number; note?: string; extraRest: number } | null>(null);
    const have = useEquipmentSet();
    const suggestable = useSuggestable();
    const history = useTrainingHistory(exercises);
    const [swapId, setSwapId] = useState<number | null>(null);
    const [showIdeas, setShowIdeas] = useState(false);
    const { colors } = useTheme();
    const { safeTop } = useScreenPadding();
    const insets = useSafeAreaInsets();
    const [elapsedTime, setElapsedTime] = useState('0:00');
    const [showFinishModal, setShowFinishModal] = useState(false);
    const [saving, setSaving] = useState(false);
    const [showAddExerciseModal, setShowAddExerciseModal] = useState(false);
    const [notes, setNotes] = useState('');
    const [detailExercise, setDetailExercise] = useState<any>(null);

    // Rest Timer State
    const [showRestTimer, setShowRestTimer] = useState(false);
    const [restDuration, setRestDuration] = useState(60);
    const [restKey, setRestKey] = useState(0); // new key = fresh countdown for each finished set

    // Finishing opens the summary itself, so the effect below must not also go back.
    const finishing = React.useRef(false);

    // Leaves the screen once there is no workout, for example after cancelling.
    useEffect(() => {
        if (!activeWorkout) {
            if (finishing.current) return;
            if (router.canGoBack()) router.back();
            else router.replace('/(tabs)');
            return;
        }

        const interval = setInterval(() => {
            const elapsed = Math.floor((Date.now() - activeWorkout.startTime) / 1000);
            const mins = Math.floor(elapsed / 60);
            const secs = elapsed % 60;
            setElapsedTime(`${mins}:${secs < 10 ? '0' : ''}${secs}`);
        }, 1000);

        return () => clearInterval(interval);
    }, [activeWorkout]);

    // The answer stays readable for a while and then makes room again.
    const answered = !!rating?.note;
    useEffect(() => {
        if (!answered) return;
        const timer = setTimeout(() => setRating(null), 9000);
        return () => clearTimeout(timer);
    }, [answered]);

    // What to add, based on what is in the workout now.
    const activeSets = activeWorkout?.activeSets;
    const ideas = useMemo(() => {
        if (!activeSets || !showIdeas) return [];
        const sets = new Map<number, number>();
        activeSets.forEach(s => sets.set(s.exerciseId, (sets.get(s.exerciseId) ?? 0) + 1));
        const picked = [...sets].flatMap(([id, count]) => {
            const exercise = exercises.find(e => e.id === id);
            return exercise ? [{ exercise, sets: count }] : [];
        });
        return suggestNext({ picked, library: suggestable, have, history, limit: 4, maxLevel: maxLevelFor(level) });
    }, [activeSets, showIdeas, exercises, suggestable, have, history, level]);

    // Ensure exercises are loaded to enable details lookup
    useEffect(() => {
        if (exercises.length === 0) {
            useWorkoutStore.getState().loadExercises();
        }
    }, []);

    if (!activeWorkout) {
        return (
            <View style={[styles.container, { paddingTop: safeTop, backgroundColor: colors.background.primary }]}>
                <Text style={{ color: colors.text.primary }}>No active workout</Text>
            </View>
        );
    }

    const onFinishPress = () => {
        if (!activeWorkout.activeSets.some(s => s.completed)) {
            useAlertStore.getState().showAlert('No finished sets yet', 'Tick the sets you have done first. To leave without saving, use the X at the top left.');
            return;
        }
        setShowFinishModal(true);
    };

    const confirmFinish = async () => {
        // Saving takes a moment on slower phones; a second tap must not save the workout twice.
        if (finishing.current) return;
        finishing.current = true;
        setSaving(true);
        try {
            const workoutId = await finishActiveWorkout(notes);
            setShowFinishModal(false);
            if (workoutId) {
                router.replace({ pathname: '/workout/summary', params: { id: workoutId } });
            } else {
                router.replace('/(tabs)/routines');
            }
        } catch (e) {
            finishing.current = false;
            setSaving(false);
            console.error(e);
            useAlertStore.getState().showAlert("Error", "Failed to save workout");
        }
    };

    const handleCancel = () => {
        useAlertStore.getState().showAlert(
            "Cancel workout",
            "Are you sure? Progress will be lost.",
            [
                { text: "No", style: "cancel" },
                {
                    text: "Yes, cancel",
                    style: "destructive",
                    onPress: () => {
                        cancelActiveWorkout();
                    }
                }
            ]
        );
    };

    const getNextType = (currentType?: string) => {
        const types = ['Normal', 'Warmup', 'Drop', 'Super', 'Failure'];
        const idx = types.indexOf(currentType || 'Normal');
        return types[(idx + 1) % types.length];
    };

    const getTypeColors = (type?: string) => {
        switch (type) {
            case 'Warmup': return { bg: colors.tint.orangeBg, text: colors.tint.orangeText };
            case 'Drop': return { bg: colors.tint.redBg, text: colors.tint.redText };
            case 'Super': return { bg: colors.tint.purpleBg, text: colors.tint.purpleText };
            case 'Failure': return { bg: colors.tint.accentBg, text: colors.tint.accentText };
            default: return { bg: 'transparent', text: colors.text.tertiary };
        }
    };

    const uniqueExerciseIds = Array.from(new Set(activeWorkout.activeSets.map(s => s.exerciseId)));

    /** The sets of the exercise that is done back to back with this one, if any. */
    const partnerSets = (exerciseId: number) => {
        const technique = activeWorkout.activeSets.find(s => s.exerciseId === exerciseId)?.technique;
        if (!readTechnique(technique).superset) return [];
        return activeWorkout.activeSets.filter(s => s.technique === technique && s.exerciseId !== exerciseId);
    };

    const ratedIndex = rating ? activeWorkout.activeSets.findIndex(s => s.exerciseId === rating.exerciseId && s.setNumber === rating.setNumber && s.completed) : -1;
    const ratedSet = activeWorkout.activeSets[ratedIndex];
    const ratedExercise = exercises.find(e => e.id === ratedSet?.exerciseId);

    // The next set to do gets the accent outline. In a superset the two exercises take turns.
    const currentSetIndex = (() => {
        const next = activeWorkout.activeSets.findIndex(s => !s.completed);
        if (next < 0) return next;
        const set = activeWorkout.activeSets[next];
        const other = partnerSets(set.exerciseId).find(s => !s.completed);
        return other && other.setNumber < set.setNumber ? activeWorkout.activeSets.indexOf(other) : next;
    })();

    return (
        <View style={[styles.container, { paddingTop: safeTop, backgroundColor: colors.background.primary }]}>
            <Stack.Screen options={{ headerShown: false }} />

            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity
                    onPress={handleCancel}
                    style={[styles.cancelButton, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}
                    accessibilityRole="button"
                    accessibilityLabel="Cancel workout"
                >
                    <Ionicons name="close" size={22} color={colors.text.primary} />
                </TouchableOpacity>
                <View style={styles.headerCenter}>
                    <Text style={[styles.headerTitle, { color: colors.text.tertiary }]} numberOfLines={1}>{activeWorkout.routineName}</Text>
                    <Text style={[styles.timer, { color: colors.tint.accentText }]}>{elapsedTime}</Text>
                </View>
                <TouchableOpacity
                    onPress={onFinishPress}
                    style={[styles.finishButton, { backgroundColor: colors.accent.primary }]}
                    accessibilityRole="button"
                    accessibilityLabel="Finish workout"
                >
                    <Text style={[styles.finishButtonText, { color: colors.text.inverse }]}>Finish</Text>
                </TouchableOpacity>
            </View>

            {/* The rest timer is the footer, so the list shrinks above it instead of being covered. */}
            <KeyboardAwareScreen
                contentContainerStyle={[styles.content, { paddingBottom: showRestTimer || rating ? 0 : insets.bottom }]}
                footer={
                    <>
                        {rating && ratedSet && (
                            <EffortBar
                                setNumber={rating.setNumber}
                                timed={!!ratedExercise && profileOf(ratedExercise).timed}
                                value={ratedSet.effort}
                                note={rating.note}
                                paddingBottom={showRestTimer ? 0 : Math.max(insets.bottom, 10) + 8}
                                onClose={() => setRating(null)}
                                onChange={() => setRating({ ...rating, note: undefined })}
                                onRate={effort => {
                                    const next = rateActiveSet(ratedIndex, effort);
                                    if (!next) return setRating(null);
                                    // After an all-out set the running rest gets longer, but only once.
                                    if (next.extraRest > rating.extraRest && showRestTimer) setRestDuration(d => d + next.extraRest - rating.extraRest);
                                    const last = !activeWorkout.activeSets.some(s => s.exerciseId === ratedSet.exerciseId && !s.completed);
                                    setRating({ ...rating, note: last ? 'Saved. Your next workout will use it' : next.note, extraRest: Math.max(next.extraRest, rating.extraRest) });
                                }}
                            />
                        )}
                        <RestTimerOverlay
                            key={restKey}
                            visible={showRestTimer}
                            duration={restDuration}
                            onClose={() => setShowRestTimer(false)}
                            onAddSeconds={(s) => setRestDuration(prev => prev + s)}
                        />
                    </>
                }
            >
                {activeWorkout.activeSets.length > 0 && <LiveBodyCard sets={activeWorkout.activeSets} />}
                {uniqueExerciseIds.map((exId) => {
                    const sets = activeWorkout.activeSets.filter(s => s.exerciseId === exId);
                    const exerciseName = sets[0]?.exerciseName || 'Unknown Exercise';
                    const completedCount = sets.filter(s => s.completed).length;
                    const advice = activeWorkout.advice?.[exId];
                    const full = exercises.find(e => e.id === exId);
                    const range = sets.find(s => s.repsMin);
                    const goal = range ? ` · ${range.repsMax && range.repsMax > range.repsMin! ? `${range.repsMin}-${range.repsMax}` : range.repsMin} ${{ reps: 'reps', sec: 'sec', min: 'min' }[full ? profileOf(full).unit : 'reps']}` : '';
                    const isCardio = !!full && profileOf(full).unit === 'min';
                    const extra = readTechnique(sets[0]?.technique);
                    const partner = partnerSets(exId);
                    const rest = range?.restSeconds ?? (full ? defaultRest(profileOf(full)) : 60);

                    return (
                        <View key={exId} style={[styles.exerciseCard, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                            {/* Exercise Header */}
                            <TouchableOpacity
                                activeOpacity={0.7}
                                style={styles.exerciseHeader}
                                onPress={() => {
                                    const fullEx = exercises.find(e => e.id === exId);
                                    if (fullEx) setDetailExercise(fullEx);
                                }}
                                accessibilityRole="button"
                                accessibilityLabel={`${exerciseName}, tap for info`}
                            >
                                {sets[0]?.exerciseImage ? (
                                    <Image source={{ uri: sets[0].exerciseImage }} style={styles.thumbnail} />
                                ) : (
                                    <View style={[styles.thumbnail, styles.centered, { backgroundColor: colors.tint.accentBg }]}>
                                        <Ionicons name="barbell-outline" size={26} color={colors.tint.accentText} />
                                    </View>
                                )}
                                <View style={styles.exerciseHeaderContent}>
                                    {extra.technique === 'pump' && <TechniqueTag kind="pump" />}
                                    {partner.length > 0 && <TechniqueTag kind="superset" />}
                                    <Text style={[styles.exerciseTitle, { color: colors.text.primary }]} numberOfLines={2}>{exerciseName}</Text>
                                    <Text style={[styles.exerciseSubtitle, { color: colors.text.tertiary }]}>
                                        {completedCount} of {sets.length} {isCardio ? (sets.length === 1 ? 'round' : 'rounds') : sets.length === 1 ? 'set' : 'sets'} done{goal}
                                    </Text>
                                </View>
                                <TouchableOpacity
                                    style={[styles.swapButton, styles.centered, { backgroundColor: colors.background.elevated }]}
                                    onPress={() => setSwapId(exId)}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Swap or remove ${exerciseName}`}
                                >
                                    <Ionicons name="swap-horizontal" size={20} color={colors.text.primary} />
                                </TouchableOpacity>
                            </TouchableOpacity>

                            {partner.length > 0 && (
                                <Text style={[styles.pairText, { color: colors.tint.blueText }]}>
                                    Take turns with {partner[0].exerciseName}. Rest only after both.
                                </Text>
                            )}
                            {advice && (
                                <View style={[styles.advice, { backgroundColor: advice.status === 'up' ? colors.tint.accentBg : colors.background.elevated }]}>
                                    <Ionicons name={ADVICE_ICON[advice.status]} size={16} color={colors.tint.accentText} />
                                    <Text style={[styles.adviceText, { color: colors.text.secondary }]}>
                                        {advice.note}.{advice.stuck ? ' No progress for a while: another version could help, tap the arrows.' : ''}
                                    </Text>
                                </View>
                            )}

                            <View style={styles.tableHeader}>
                                <Text style={[styles.col, styles.typeCol, { color: colors.text.tertiary }]}>SET</Text>
                                {!isCardio && <Text style={[styles.col, styles.inputCol, { color: colors.text.tertiary }]}>KG</Text>}
                                <Text style={[styles.col, styles.inputCol, { color: colors.text.tertiary }]}>{isCardio ? 'MINUTES' : full && profileOf(full).timed ? 'SEC' : 'REPS'}</Text>
                                <View style={styles.checkCol} />
                            </View>

                            {sets.map((set, idx) => {
                                const globalIndex = activeWorkout.activeSets.indexOf(set);
                                const typeColors = getTypeColors(set.type);
                                const isSpecial = !!set.type && set.type !== 'Normal';
                                const isCurrent = globalIndex === currentSetIndex;
                                const inputColors = {
                                    color: colors.text.primary,
                                    backgroundColor: set.completed ? 'transparent' : colors.background.primary,
                                    borderColor: set.completed ? 'transparent' : colors.border.primary,
                                };

                                return (
                                    <View
                                        key={idx}
                                        style={[
                                            styles.setRow,
                                            { borderColor: colors.border.primary },
                                            isCurrent && { backgroundColor: colors.background.elevated, borderColor: colors.accent.primary },
                                            set.completed && { backgroundColor: colors.tint.accentBg, borderColor: colors.tint.accentBorder },
                                        ]}
                                    >
                                        <TouchableOpacity
                                            style={[styles.setNumberBtn, styles.typeCol]}
                                            onPress={() => updateActiveSet(globalIndex, 'type', getNextType(set.type))}
                                            onLongPress={() => {
                                                useAlertStore.getState().showAlert('Delete set', `Delete set ${set.setNumber}?`, [
                                                    { text: 'Cancel', style: 'cancel' },
                                                    { text: 'Delete', style: 'destructive', onPress: () => removeActiveSet(globalIndex) }
                                                ]);
                                            }}
                                            accessibilityRole="button"
                                            accessibilityLabel={`Set ${set.setNumber}, ${set.type || 'Normal'}`}
                                            accessibilityHint="Tap to change the set type, hold to delete the set"
                                        >
                                            <Text style={[styles.setNumberText, { color: set.completed ? colors.tint.accentText : colors.text.primary }]}>{set.setNumber}</Text>
                                            <View style={[styles.setTypeBadge, { backgroundColor: typeColors.bg, borderColor: isSpecial ? typeColors.text : 'transparent' }]}>
                                                <Text style={[styles.setTypeText, { color: typeColors.text }]} numberOfLines={1}>{set.effort && !isSpecial ? effortLabel(set.effort) : set.type || 'Normal'}</Text>
                                            </View>
                                        </TouchableOpacity>

                                        {!isCardio && <TextInput
                                            style={[styles.input, styles.inputCol, inputColors]}
                                            keyboardType="numeric"
                                            placeholder="0"
                                            placeholderTextColor={colors.text.tertiary}
                                            value={set.weight}
                                            onChangeText={(v) => updateActiveSet(globalIndex, 'weight', v)}
                                            accessibilityLabel={`Set ${set.setNumber} weight in kg`}
                                        />}
                                        <TextInput
                                            style={[styles.input, styles.inputCol, inputColors]}
                                            keyboardType="numeric"
                                            placeholder="0"
                                            placeholderTextColor={colors.text.tertiary}
                                            value={set.reps}
                                            onChangeText={(v) => updateActiveSet(globalIndex, 'reps', v)}
                                            accessibilityLabel={`Set ${set.setNumber} reps`}
                                        />
                                        <TouchableOpacity
                                            style={[
                                                styles.checkButton,
                                                styles.checkCol,
                                                { backgroundColor: set.completed ? colors.accent.primary : isCurrent ? colors.border.primary : colors.background.elevated }
                                            ]}
                                            onPress={() => {
                                                // Trigger Rest Timer if marking as complete
                                                // First half of a superset: go straight to the other exercise.
                                                const goOn = partner.some(p => p.setNumber === set.setNumber && !p.completed);
                                                if (!set.completed && rest > 0 && !goOn) {
                                                    setRestDuration(rest);
                                                    setRestKey(k => k + 1);
                                                    setShowRestTimer(true);
                                                }
                                                toggleActiveSet(globalIndex);
                                                const ask = askEffort && !set.completed && !isCardio && set.type !== 'Warmup' && Number(set.reps) > 0;
                                                setRating(ask ? { exerciseId: exId, setNumber: set.setNumber, extraRest: 0 } : null);
                                            }}
                                            accessibilityRole="checkbox"
                                            accessibilityState={{ checked: set.completed }}
                                            accessibilityLabel={`Finish set ${set.setNumber}`}
                                        >
                                            <Ionicons
                                                name="checkmark-sharp"
                                                size={22}
                                                color={set.completed ? colors.text.inverse : isCurrent ? colors.tint.accentText : colors.text.tertiary}
                                            />
                                        </TouchableOpacity>
                                    </View>
                                );
                            })}

                            <TouchableOpacity
                                style={styles.addSetBtn}
                                onPress={() => addActiveSet(exId, exerciseName)}
                                accessibilityRole="button"
                                accessibilityLabel={`Add set to ${exerciseName}`}
                            >
                                <Ionicons name="add" size={18} color={colors.tint.accentText} />
                                <Text style={[styles.addSetText, { color: colors.tint.accentText }]}>{isCardio ? 'Add round' : 'Add set'}</Text>
                                {rest > 0 && <Text style={[styles.restHint, { color: colors.text.tertiary }]}>rest {restText(rest)}</Text>}
                            </TouchableOpacity>
                        </View>
                    );
                })}

                <TouchableOpacity
                    style={[styles.addNewExerciseBtn, { borderColor: colors.text.disabled }]}
                    onPress={() => setShowAddExerciseModal(true)}
                    accessibilityRole="button"
                >
                    <Ionicons name="add" size={20} color={colors.tint.accentText} />
                    <Text style={[styles.addNewExerciseText, { color: colors.tint.accentText }]}>Add exercise</Text>
                </TouchableOpacity>

                <TouchableOpacity
                    style={styles.ideasButton}
                    onPress={() => setShowIdeas(v => !v)}
                    accessibilityRole="button"
                    accessibilityState={{ expanded: showIdeas }}
                >
                    <Ionicons name="bulb-outline" size={18} color={colors.text.secondary} />
                    <Text style={[styles.ideasText, { color: colors.text.secondary }]}>What should I do next?</Text>
                    <Ionicons name={showIdeas ? 'chevron-up' : 'chevron-down'} size={18} color={colors.text.tertiary} />
                </TouchableOpacity>
                {showIdeas && (
                    <View style={styles.ideas}>
                        {ideas.length > 0
                            ? <SuggestionList suggestions={ideas} onAdd={addActiveExercise} onDetails={setDetailExercise} />
                            : <Text style={[styles.adviceText, { color: colors.text.tertiary, textAlign: 'center' }]}>This workout is complete. Nothing important is missing.</Text>}
                    </View>
                )}
            </KeyboardAwareScreen>

            <SwapSheet
                exercise={swapId === null ? null : exercises.find(e => e.id === swapId) ?? null}
                excludeIds={uniqueExerciseIds}
                hint={swapId !== null && activeWorkout.activeSets.some(s => s.exerciseId === swapId && s.completed) ? 'Sets you already finished are kept. Only the open sets change.' : undefined}
                onClose={() => setSwapId(null)}
                onSwap={async (exercise: Exercise) => {
                    const from = swapId!;
                    setSwapId(null);
                    if (!activeWorkout.activeSets.some(s => s.exerciseId === from && !s.completed)) {
                        useAlertStore.getState().showAlert('Already done', 'Every set of this exercise is finished. Use Add exercise instead.');
                        return;
                    }
                    await swapActiveExercise(from, exercise);
                }}
                onRemove={() => {
                    const from = swapId!;
                    const done = activeWorkout.activeSets.some(s => s.exerciseId === from && s.completed);
                    setSwapId(null);
                    if (!done) return removeActiveExercise(from);
                    useAlertStore.getState().showAlert('Remove exercise?', 'You have finished sets here. They will not be saved.', [
                        { text: 'Keep', style: 'cancel' },
                        { text: 'Remove', style: 'destructive', onPress: () => removeActiveExercise(from) },
                    ]);
                }}
            />

            <ExerciseDetailsModal
                visible={!!detailExercise}
                exercise={detailExercise}
                onClose={() => setDetailExercise(null)}
            />

            {/* Add Exercise Modal */}
            <Modal
                visible={showAddExerciseModal}
                animationType="slide"
                presentationStyle="pageSheet"
                onRequestClose={() => setShowAddExerciseModal(false)}
            >
                <View style={{ flex: 1, backgroundColor: colors.background.primary }}>
                    <ExerciseSelector
                        onClose={() => setShowAddExerciseModal(false)}
                        alreadyIn={uniqueExerciseIds}
                        onSelect={async (selected) => {
                            setShowAddExerciseModal(false);
                            for (const ex of selected) await addActiveExercise(ex);
                        }}
                        multiSelect={true}
                        buttonLabel="Add to workout"
                        onExerciseLongPress={setDetailExercise}
                    />
                </View>
            </Modal>

            {/* Finish Workout Modal */}
            <Modal
                visible={showFinishModal}
                animationType="fade"
                transparent={true}
                onRequestClose={() => setShowFinishModal(false)}
            >
                <KeyboardAwareModal overlayStyle={styles.modalOverlay} contentStyle={styles.modalContent}>
                    <View style={[styles.confirmModal, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                        <Text style={[styles.confirmTitle, { color: colors.text.primary }]}>Finish workout</Text>
                        <Text style={[styles.confirmText, { color: colors.text.secondary }]}>
                            Great job! Add any notes for this session?
                        </Text>

                        <TextInput
                            style={[
                                styles.notesInput,
                                {
                                    backgroundColor: colors.background.elevated,
                                    color: colors.text.primary,
                                    borderColor: colors.border.primary
                                }
                            ]}
                            placeholder="Workout notes (optional)..."
                            placeholderTextColor={colors.text.tertiary}
                            multiline
                            numberOfLines={3}
                            value={notes}
                            onChangeText={setNotes}
                        />

                        <View style={styles.confirmButtons}>
                            <TouchableOpacity
                                style={[styles.confirmButton, { backgroundColor: colors.background.elevated }]}
                                onPress={() => setShowFinishModal(false)}
                            >
                                <Text style={[styles.confirmButtonText, { color: colors.text.primary }]}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.confirmButton, { backgroundColor: colors.accent.primary }]}
                                onPress={confirmFinish}
                                disabled={saving}
                            >
                                {saving
                                    ? <ActivityIndicator color={colors.text.inverse} />
                                    : <Text style={[styles.confirmButtonText, { color: colors.text.inverse }]}>Finish</Text>}
                            </TouchableOpacity>
                        </View>
                    </View>
                </KeyboardAwareModal>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    pairText: { fontSize: 13, lineHeight: 18, fontWeight: '600', marginBottom: 10 },
    swapButton: { width: 44, height: 44, borderRadius: 22 },
    advice: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 14, marginBottom: 12 },
    adviceText: { flex: 1, fontSize: 13, lineHeight: 18 },
    restHint: { fontSize: 13, marginLeft: 6 },
    ideasButton: { minHeight: 48, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
    ideasText: { fontSize: 15, fontWeight: '600' },
    ideas: { marginTop: 4, marginBottom: 20 },
    container: {
        flex: 1,
    },
    centered: {
        alignItems: 'center',
        justifyContent: 'center',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: spacing.md,
        paddingHorizontal: spacing.xl,
        paddingTop: spacing.sm,
        paddingBottom: 14,
    },
    headerCenter: {
        flex: 1,
        alignItems: 'center',
    },
    headerTitle: {
        fontSize: 13,
        lineHeight: 16,
    },
    timer: {
        fontFamily: fonts.heading,
        fontSize: 30,
        lineHeight: 36,
        fontVariant: ['tabular-nums'],
    },
    cancelButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    finishButton: {
        height: 44,
        paddingHorizontal: 20,
        borderRadius: 22,
        justifyContent: 'center',
    },
    finishButtonText: {
        fontSize: 15,
        fontWeight: '700',
    },
    content: {
        paddingHorizontal: spacing.xl,
        paddingTop: spacing.xs,
    },
    exerciseCard: {
        borderWidth: 1,
        borderRadius: 26,
        padding: 14,
        marginBottom: spacing.md,
    },
    exerciseHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.md,
        marginBottom: 14,
    },
    thumbnail: {
        width: 52,
        height: 52,
        borderRadius: 16,
    },
    exerciseHeaderContent: {
        flex: 1,
    },
    exerciseTitle: {
        fontFamily: fonts.heading,
        fontSize: 20,
        lineHeight: 24,
    },
    exerciseSubtitle: {
        fontSize: 13,
        marginTop: 2,
    },
    infoHint: {
        width: 34,
        height: 34,
        borderRadius: 17,
    },
    tableHeader: {
        flexDirection: 'row',
        gap: spacing.sm,
        marginBottom: spacing.sm,
        paddingHorizontal: 7,
    },
    col: {
        textAlign: 'center',
        fontSize: 11,
        fontWeight: '600',
        letterSpacing: 0.9,
    },
    typeCol: {
        width: 58,
    },
    inputCol: {
        flex: 1,
    },
    checkCol: {
        width: 50,
    },
    setRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: spacing.sm,
        marginBottom: spacing.sm,
        padding: 6,
        borderRadius: 18,
        borderWidth: 1,
    },
    setNumberBtn: {
        minHeight: 44,
        alignItems: 'center',
        justifyContent: 'center',
    },
    setNumberText: {
        fontSize: 15,
        fontWeight: '700',
    },
    setTypeBadge: {
        paddingHorizontal: 5,
        paddingVertical: 1,
        borderRadius: 8,
        borderWidth: 1,
        marginTop: 1,
    },
    setTypeText: {
        fontSize: 10,
        fontWeight: '700',
    },
    input: {
        height: 44,
        paddingVertical: 0,
        paddingHorizontal: 4,
        borderRadius: 12,
        borderWidth: 1,
        fontFamily: fonts.heading,
        fontSize: 20,
        textAlign: 'center',
        textAlignVertical: 'center',
        includeFontPadding: false,
    },
    checkButton: {
        height: 44,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    addSetBtn: {
        height: 44,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
        marginBottom: -6,
    },
    addSetText: {
        fontSize: 14,
        fontWeight: '600',
    },
    addNewExerciseBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: spacing.sm,
        height: 50,
        borderRadius: 18,
        borderWidth: 1.5,
        borderStyle: 'dashed',
    },
    addNewExerciseText: {
        fontSize: 15,
        fontWeight: '600',
    },
    modalOverlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: spacing.xl,
    },
    modalContent: {
        width: '100%',
    },
    confirmModal: {
        width: '100%',
        padding: spacing.xl,
        borderRadius: 28,
        borderWidth: 1,
    },
    confirmTitle: {
        fontFamily: fonts.heading,
        fontSize: 22,
        lineHeight: 28,
        marginBottom: spacing.xs,
    },
    confirmText: {
        fontSize: 14,
        lineHeight: 20,
        marginBottom: spacing.lg,
    },
    notesInput: {
        width: '100%',
        paddingVertical: spacing.md,
        paddingHorizontal: 14,
        borderRadius: 16,
        borderWidth: 1,
        marginBottom: spacing.lg,
        fontSize: 15,
        textAlignVertical: 'top',
        minHeight: 96,
    },
    confirmButtons: {
        flexDirection: 'row',
        gap: spacing.md,
        width: '100%',
    },
    confirmButton: {
        flex: 1,
        height: 50,
        borderRadius: 25,
        alignItems: 'center',
        justifyContent: 'center',
    },
    confirmButtonText: {
        fontSize: 16,
        fontWeight: '700',
    },
});
