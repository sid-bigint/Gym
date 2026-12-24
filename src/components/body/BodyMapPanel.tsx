/** The body map itself: this week, recovery, day by day and the last four weeks. Used on its own screen and in Progress. */
import { addDays, format } from 'date-fns';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { fonts } from '../../constants/theme';
import {
    alwaysBehind, Amount, AMOUNT_LABEL, amountOf, behind, bestFor, DAYS, MAIN_MUSCLES, MAP_ORDER, missing, MuscleMap, muscleNames, Rest, REST_LABEL, shown, todayTip, WEEKS,
} from '../../engine/muscleMap';
import { Muscle, MUSCLE_LABEL } from '../../engine/profile';
import { useMuscleMap } from '../../store/useMuscleMap';
import { useTheme } from '../../store/useTheme';
import { useTrainingPrefs } from '../../store/useTrainingPrefs';
import { useWorkoutStore } from '../../store/useWorkoutStore';
import type { Exercise } from '../../types';
import { TipBox } from '../workout/parts';
import { routineItems, useWorkoutStart } from '../workout/WorkoutPreview';
import { BodyPair, MuscleColors } from './BodyFigure';
import { heatColor, MAP_COLORS, PALETTES, restColor, UNTRAINED, usePalette } from './palette';
import { Card, CardHeader, ColorKey, MuscleRow, openMuscle, Swatch } from './parts';

type Tab = 'week' | 'rest' | 'days' | 'weeks';
const TABS: { id: Tab; label: string }[] = [{ id: 'week', label: 'This week' }, { id: 'rest', label: 'Recovery' }, { id: 'days', label: 'By day' }, { id: 'weeks', label: '4 weeks' }];
const RESTS: Rest[] = ['ready', 'nearly', 'resting', 'sore'];

const colorsOf = (pick: (muscle: Muscle) => string): MuscleColors => Object.fromEntries(MAP_ORDER.map(m => [m, pick(m)]));

interface TabProps { map: MuscleMap<Exercise>; now: number; width: number }

