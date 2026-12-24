/** A dropdown: a field that opens a sheet with rich options. */
import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { fonts, spacing } from '../../constants/theme';
import { useBottomSpace } from '../../hooks/useBottomSpace';
import { useTheme } from '../../store/useTheme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export interface SelectOption<V extends string> {
    value: V;
    label: string;
    hint: string;
    icon: string;
    /** Small label on the right, for example "Best for you". */
    badge?: string;
    /** The badge stands out. */
    strong?: boolean;
    /** Extra line under the hint. */
    detail?: string;
    /** Little tiles that show what is inside, for example the days of a split. */
    tiles?: string[];
    /** Heading above this option, when it starts a new group. */
    group?: string;
}

interface SelectProps<V extends string> {
    title: string;
    hint?: string;
    value: V;
    options: SelectOption<V>[];
    onChange: (value: V) => void;
    /** What the closed field says, when it should differ from the option itself. */
    shown?: { label?: string; hint?: string };
}

export function Select<V extends string>({ title, hint, value, options, onChange, shown }: SelectProps<V>) {
    const { colors } = useTheme();
    const bottom = useBottomSpace(20);
    const [open, setOpen] = useState(false);
    const current = options.find(o => o.value === value) ?? options[0];

    return (
        <>
            <TouchableOpacity
                style={[styles.field, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}
                onPress={() => setOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={`${title}: ${shown?.label ?? current.label}. Tap to change`}
            >
                <View style={[styles.icon, { backgroundColor: colors.accent.primary }]}>
                    <Ionicons name={current.icon as IconName} size={22} color={colors.text.inverse} />
                </View>
                <View style={styles.text}>
                    <Text style={[styles.value, { color: colors.text.primary }]} numberOfLines={1}>{shown?.label ?? current.label}</Text>
                    <Text style={[styles.hint, { color: colors.text.tertiary }]} numberOfLines={2}>{shown?.hint ?? current.hint}</Text>
                </View>
                <Ionicons name="chevron-down" size={20} color={colors.text.tertiary} />
            </TouchableOpacity>

            <Modal visible={open} transparent animationType="slide" onRequestClose={() => setOpen(false)}>
                <View style={styles.overlay}>
                    <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setOpen(false)} accessibilityLabel="Close" />
                    <View style={[styles.sheet, { backgroundColor: colors.background.secondary, borderColor: colors.border.primary }]}>
                        <View style={[styles.grabber, { backgroundColor: colors.text.disabled }]} />
                        <View style={styles.header}>
                            <View style={styles.text}>
                                <Text style={[styles.title, { color: colors.text.primary }]}>{title}</Text>
                                {!!hint && <Text style={[styles.hint, { color: colors.text.tertiary }]}>{hint}</Text>}
                            </View>
                            <TouchableOpacity style={[styles.close, { backgroundColor: colors.background.elevated }]} onPress={() => setOpen(false)} accessibilityRole="button" accessibilityLabel="Close">
                                <Ionicons name="close" size={20} color={colors.text.primary} />
                            </TouchableOpacity>
                        </View>
                        <ScrollView contentContainerStyle={[styles.list, { paddingBottom: bottom }]} showsVerticalScrollIndicator={false}>
                            {options.map(option => {
                                const on = option.value === value;
                                return (
                                    <React.Fragment key={option.value}>
                                        {!!option.group && <Text style={[styles.group, { color: colors.text.tertiary }]}>{option.group}</Text>}
                                        <TouchableOpacity
                                            style={[styles.option, { backgroundColor: on ? colors.tint.accentBg : colors.background.card, borderColor: on ? colors.accent.primary : colors.border.primary }]}
                                            onPress={() => { onChange(option.value); setOpen(false); }}
                                            accessibilityRole="button"
                                            accessibilityState={{ selected: on }}
                                            accessibilityLabel={`${option.label}. ${option.hint}. ${option.badge ?? ''}`}
                                        >
                                            <View style={styles.optionTop}>
                                                <View style={[styles.icon, { backgroundColor: on ? colors.accent.primary : colors.background.elevated }]}>
                                                    <Ionicons name={option.icon as IconName} size={20} color={on ? colors.text.inverse : colors.text.secondary} />
                                                </View>
                                                <View style={styles.text}>
                                                    <Text style={[styles.optionLabel, { color: colors.text.primary }]}>{option.label}</Text>
                                                    <Text style={[styles.hint, { color: colors.text.tertiary }]}>{option.hint}</Text>
                                                </View>
                                                {!!option.badge && (
                                                    <View style={[styles.badge, { backgroundColor: option.strong ? colors.accent.primary : colors.background.elevated }]}>
                                                        <Text style={[styles.badgeText, { color: option.strong ? colors.text.inverse : colors.text.secondary }]}>{option.badge}</Text>
                                                    </View>
                                                )}
                                            </View>
                                            {!!option.tiles && <Tiles tiles={option.tiles} />}
                                            {!!option.detail && <Text style={[styles.detail, { color: colors.text.secondary }]}>{option.detail}</Text>}
                                        </TouchableOpacity>
                                    </React.Fragment>
                                );
                            })}
                        </ScrollView>
                    </View>
                </View>
            </Modal>
        </>
    );
}

/** The week at a glance: one tile per training day. */
export function Tiles({ tiles, numbered }: { tiles: string[]; numbered?: boolean }) {
    const { colors } = useTheme();
    return (
        <View style={styles.tiles}>
            {tiles.map((tile, i) => (
                <View key={i} style={[styles.tile, { backgroundColor: colors.background.elevated }]}>
                    {numbered && <Text style={[styles.tileNumber, { color: colors.text.tertiary }]}>Day {i + 1}</Text>}
                    <Text style={[styles.tileText, { color: colors.text.primary }]} numberOfLines={1}>{tile}</Text>
                </View>
            ))}
        </View>
    );
}

const styles = StyleSheet.create({
    field: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 22, borderWidth: 1 },
    icon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    text: { flex: 1 },
    value: { fontFamily: fonts.heading, fontSize: 18, lineHeight: 24 },
    hint: { fontSize: 13, lineHeight: 18 },
    overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' },
    sheet: { maxHeight: '88%', borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, borderBottomWidth: 0 },
    grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginTop: 10 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: spacing.xl, paddingVertical: 14 },
    title: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 28 },
    close: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    list: { paddingHorizontal: spacing.xl, gap: 10 },
    group: { fontSize: 13, fontWeight: '600', marginTop: 10 },
    option: { borderWidth: 1.5, borderRadius: 22, padding: 14, gap: 12 },
    optionTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    optionLabel: { fontSize: 16, fontWeight: '600', lineHeight: 21 },
    detail: { fontSize: 13, lineHeight: 18 },
    badge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 12 },
    badgeText: { fontSize: 12, fontWeight: '700' },
    tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    tile: { flexGrow: 1, minWidth: 52, alignItems: 'center', paddingHorizontal: 9, paddingVertical: 7, borderRadius: 11 },
    tileNumber: { fontSize: 11, lineHeight: 14 },
    tileText: { fontSize: 13, fontWeight: '600' },
});
