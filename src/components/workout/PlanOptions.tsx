/** "Make it yours": everything beyond the basic questions, folded away until someone wants it. */
import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Modal, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { fonts } from '../../constants/theme';
import type { Focus, Preference, SoreSpot, Volume } from '../../engine/planner';
import { useTheme } from '../../store/useTheme';
import type { TrainingPrefs } from '../../store/useTrainingPrefs';
import type { Exercise } from '../../types';
import { ExerciseSelector } from '../ExerciseSelector';
import { Chip } from './parts';

const VOLUMES: { value: Volume; label: string; hint: string }[] = [
    { value: 'less', label: 'Less', hint: 'About a quarter fewer sets. Good for busy or tired weeks' },
    { value: 'normal', label: 'Normal', hint: 'What suits your level and goal' },
    { value: 'more', label: 'More', hint: 'About a quarter more sets. Only if you sleep and eat well' },
];
const PREFER: { value: Preference; label: string }[] = [
    { value: 'any', label: 'Mix' }, { value: 'free', label: 'Free weights' }, { value: 'machines', label: 'Machines' },
];
const FOCUS: { value: Focus; label: string }[] = [
    { value: 'chest', label: 'Chest' }, { value: 'back', label: 'Back' }, { value: 'shoulders', label: 'Shoulders' }, { value: 'arms', label: 'Arms' },
    { value: 'quads', label: 'Quads' }, { value: 'hamstrings', label: 'Hamstrings' }, { value: 'glutes', label: 'Glutes' }, { value: 'calves', label: 'Calves' }, { value: 'core', label: 'Abs' },
];
const SORE: { value: SoreSpot; label: string }[] = [
    { value: 'shoulders', label: 'Shoulders' }, { value: 'elbows', label: 'Elbows' }, { value: 'lower_back', label: 'Lower back' }, { value: 'knees', label: 'Knees' },
];
const MAX_FOCUS = 3;

const toggle = <T,>(list: T[], value: T, max = 99) => (list.includes(value) ? list.filter(v => v !== value) : [...list, value].slice(-max));

interface PlanOptionsProps {
    answers: TrainingPrefs;
    onChange: (change: Partial<TrainingPrefs>) => void;
    library: Exercise[];
}

