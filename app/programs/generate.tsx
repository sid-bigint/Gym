import { Ionicons } from '@expo/vector-icons';
import { router, Stack } from 'expo-router';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ExerciseDetailsModal } from '../../src/components/ExerciseDetailsModal';
import { ExerciseSelector } from '../../src/components/ExerciseSelector';
import { CardioPicker } from '../../src/components/workout/CardioPicker';
import { DayCard } from '../../src/components/workout/DayCard';
import { EquipmentPicker } from '../../src/components/workout/EquipmentPicker';
import { Chip, TipBox, WeekBars } from '../../src/components/workout/parts';
import { PlanOptions } from '../../src/components/workout/PlanOptions';
import { Select, SelectOption, Tiles } from '../../src/components/workout/Select';
import { EditableDose, SwapSheet } from '../../src/components/workout/SwapSheet';
import { fonts, spacing } from '../../src/constants/theme';
import { cardioFits } from '../../src/engine/cardio';
import { Goal, GOAL_ORDER, GOALS } from '../../src/engine/goals';
import { buildPlan, extraItem, Level, Plan, PlanItem, PlanParams, rebuildDay, Split, splitFits, swapItem, withDay } from '../../src/engine/planner';
import { dayTemplate, rankSplits, SPLIT_ORDER, splitDays, SPLITS } from '../../src/engine/splits';
import { writeTechnique } from '../../src/engine/technique';
import { useTrainingHistory } from '../../src/services/trainingHistory';
import { useAlertStore } from '../../src/store/useAlertStore';
import { useTheme } from '../../src/store/useTheme';
import { TrainingPrefs, useTrainingPrefs } from '../../src/store/useTrainingPrefs';
import { useUserStore } from '../../src/store/useUserStore';
import { useWorkoutStore } from '../../src/store/useWorkoutStore';
import type { Exercise } from '../../src/types';

const LEVELS: { value: Level; label: string; hint: string }[] = [
    { value: 'beginner', label: 'Beginner', hint: 'Under 6 months of regular training' },
    { value: 'intermediate', label: 'Intermediate', hint: 'About 6 months to 2 years' },
    { value: 'advanced', label: 'Advanced', hint: 'More than 2 years' },
];
const DAYS = [2, 3, 4, 5, 6];
const MINUTES = [30, 45, 60, 75, 90];

const GOAL_OPTIONS: SelectOption<Goal>[] = GOAL_ORDER.map(value => ({
    value, label: GOALS[value].label, hint: GOALS[value].hint, icon: GOALS[value].icon, detail: GOALS[value].changes.join('. ') + '.',
}));

const closest = (options: number[], value: number) => options.reduce((a, b) => (Math.abs(b - value) < Math.abs(a - value) ? b : a));

/** First visit: start from what the user already told the app during setup. */
function startingAnswers(): TrainingPrefs {
    const { update, ...prefs } = useTrainingPrefs.getState();
    if (prefs.saved) return prefs;
    const user = useUserStore.getState().user;
    const goal: Goal = user?.goal === 'cut' ? 'cut' : user?.goal === 'bulk' ? 'bulk' : prefs.goal;
    return {
        ...prefs, goal, ...GOALS[goal].defaults,
        days: user?.workoutFrequency ? closest(DAYS, user.workoutFrequency) : prefs.days,
        minutes: user?.workoutDuration ? closest(MINUTES, user.workoutDuration) : prefs.minutes,
    };
}