export function BodyMapPanel() {
    const { colors } = useTheme();
    const { map, now } = useMuscleMap();
    const screen = useWindowDimensions().width;
    const [tab, setTab] = useState<Tab>('week');
    // The screens around this have 20 on each side, the cards another 17.
    const width = Math.min(screen, 560) - 74;
    const View_ = { week: Week, rest: Recovery, days: ByDay, weeks: ByWeek }[tab];
    return (
        <View style={styles.panel}>
            <View style={[styles.tabs, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                {TABS.map(({ id, label }) => {
                    const on = tab === id;
                    return (
                        <TouchableOpacity
                            key={id} onPress={() => setTab(id)} style={[styles.tab, on && { backgroundColor: colors.accent.primary }]}
                            accessibilityRole="tab" accessibilityState={{ selected: on }}
                        >
                            <Text style={[styles.tabText, { color: on ? colors.text.inverse : colors.text.secondary }]} numberOfLines={1}>{label}</Text>
                        </TouchableOpacity>
                    );
                })}
            </View>
            {map ? <View_ map={map} now={now} width={width} /> : <ActivityIndicator style={styles.loading} color={colors.text.tertiary} />}
        </View>
    );
}

function Week({ map, width }: TabProps) {
    const palette = usePalette();
    const short = useMemo(() => behind(map), [map]);
    const body = useMemo(() => colorsOf(m => heatColor(palette, map[m].amount)), [map, palette]);
    const [all, setAll] = useState(false);
    const { colors } = useTheme();
    const reached = MAIN_MUSCLES.length - short.length;
    return (
        <>
            <Card>
                <BodyPair width={width * 0.92} colors={body} labels onPress={openMuscle} />
                <ColorKey items={AMOUNT_LABEL.map((label, i) => ({ label, color: heatColor(palette, i as Amount) }))} />
                <Text style={[styles.hint, { color: colors.text.tertiary }]}>Sets in the last 7 days. Tap a muscle to see more.</Text>
            </Card>
            <Card gap={2}>
                <CardHeader title={short.length > 0 ? 'Needs more sets' : 'Every goal reached'} note={`${reached} of ${MAIN_MUSCLES.length} done`} />
                {short.slice(0, all ? undefined : 4).map(s => <MuscleRow key={s.muscle} state={s} note={`${missing(s)} more`} />)}
                {short.length > 4 && !all && (
                    <TouchableOpacity style={styles.more} onPress={() => setAll(true)} accessibilityRole="button">
                        <Text style={[styles.moreText, { color: colors.tint.accentText }]}>Show {short.length - 4} more</Text>
                    </TouchableOpacity>
                )}
            </Card>
            <MapColorPicker />
        </>
    );
}

function MapColorPicker() {
    const { colors } = useTheme();
    const { mapColor, update } = useTrainingPrefs();
    return (
        <Card>
            <CardHeader title="Map colour" />
            <View style={styles.choices}>
                {MAP_COLORS.map(({ value, label }) => {
                    const on = mapColor === value;
                    return (
                        <TouchableOpacity
                            key={value} onPress={() => update({ mapColor: value })} accessibilityRole="radio" accessibilityState={{ checked: on }} accessibilityLabel={label}
                            style={[styles.choice, { backgroundColor: colors.background.elevated, borderColor: on ? colors.accent.primary : 'transparent' }]}
                        >
                            <View style={styles.choiceColors}>{PALETTES[value].heat.map(c => <Swatch key={c} color={c} width={11} height={18} radius={3} />)}</View>
                            <Text style={[styles.choiceText, { color: colors.text.primary }]}>{label}</Text>
                        </TouchableOpacity>
                    );
                })}
            </View>
        </Card>
    );
}

function Recovery({ map, now, width }: TabProps) {
    const { colors } = useTheme();
    const palette = usePalette();
    const routines = useWorkoutStore(s => s.routines);
    const { start, preview } = useWorkoutStart();
    const body = useMemo(() => colorsOf(m => restColor(palette, map[m].rest)), [map, palette]);
    const tip = useMemo(() => todayTip(map, now), [map, now]);
    const workout = useMemo(() => (tip.region ? bestFor(tip.region, routines.map(routine => ({ routine, items: routineItems(routine) }))) : null), [tip, routines]);
    const groups = RESTS.map(rest => ({ rest, muscles: MAIN_MUSCLES.filter(m => map[m].rest === rest) })).filter(g => g.muscles.length > 0);
    return (
        <>
            <Card>
                <BodyPair width={width * 0.92} colors={body} labels onPress={openMuscle} />
                <ColorKey items={(['resting', 'nearly', 'ready', 'sore'] as const).map(rest => ({ label: REST_LABEL[rest], color: restColor(palette, rest) }))} />
            </Card>
            <Card style={styles.tip}>
                <View style={{ flex: 1, gap: 2 }}>
                    <Text style={[styles.tipTitle, { color: colors.text.primary }]}>{tip.title}</Text>
                    <Text style={[styles.hint, { color: colors.text.tertiary, textAlign: 'left' }]}>{tip.detail}</Text>
                </View>
                {tip.region && (
                    <TouchableOpacity
                        style={[styles.go, { backgroundColor: colors.accent.primary }]} accessibilityRole="button"
                        accessibilityLabel={workout ? `Open ${workout.routine.name}` : 'Build a plan'}
                        onPress={() => (workout ? start(workout.routine) : router.push('/programs/generate'))}
                    >
                        <Text style={[styles.goText, { color: colors.text.inverse }]}>{workout ? 'Start' : 'Build a plan'}</Text>
                    </TouchableOpacity>
                )}
            </Card>
            <Card>
                {groups.map(({ rest, muscles }) => (
                    <View key={rest} style={styles.group}>
                        <View style={styles.groupLabel}>
                            <Swatch color={restColor(palette, rest)} />
                            <Text style={[styles.groupText, { color: colors.text.tertiary }]}>{REST_LABEL[rest]}</Text>
                        </View>
                        <Text style={[styles.groupMuscles, { color: colors.text.primary }]}>
                            {muscles.map((m, i) => (
                                <Text key={m} onPress={() => openMuscle(m)} accessibilityRole="link">{i === 0 ? MUSCLE_LABEL[m] : `, ${MUSCLE_LABEL[m].toLowerCase()}`}</Text>
                            ))}
                        </Text>
                    </View>
                ))}
                <Text style={[styles.hint, { color: colors.text.tertiary, textAlign: 'left' }]}>An estimate from your sets, how hard they were and the time since. Something sore? Tap it and mark it.</Text>
            </Card>
            {preview}
        </>
    );
}

/** Rows of muscles, columns of days or weeks. */
function Grid({ map, heads, cells, last, lastHead }: {
    map: MuscleMap<Exercise>; heads: { key: string; label: string; strong?: boolean }[];
    cells: (muscle: Muscle) => { sets: number; amount: Amount }[]; last?: (muscle: Muscle) => string; lastHead?: string;
}) {
    const { colors } = useTheme();
    const palette = usePalette();
    return (
        <View style={styles.grid}>
            <View style={styles.gridRow}>
                <Text style={[styles.gridHead, styles.gridLabel, { color: colors.text.tertiary }]}>Sets</Text>
                {heads.map(h => (
                    <Text key={h.key} numberOfLines={1} style={[styles.gridCell, styles.gridHead, { color: h.strong ? colors.text.primary : colors.text.tertiary, fontWeight: h.strong ? '700' : '500' }]}>{h.label}</Text>
                ))}
                {!!lastHead && <Text style={[styles.gridLast, styles.gridHead, { color: colors.text.tertiary }]}>{lastHead}</Text>}
            </View>
            {MAP_ORDER.map(m => (
                <TouchableOpacity key={m} style={styles.gridRow} onPress={() => openMuscle(m)} accessibilityRole="button" accessibilityLabel={`${MUSCLE_LABEL[m]}, ${shown(map[m].sets)} of ${map[m].target} sets this week`}>
                    <Text style={[styles.gridLabel, { color: colors.text.secondary }]} numberOfLines={1}>{MUSCLE_LABEL[m]}</Text>
                    {cells(m).map(({ sets, amount }, i) => {
                        const on = amount > 0 && shown(sets) > 0;
                        return (
                            <View key={i} style={[styles.gridCell, styles.gridBox, { backgroundColor: on ? palette.heat[amount - 1] : colors.background.elevated }]}>
                                {on && <Text style={[styles.gridValue, { color: palette.ink[amount - 1] }]}>{shown(sets)}</Text>}
                            </View>
                        );
                    })}
                    {last && <Text style={[styles.gridLast, { color: colors.text.secondary }]}>{last(m)}</Text>}
                </TouchableOpacity>
            ))}
        </View>
    );
}

const dayAmount = (sets: number): Amount => (sets < 0.5 ? 0 : sets < 2.5 ? 1 : sets < 5.5 ? 2 : sets < 9.5 ? 3 : 4);

function ByDay({ map, now }: TabProps) {
    const palette = usePalette();
    const heads = useMemo(() => Array.from({ length: DAYS }, (_, i) => {
        const date = addDays(new Date(now), i - DAYS + 1);
        return { key: format(date, 'yyyy-MM-dd'), label: format(date, 'EEEEE'), strong: i === DAYS - 1 };
    }), [now]);
    return (
        <Card>
            <CardHeader title="Last 7 days" note="Goal is per week" />
            <Grid
                map={map} heads={heads} lastHead="Goal"
                cells={m => map[m].byDay.map(sets => ({ sets, amount: dayAmount(sets) }))}
                last={m => `${shown(map[m].sets)}/${map[m].target}`}
            />
            <ColorKey items={['1-2 sets', '3-5', '6-9', '10+'].map((label, i) => ({ label, color: palette.heat[i] }))} />
        </Card>
    );
}

function ByWeek({ map, now, width }: TabProps) {
    const { colors } = useTheme();
    const palette = usePalette();
    const weeks = useMemo(() => Array.from({ length: WEEKS }, (_, i) => {
        const start = addDays(new Date(now), (i - WEEKS + 1) * DAYS - DAYS + 1);
        return {
            key: format(start, 'yyyy-MM-dd'), label: format(start, 'd MMM'), strong: i === WEEKS - 1,
            colors: colorsOf(m => heatColor(palette, amountOf(map[m].weeks[i], map[m].target))),
        };
    }), [map, now, palette]);
    const never = useMemo(() => (MAIN_MUSCLES.every(m => map[m].daysAgo === null) ? [] : alwaysBehind(map)), [map]);
    return (
        <>
            <Card>
                <CardHeader title="Last 4 weeks" note="Week starting" />
                <View style={styles.weeks}>
                    {weeks.map(w => (
                        <View key={w.key} style={styles.week}>
                            <BodyPair width={(width - 24) / 2} colors={w.colors} />
                            <Text style={[styles.weekText, { color: w.strong ? colors.text.primary : colors.text.tertiary }]}>{w.label}</Text>
                        </View>
                    ))}
                </View>
                <ColorKey items={AMOUNT_LABEL.map((label, i) => ({ label, color: i === 0 ? UNTRAINED : palette.heat[i - 1] }))} />
            </Card>
            {never.length > 0 && <TipBox text={`Your ${muscleNames(never, 3, true)} missed their goal in all of the last 4 weeks.`} />}
            <Card>
                <Grid map={map} heads={weeks} cells={m => map[m].weeks.map(sets => ({ sets, amount: amountOf(sets, map[m].target) }))} />
            </Card>
        </>
    );
}

const styles = StyleSheet.create({
    panel: { gap: 12 },
    tabs: { flexDirection: 'row', borderWidth: 1, borderRadius: 25, padding: 3 },
    tab: { flex: 1, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    tabText: { fontSize: 13, fontWeight: '600' },
    loading: { marginVertical: 80 },
    hint: { fontSize: 13, lineHeight: 18, textAlign: 'center' },
    more: { minHeight: 44, justifyContent: 'center', alignItems: 'center' },
    moreText: { fontSize: 14, fontWeight: '600' },
    choices: { flexDirection: 'row', gap: 10 },
    choice: { flex: 1, height: 52, borderRadius: 26, borderWidth: 1.5, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
    choiceColors: { flexDirection: 'row', gap: 2 },
    choiceText: { fontSize: 14, fontWeight: '600' },
    tip: { flexDirection: 'row', alignItems: 'center' },
    tipTitle: { fontFamily: fonts.heading, fontSize: 17, lineHeight: 23 },
    go: { height: 46, paddingHorizontal: 20, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
    goText: { fontSize: 14, fontWeight: '700' },
    group: { flexDirection: 'row', gap: 10 },
    groupLabel: { width: 88, flexDirection: 'row', alignItems: 'center', gap: 8, height: 21 },
    groupText: { fontSize: 14 },
    groupMuscles: { flex: 1, fontSize: 14, lineHeight: 21 },
    grid: { gap: 3 },
    gridRow: { flexDirection: 'row', alignItems: 'center', gap: 3 },
    gridLabel: { width: 98, fontSize: 12.5, textAlign: 'left' },
    gridHead: { fontSize: 12, textAlign: 'center', paddingBottom: 3 },
    gridCell: { flex: 1 },
    gridBox: { height: 27, borderRadius: 5, alignItems: 'center', justifyContent: 'center' },
    gridValue: { fontSize: 12, fontWeight: '700' },
    gridLast: { width: 42, fontSize: 12.5, textAlign: 'right' },
    weeks: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 14 },
    week: { alignItems: 'center', gap: 6 },
    weekText: { fontSize: 12, fontWeight: '600' },
});