export function PlanOptions({ answers, onChange, library }: PlanOptionsProps) {
    const { colors } = useTheme();
    const [open, setOpen] = useState(false);
    const [picking, setPicking] = useState<'favourites' | 'never' | null>(null);

    const chosen = [
        answers.volume !== 'normal' && `${answers.volume} work`,
        answers.prefer !== 'any' && (answers.prefer === 'free' ? 'free weights' : 'machines'),
        answers.pump && 'pump finisher',
        answers.supersets && 'supersets',
        answers.focus.length > 0 && `extra ${answers.focus.map(f => FOCUS.find(x => x.value === f)?.label.toLowerCase()).join(' and ')}`,
        answers.avoid.length > 0 && 'sore spots',
        answers.favourites.length > 0 && `${answers.favourites.length} favourite${answers.favourites.length > 1 ? 's' : ''}`,
        answers.never.length > 0 && `${answers.never.length} left out`,
    ].filter(Boolean).join(', ');

    const title = (text: string, hint?: string) => (
        <View>
            <Text style={[styles.title, { color: colors.text.primary }]}>{text}</Text>
            {!!hint && <Text style={[styles.hint, { color: colors.text.tertiary }]}>{hint}</Text>}
        </View>
    );
    const switchRow = (icon: React.ComponentProps<typeof Ionicons>['name'], label: string, hint: string, value: boolean, set: (on: boolean) => void) => (
        <View style={styles.switchRow}>
            <View style={[styles.icon, { backgroundColor: colors.background.elevated }]}>
                <Ionicons name={icon} size={20} color={colors.text.secondary} />
            </View>
            <View style={{ flex: 1 }}>{title(label, hint)}</View>
            <Switch
                value={value} onValueChange={set} accessibilityLabel={label}
                trackColor={{ false: colors.border.primary, true: colors.tint.accentBorder }} thumbColor={value ? colors.accent.primary : colors.text.tertiary}
            />
        </View>
    );
    const exerciseList = (key: 'favourites' | 'never', add: string) => (
        <View style={styles.wrap}>
            {answers[key].map(id => library.find(e => e.id === id)).filter((e): e is Exercise => !!e).map(e => (
                <TouchableOpacity
                    key={e.id}
                    style={[styles.pill, { backgroundColor: colors.background.elevated }]}
                    onPress={() => onChange({ [key]: answers[key].filter(id => id !== e.id) })}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${e.name}`}
                >
                    <Text style={[styles.pillText, { color: colors.text.primary }]} numberOfLines={1}>{e.name}</Text>
                    <Ionicons name="close" size={15} color={colors.text.tertiary} />
                </TouchableOpacity>
            ))}
            <Chip label={add} icon="add" selected={false} onPress={() => setPicking(key)} />
        </View>
    );

    return (
        <View style={[styles.panel, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
            <TouchableOpacity style={styles.header} onPress={() => setOpen(v => !v)} accessibilityRole="button" accessibilityState={{ expanded: open }}>
                <View style={[styles.icon, { backgroundColor: colors.tint.purpleBg }]}>
                    <Ionicons name="options" size={20} color={colors.tint.purpleText} />
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={[styles.heading, { color: colors.text.primary }]}>Make it yours</Text>
                    <Text style={[styles.hint, { color: colors.text.tertiary }]}>{chosen ? chosen[0].toUpperCase() + chosen.slice(1) : 'Amount of work, extras, favourites and more'}</Text>
                </View>
                <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={20} color={colors.text.tertiary} />
            </TouchableOpacity>

            {open && (
                <>
                    <View style={styles.block}>
                        {title('How much work?', VOLUMES.find(v => v.value === answers.volume)?.hint)}
                        <View style={styles.row}>
                            {VOLUMES.map(v => <Chip key={v.value} grow label={v.label} selected={answers.volume === v.value} onPress={() => onChange({ volume: v.value })} />)}
                        </View>
                    </View>
                    <View style={styles.block}>
                        {title('What do you like to train with?')}
                        <View style={styles.row}>
                            {PREFER.map(p => <Chip key={p.value} grow label={p.label} selected={answers.prefer === p.value} onPress={() => onChange({ prefer: p.value })} />)}
                        </View>
                    </View>
                    {switchRow('flame-outline', 'Pump finisher', 'Ends with 15-25 light reps and short rests', answers.pump, pump => onChange({ pump }))}
                    {switchRow('link-outline', 'Supersets', 'Two small exercises back to back, saves time', answers.supersets, supersets => onChange({ supersets }))}
                    <View style={styles.block}>
                        {title('Extra attention', `Up to ${MAX_FOCUS} muscles get more sets`)}
                        <View style={styles.wrap}>
                            {FOCUS.map(f => <Chip key={f.value} label={f.label} selected={answers.focus.includes(f.value)} onPress={() => onChange({ focus: toggle(answers.focus, f.value, MAX_FOCUS) })} />)}
                        </View>
                    </View>
                    <View style={styles.block}>
                        {title('Anything sore?', 'Exercises that often bother it are left out')}
                        <View style={styles.wrap}>
                            {SORE.map(s => <Chip key={s.value} label={s.label} selected={answers.avoid.includes(s.value)} onPress={() => onChange({ avoid: toggle(answers.avoid, s.value) })} />)}
                        </View>
                    </View>
                    <View style={styles.block}>
                        {title('Always include', 'Your favourites get a place in the week')}
                        {exerciseList('favourites', 'Add favourite')}
                    </View>
                    <View style={styles.block}>
                        {title('Never include', 'Left out of plans and suggestions in the whole app')}
                        {exerciseList('never', 'Leave one out')}
                    </View>
                </>
            )}

            <Modal visible={picking !== null} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setPicking(null)}>
                <View style={{ flex: 1, backgroundColor: colors.background.primary }}>
                    {picking && (
                        <ExerciseSelector
                            initialSelected={answers[picking]}
                            buttonLabel="Done"
                            onClose={() => setPicking(null)}
                            onSelect={exercises => {
                                const ids = exercises.map(e => e.id);
                                const other = picking === 'never' ? 'favourites' : 'never';
                                onChange({ [picking]: ids, [other]: answers[other].filter(id => !ids.includes(id)) });
                                setPicking(null);
                            }}
                        />
                    )}
                </View>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    panel: { borderWidth: 1, borderRadius: 24, padding: 14, gap: 22 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    heading: { fontFamily: fonts.heading, fontSize: 18, lineHeight: 24 },
    icon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    title: { fontSize: 15, fontWeight: '600', lineHeight: 20 },
    hint: { fontSize: 13, lineHeight: 18 },
    block: { gap: 10 },
    row: { flexDirection: 'row', gap: 8 },
    wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    switchRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    pill: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 46, maxWidth: '100%', paddingHorizontal: 14, borderRadius: 23 },
    pillText: { fontSize: 14, fontWeight: '600', flexShrink: 1 },
});