export default function GenerateWorkoutScreen() {
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);
    const insets = useSafeAreaInsets();
    const library = useWorkoutStore(s => s.exercises);
    const loadExercises = useWorkoutStore(s => s.loadExercises);
    const createProgram = useWorkoutStore(s => s.createProgram);
    const foodGoal = useUserStore(s => s.user?.goal);
    const history = useTrainingHistory(library);

    const [answers, setAnswers] = useState<TrainingPrefs>(startingAnswers);
    const [plan, setPlan] = useState<Plan<Exercise> | null>(null);
    const [seed, setSeed] = useState(0);
    const [saving, setSaving] = useState(false);
    const [edit, setEdit] = useState<{ day: number; item: number | 'cardio' } | null>(null);
    const [adding, setAdding] = useState<number | null>(null);
    const [details, setDetails] = useState<Exercise | null>(null);
    const [showWeek, setShowWeek] = useState(false);
    const scroll = useRef<ScrollView>(null);

    useEffect(() => {
        if (library.length === 0) loadExercises();
    }, [library.length, loadExercises]);

    // Back goes from the plan to the questions first.
    useEffect(() => {
        if (!plan) return;
        const sub = BackHandler.addEventListener('hardwareBackPress', () => { setPlan(null); return true; });
        return () => sub.remove();
    }, [plan]);

    const hasPlan = plan !== null;
    useEffect(() => { scroll.current?.scrollTo({ y: 0, animated: false }); }, [hasPlan]);

    const set = (change: Partial<TrainingPrefs>) => setAnswers(a => {
        const next = { ...a, ...change };
        if (!cardioFits(next.cardio, next.minutes)) next.cardio = Math.floor(next.minutes / 15) * 5;
        // A split that does not work with the new number of days falls back to the recommendation.
        return next.split !== 'auto' && !splitFits(next.split, next.days) ? { ...next, split: 'auto' } : next;
    });

    const splits = useMemo(
        () => rankSplits({ days: answers.days, level: answers.level, goal: answers.goal, focus: answers.focus }),
        [answers.days, answers.level, answers.goal, answers.focus]
    );
    const splitOptions = useMemo((): SelectOption<Split | 'auto'>[] => {
        const tiles = (split: Split, days: number) => SPLITS[split].weeks[days]!.map(key => dayTemplate(key).short);
        const fits = splits.map(({ split, fit, reasons }, i): SelectOption<Split> => ({
            value: split, label: SPLITS[split].label, hint: SPLITS[split].hint, icon: SPLITS[split].icon, tiles: tiles(split, answers.days), detail: reasons.join(' · '),
            badge: fit === 'best' ? 'Best for you' : fit === 'good' ? 'Good fit' : undefined, strong: fit === 'best',
            group: i === 0 ? `Works with ${answers.days} days` : undefined,
        }));
        const others = SPLIT_ORDER.filter(split => !splitFits(split, answers.days)).map((split, i): SelectOption<Split> => {
            const days = splitDays(split);
            return {
                value: split, label: SPLITS[split].label, hint: SPLITS[split].hint, icon: SPLITS[split].icon,
                badge: `${days.length > 1 ? `${days[0]}-${days[days.length - 1]}` : days[0]} days`, detail: `Tap to switch to ${closest(days, answers.days)} days`,
                group: i === 0 ? 'Needs another number of days' : undefined,
            };
        });
        return [{ value: 'auto', label: 'Choose for me', hint: `Takes the best one: ${SPLITS[splits[0].split].label}`, icon: 'sparkles' }, ...fits, ...others];
    }, [splits, answers.days]);
    const activeSplit = answers.split === 'auto' ? splits[0].split : answers.split;

    const paramsFor = (nextSeed: number): PlanParams => ({
        split: answers.split, days: answers.days, have: new Set(answers.equipment), minutes: answers.minutes, level: answers.level, goal: answers.goal,
        focus: answers.focus, avoid: answers.avoid, cardio: answers.cardio, pump: answers.pump, supersets: answers.supersets, volume: answers.volume, prefer: answers.prefer,
        includeIds: answers.favourites, excludeIds: new Set(answers.never), history, seed: nextSeed,
    });

    const build = (nextSeed: number) => {
        useTrainingPrefs.getState().update({ ...answers, saved: true });
        const next = buildPlan(library, paramsFor(nextSeed));
        if (next.days.length === 0) {
            useAlertStore.getState().showAlert('No plan possible', 'Your equipment and sore spots leave too few exercises. Try adding equipment or removing a sore spot.');
            return;
        }
        setSeed(nextSeed);
        setPlan(next);
    };

    const save = async () => {
        if (!plan || saving) return;
        setSaving(true);
        try {
            // The name in the id groups the days into one program: ai|Name|Timestamp
            const programId = `ai|${plan.name.replace(/\|/g, '-')}|${Date.now()}`;
            await createProgram(programId, plan.days.map(day => ({
                name: day.name,
                exercises: [
                    ...day.items.map(i => ({ exerciseId: i.exercise.id, sets: i.sets, reps: i.repsMin, repsMax: i.repsMax, restSeconds: i.restSeconds, technique: writeTechnique(i) })),
                    ...(day.cardio ? [{ exerciseId: day.cardio.exercise.id, sets: 1, reps: day.cardio.minutes, repsMax: day.cardio.minutes }] : []),
                ],
            })));
            useAlertStore.getState().showAlert('Plan saved', `${plan.name} is in your workouts. Your weights will be suggested from what you lift.`, [
                { text: 'See my workouts', style: 'default', onPress: () => router.replace('/(tabs)/routines') },
            ]);
        } catch (error) {
            console.error('Failed to save plan', error);
            useAlertStore.getState().showAlert('Could not save', 'Something went wrong while saving the plan. Please try again.');
        } finally {
            setSaving(false);
        }
    };

    // ─── Changing one exercise of the plan ───
    const editDay = edit && plan ? plan.days[edit.day] : undefined;
    const editCardio = edit?.item === 'cardio' ? editDay?.cardio : undefined;
    const editItem = edit && editDay && edit.item !== 'cardio' ? editDay.items[edit.item] : undefined;
    const changeItems = (items: PlanItem<Exercise>[], day = edit!.day) => setPlan(p => p && withDay(p, day, items, paramsFor(seed)));
    const changeDose = (dose: EditableDose) => {
        if (!plan || !edit || !editDay) return;
        if (editCardio) setPlan(withDay(plan, edit.day, editDay.items, paramsFor(seed), { ...editCardio, minutes: dose.repsMin }));
        // Both halves of a superset have the same number of sets.
        else changeItems(editDay.items.map((x, i) => (i === edit.item ? { ...x, ...dose } : x.superset && x.superset === editItem?.superset ? { ...x, sets: dose.sets } : x)));
    };

    const goal = GOALS[answers.goal];
    const foodTip = answers.goal === 'cut' && foodGoal !== 'cut' ? 'Losing fat happens mostly through food, and your food goal is not set to lose weight. You can change it in Profile, under Goals and calories.'
        : answers.goal === 'bulk' && foodGoal !== 'bulk' ? 'Growing needs a bit more food, and your food goal is not set to gain. You can change it in Profile, under Goals and calories.' : null;

    const questions = (
        <>
            <Section title="What is your goal?" styles={styles}>
                <Select title="Your goal" hint="It changes your reps, rests, amount of work and extras" value={answers.goal} options={GOAL_OPTIONS} onChange={value => set({ goal: value, ...GOALS[value].defaults })} />
                <View style={styles.changes}>
                    {goal.changes.map(text => (
                        <View key={text} style={styles.change}>
                            <Ionicons name="checkmark-circle" size={18} color={colors.tint.accentText} />
                            <Text style={styles.changeText}>{text}</Text>
                        </View>
                    ))}
                </View>
                {foodTip && <TipBox text={foodTip} />}
            </Section>
            <Section title="How long have you trained?" hint={LEVELS.find(l => l.value === answers.level)?.hint} styles={styles}>
                <View style={styles.row}>
                    {LEVELS.map(l => <Chip key={l.value} grow label={l.label} selected={answers.level === l.value} onPress={() => set({ level: l.value })} />)}
                </View>
            </Section>
            <Section title="Days per week" styles={styles}>
                <View style={styles.row}>
                    {DAYS.map(d => <Chip key={d} grow label={String(d)} selected={answers.days === d} onPress={() => set({ days: d })} />)}
                </View>
            </Section>
            <Section title="Minutes per workout" styles={styles}>
                <View style={styles.row}>
                    {MINUTES.map(n => <Chip key={n} grow label={String(n)} selected={answers.minutes === n} onPress={() => set({ minutes: n })} />)}
                </View>
            </Section>
            <Section title="Workout split" hint="How your week is divided" styles={styles}>
                <Select
                    title="Workout split" hint={`${SPLIT_ORDER.length} ways to divide your week, sorted for you`} value={answers.split} options={splitOptions}
                    shown={answers.split === 'auto' ? { label: SPLITS[activeSplit].label, hint: `Chosen for you. ${splits[0].reasons[0]}` } : undefined}
                    onChange={split => set(split === 'auto' || splitFits(split, answers.days) ? { split } : { split, days: closest(splitDays(split), answers.days) })}
                />
                <Tiles numbered tiles={SPLITS[activeSplit].weeks[answers.days]!.map(key => dayTemplate(key).short)} />
            </Section>
            <Section title="Cardio at the end?" hint="Counts towards your workout time. The app picks what suits each day" styles={styles}>
                <CardioPicker value={answers.cardio} onChange={cardio => set({ cardio })} allowed={n => cardioFits(n, answers.minutes)} />
            </Section>
            <Section title="What equipment do you have?" hint="Body weight exercises are always possible" styles={styles}>
                <EquipmentPicker value={answers.equipment} onChange={equipment => set({ equipment })} />
            </Section>
            <PlanOptions answers={answers} onChange={set} library={library} />
        </>
    );

    const result = plan && (
        <>
            <View style={styles.hero}>
                <View style={styles.heroTag}>
                    <Ionicons name={GOALS[plan.goal].icon as React.ComponentProps<typeof Ionicons>['name']} size={14} color={colors.accent.primary} />
                    <Text style={styles.heroTagText}>{GOALS[plan.goal].label}</Text>
                </View>
                <Text style={styles.heroTitle}>{SPLITS[plan.split].label}</Text>
                <Text style={styles.heroText}>{plan.days.length} days a week, up to {answers.minutes} minutes each</Text>
                <View style={styles.stats}>
                    {[
                        [plan.days.reduce((s, d) => s + d.items.reduce((n, i) => n + i.sets, 0), 0), 'sets a week'],
                        [new Set(plan.days.flatMap(d => d.items.map(i => i.exercise.id))).size, 'exercises'],
                        [`${plan.week.filter(w => w.status !== 'low').length}/${plan.week.length}`, 'muscles covered'],
                    ].map(([value, label]) => (
                        <View key={label} style={styles.stat}>
                            <Text style={styles.statValue}>{value}</Text>
                            <Text style={styles.statLabel}>{label}</Text>
                        </View>
                    ))}
                </View>
            </View>

            {plan.notes.map(note => <TipBox key={note} text={note} />)}

            <View style={styles.panel}>
                <TouchableOpacity style={styles.panelHeader} onPress={() => setShowWeek(v => !v)} accessibilityRole="button" accessibilityState={{ expanded: showWeek }}>
                    <View style={{ flex: 1 }}>
                        <Text style={styles.panelTitle}>Your week by muscle</Text>
                        <Text style={styles.muted}>{showWeek ? 'Sets a week, next to the target' : 'See how many sets each muscle gets'}</Text>
                    </View>
                    <Ionicons name={showWeek ? 'chevron-up' : 'chevron-down'} size={20} color={colors.text.tertiary} />
                </TouchableOpacity>
                {showWeek && <WeekBars week={plan.week} />}
            </View>

            {plan.days.map((day, d) => (
                <DayCard
                    key={`${day.key}-${d}`} day={day} number={d + 1} startOpen={d === 0}
                    onDetails={setDetails}
                    onEdit={item => setEdit({ day: d, item })}
                    onAdd={() => setAdding(d)}
                    onShuffle={() => { const next = seed + 1 + d; setSeed(next); setPlan(rebuildDay(plan, d, library, paramsFor(next))); }}
                />
            ))}
        </>
    );

    return (
        <View style={[styles.container, { paddingTop: insets.top }]}>
            <Stack.Screen options={{ headerShown: false }} />
            <View style={styles.header}>
                <TouchableOpacity style={styles.back} onPress={() => (plan ? setPlan(null) : router.back())} accessibilityRole="button" accessibilityLabel="Go back">
                    <Ionicons name="arrow-back" size={20} color={colors.text.primary} />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>{plan ? 'Your plan' : 'Build a plan'}</Text>
                <View style={{ width: 44 }} />
            </View>

            <ScrollView ref={scroll} contentContainerStyle={[styles.content, plan && styles.contentPlan]} showsVerticalScrollIndicator={false}>
                {result || questions}
            </ScrollView>

            <View style={[styles.footer, { paddingBottom: insets.bottom + 12 }]}>
                {plan ? (
                    <>
                        <TouchableOpacity style={[styles.button, styles.secondary]} onPress={() => build(seed + 7)} accessibilityRole="button">
                            <Ionicons name="shuffle" size={19} color={colors.text.primary} />
                            <Text style={[styles.buttonText, { color: colors.text.primary }]}>Another</Text>
                        </TouchableOpacity>
                        <TouchableOpacity style={[styles.button, styles.primary, { flex: 1.6 }]} onPress={save} disabled={saving} accessibilityRole="button">
                            {saving ? <ActivityIndicator color={colors.text.inverse} /> : <Text style={[styles.buttonText, { color: colors.text.inverse }]}>Save plan</Text>}
                        </TouchableOpacity>
                    </>
                ) : (
                    <TouchableOpacity style={[styles.button, styles.primary]} onPress={() => build(0)} disabled={library.length === 0} accessibilityRole="button">
                        {library.length === 0
                            ? <ActivityIndicator color={colors.text.inverse} />
                            : <><Ionicons name="sparkles" size={19} color={colors.text.inverse} /><Text style={[styles.buttonText, { color: colors.text.inverse }]}>Build my plan</Text></>}
                    </TouchableOpacity>
                )}
            </View>

            <SwapSheet
                exercise={editCardio?.exercise ?? editItem?.exercise ?? null}
                excludeIds={editDay?.items.map(i => i.exercise.id) ?? []}
                dose={editCardio ? { sets: 1, repsMin: editCardio.minutes, repsMax: editCardio.minutes, restSeconds: 0 } : editItem}
                onDose={changeDose}
                onClose={() => setEdit(null)}
                onSwap={(exercise, reason) => {
                    if (!plan || !edit || !editDay) return;
                    if (editCardio) setPlan(withDay(plan, edit.day, editDay.items, paramsFor(seed), { ...editCardio, exercise, why: reason }));
                    else changeItems(editDay.items.map((x, i) => (i === edit.item ? { ...swapItem(x, exercise, reason, paramsFor(seed)), sets: x.sets } : x)));
                    setEdit(null);
                }}
                onRemove={editCardio ? () => {
                    setPlan(p => p && { ...p, days: p.days.map((d, i) => (i === edit!.day ? { ...d, cardio: undefined, minutes: d.minutes - editCardio.minutes } : d)) });
                    setEdit(null);
                } : editDay && editDay.items.length > 1 ? () => {
                    changeItems(editDay.items.filter((_, i) => i !== edit!.item));
                    setEdit(null);
                } : undefined}
            />

            <Modal visible={adding !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setAdding(null)}>
                <View style={{ flex: 1, backgroundColor: colors.background.primary }}>
                    {adding !== null && plan && (
                        <ExerciseSelector
                            alreadyIn={plan.days[adding].items.map(i => i.exercise.id)}
                            buttonLabel="Add to this day"
                            onClose={() => setAdding(null)}
                            onSelect={exercises => {
                                changeItems([...plan.days[adding].items, ...exercises.map(e => extraItem(e, paramsFor(seed)))], adding);
                                setAdding(null);
                            }}
                        />
                    )}
                </View>
            </Modal>
            <ExerciseDetailsModal visible={!!details} exercise={details} onClose={() => setDetails(null)} />
        </View>
    );
}

