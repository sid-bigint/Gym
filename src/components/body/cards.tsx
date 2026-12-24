/** The body map in other places: Home, a running workout, the summary and the exercise details. */
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React, { useMemo, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, useWindowDimensions, View } from 'react-native';
import { fonts } from '../../constants/theme';
import { amountOf, behind, MAP_ORDER, muscleNames, shown, todayTip } from '../../engine/muscleMap';
import { Muscle, MUSCLE_LABEL, profileOf } from '../../engine/profile';
import { muscleSets, SessionItem } from '../../engine/session';
import { useMuscleMap } from '../../store/useMuscleMap';
import { useTheme } from '../../store/useTheme';
import { useWorkoutStore } from '../../store/useWorkoutStore';
import type { ActiveSet, Exercise } from '../../types';
import { BodyPair } from './BodyFigure';
import { heatColor, usePalette } from './palette';
import { Card, CardHeader, MuscleRow } from './parts';
import { RoleKey, useRoleColors } from './roles';

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

export function HomeBodyCard() {
    const { colors } = useTheme();
    const palette = usePalette();
    const { map, now, trained } = useMuscleMap();
    const body = useMemo(() => (map ? Object.fromEntries(MAP_ORDER.map(m => [m, heatColor(palette, map[m].amount)])) : {}), [map, palette]);
    const tip = useMemo(() => (map ? todayTip(map, now) : null), [map, now]);
    const short = useMemo(() => (map ? behind(map).map(s => s.muscle) : []), [map]);
    return (
        <TouchableOpacity
            style={[styles.home, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]} onPress={() => router.push('/muscles')}
            activeOpacity={0.85} accessibilityRole="button" accessibilityLabel={`Body map. ${tip?.title ?? ''}`}
        >
            <BodyPair width={122} colors={body} />
            <View style={styles.homeText}>
                <Text style={[styles.small, { color: colors.text.tertiary }]}>Body map</Text>
                <Text style={[styles.title, { color: colors.text.primary }]}>{tip?.title ?? ' '}</Text>
                <Text style={[styles.small, { color: colors.text.tertiary }]}>
                    {!trained ? tip?.detail ?? ' ' : short.length > 0 ? `${capital(muscleNames(short))} ${short.length === 1 && !/s$/.test(MUSCLE_LABEL[short[0]]) ? 'needs' : 'need'} more sets.` : 'Every goal reached this week.'}
                </Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.text.tertiary} />
        </TouchableOpacity>
    );
}

const countSets = (sets: readonly { exerciseId?: number; type?: string | null }[], library: readonly Exercise[]): SessionItem[] => {
    const counts = new Map<number, number>();
    for (const s of sets) if (s.exerciseId && s.type !== 'Warmup') counts.set(s.exerciseId, (counts.get(s.exerciseId) ?? 0) + 1);
    return [...counts].flatMap(([id, n]) => {
        const exercise = library.find(e => e.id === id);
        return exercise ? [{ exercise, sets: n }] : [];
    });
};

/** Lights up while sets are ticked off. Small until it is tapped, so the sets stay on screen. */
export function LiveBodyCard({ sets }: { sets: ActiveSet[] }) {
    const { colors } = useTheme();
    const screen = Math.min(useWindowDimensions().width, 560);
    const library = useWorkoutStore(s => s.exercises);
    const [open, setOpen] = useState(false);
    const working = sets.filter(s => s.type !== 'Warmup');
    const done = working.filter(s => s.completed);
    const key = done.map(s => s.exerciseId).join(',');
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const items = useMemo(() => countSets(done, library), [key, library]);
    const body = useRoleColors(items);
    const main = Object.keys(body).length > 0 ? muscleNames([...muscleSets(items)].sort((a, b) => b[1] - a[1]).map(([m]) => m)) : '';
    return (
        <TouchableOpacity
            style={[styles.live, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]} onPress={() => setOpen(o => !o)} activeOpacity={0.85}
            accessibilityRole="button" accessibilityState={{ expanded: open }} accessibilityLabel={`Muscles so far: ${main || 'none yet'}`}
        >
            <View style={styles.liveRow}>
                {!open && <BodyPair width={74} colors={body} />}
                <View style={{ flex: 1 }}>
                    <Text style={[styles.title, { color: colors.text.primary }]}>Lit up so far</Text>
                    <Text style={[styles.small, { color: colors.text.tertiary }]} numberOfLines={2}>{main ? capital(main) : 'Tick off a set to light up a muscle.'}</Text>
                </View>
                <Text style={[styles.count, { color: colors.text.secondary }]}>{done.length} of {working.length} sets</Text>
                <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={colors.text.tertiary} />
            </View>
            {open && (
                <View style={{ gap: 12 }}>
                    <BodyPair width={(screen - 74) * 0.8} colors={body} />
                    <RoleKey />
                </View>
            )}
        </TouchableOpacity>
    );
}

/** After a workout: what it hit, and where that leaves the week. */
export function WorkedCard({ sets, date }: { sets: { exerciseId: number; type?: string | null }[]; date?: string }) {
    const palette = usePalette();
    const screen = Math.min(useWindowDimensions().width, 560);
    const library = useWorkoutStore(s => s.exercises);
    const { map, now } = useMuscleMap();
    const worked = useMemo(() => [...muscleSets(countSets(sets, library))].sort((a, b) => b[1] - a[1]), [sets, library]);
    const body = useMemo(
        () => (map ? Object.fromEntries(worked.map(([m, n]) => [m, heatColor(palette, amountOf(n, map[m].target))])) : {}),
        [map, worked, palette]
    );
    if (!map || worked.length === 0) return null;
    const recent = !date || now - new Date(date).getTime() < 7 * 24 * 3600 * 1000;
    return (
        <>
            <Card>
                <CardHeader title="What you worked" />
                <BodyPair width={(screen - 74) * 0.85} colors={body} labels />
            </Card>
            {recent && (
                <Card gap={2}>
                    <CardHeader title="This week so far" note="Sets" />
                    {worked.slice(0, 5).map(([m]) => <MuscleRow key={m} state={map[m]} note={`${shown(map[m].sets)} of ${map[m].target}`} />)}
                </Card>
            )}
        </>
    );
}

/** What one set of an exercise does. */
export function ExerciseBodyCard({ exercise }: { exercise: Exercise }) {
    const { colors } = useTheme();
    const screen = Math.min(useWindowDimensions().width, 560);
    const items = useMemo(() => [{ exercise, sets: 1 }], [exercise]);
    const body = useRoleColors(items);
    const shares = (Object.entries(profileOf(exercise).muscles) as [Muscle, number][]).filter(([, s]) => s >= 0.3).sort((a, b) => b[1] - a[1]);
    if (Object.keys(body).length === 0) return null;
    return (
        <Card>
            <CardHeader title="Muscles" />
            <BodyPair width={(screen - 74) * 0.75} colors={body} labels />
            <RoleKey />
            <View style={{ gap: 6 }}>
                {shares.map(([m, share]) => (
                    <View key={m} style={styles.share}>
                        <Text style={[styles.shareName, { color: colors.text.primary }]}>{MUSCLE_LABEL[m]}</Text>
                        <Text style={[styles.small, { color: colors.text.tertiary }]}>{share >= 1 ? 'every set counts fully' : `one set counts as ${share}`}</Text>
                    </View>
                ))}
            </View>
        </Card>
    );
}

const styles = StyleSheet.create({
    home: { flexDirection: 'row', alignItems: 'center', gap: 14, borderWidth: 1, borderRadius: 24, paddingVertical: 14, paddingHorizontal: 14 },
    homeText: { flex: 1, gap: 3 },
    title: { fontFamily: fonts.heading, fontSize: 17, lineHeight: 22 },
    small: { fontSize: 13, lineHeight: 18 },
    live: { borderWidth: 1, borderRadius: 22, padding: 14, gap: 12, marginBottom: 14 },
    liveRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    count: { fontSize: 13, fontWeight: '600' },
    share: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
    shareName: { fontSize: 14 },
});