function Section({ title, hint, styles, children }: { title: string; hint?: string; styles: ReturnType<typeof createStyles>; children: React.ReactNode }) {
    return (
        <View style={{ gap: 12 }}>
            <View>
                <Text style={styles.sectionTitle}>{title}</Text>
                {!!hint && <Text style={styles.muted}>{hint}</Text>}
            </View>
            {children}
        </View>
    );
}

const createStyles = (colors: any) => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background.primary },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.xl, paddingVertical: 10 },
    headerTitle: { fontFamily: fonts.heading, fontSize: 20, lineHeight: 26, color: colors.text.primary },
    back: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.background.card, borderWidth: 1, borderColor: colors.border.primary, alignItems: 'center', justifyContent: 'center' },
    content: { paddingHorizontal: spacing.xl, paddingTop: 8, paddingBottom: 28, gap: 28 },
    contentPlan: { gap: 14 },
    sectionTitle: { fontFamily: fonts.heading, fontSize: 18, lineHeight: 24, color: colors.text.primary },
    muted: { fontSize: 13, lineHeight: 18, color: colors.text.tertiary },
    row: { flexDirection: 'row', gap: 8 },
    changes: { gap: 8, paddingHorizontal: 4 },
    change: { flexDirection: 'row', gap: 10 },
    changeText: { flex: 1, fontSize: 14, lineHeight: 19, color: colors.text.secondary },
    hero: { backgroundColor: colors.accent.primary, borderRadius: 26, padding: 18, gap: 6 },
    heroTag: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: colors.text.inverse, paddingHorizontal: 11, paddingVertical: 6, borderRadius: 14, marginBottom: 4 },
    heroTagText: { fontSize: 13, fontWeight: '700', color: colors.accent.primary },
    heroTitle: { fontFamily: fonts.heading, fontSize: 28, lineHeight: 34, color: colors.text.inverse },
    heroText: { fontSize: 14, lineHeight: 20, color: colors.tint.heroSub },
    stats: { flexDirection: 'row', gap: 8, marginTop: 12 },
    stat: { flex: 1, backgroundColor: 'rgba(0,0,0,0.08)', borderRadius: 16, paddingVertical: 11, paddingHorizontal: 6, alignItems: 'center' },
    statValue: { fontFamily: fonts.heading, fontSize: 20, lineHeight: 25, color: colors.text.inverse },
    statLabel: { fontSize: 12, lineHeight: 16, color: colors.tint.heroSub, textAlign: 'center' },
    panel: { backgroundColor: colors.background.card, borderWidth: 1, borderColor: colors.border.primary, borderRadius: 24, padding: 16, gap: 16 },
    panelHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    panelTitle: { fontFamily: fonts.heading, fontSize: 17, lineHeight: 23, color: colors.text.primary },
    footer: { flexDirection: 'row', gap: 10, paddingHorizontal: spacing.xl, paddingTop: 12, backgroundColor: colors.background.secondary, borderTopWidth: 1, borderTopColor: colors.border.primary },
    button: { flex: 1, height: 54, borderRadius: 27, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
    primary: { backgroundColor: colors.accent.primary },
    secondary: { backgroundColor: colors.background.elevated },
    buttonText: { fontSize: 16, fontWeight: '700' },
});
