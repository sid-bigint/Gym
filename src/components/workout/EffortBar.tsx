import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { fonts } from '../../constants/theme';
import { Effort, effortLabel, EFFORTS } from '../../engine/effort';
import { useTheme } from '../../store/useTheme';

interface EffortBarProps {
    setNumber: number;
    /** Held for seconds instead of counted. */
    timed: boolean;
    value?: Effort;
    /** What the answer changed. */
    note?: string;
    onRate: (effort: Effort) => void;
    onChange: () => void;
    onClose: () => void;
    paddingBottom: number;
}

/** Asks how hard the last set was. After the answer it shrinks to one line that says what changed. */
export function EffortBar({ setNumber, timed, value, note, onRate, onChange, onClose, paddingBottom }: EffortBarProps) {
    const { colors } = useTheme();
    const answered = !!value && !!note;
    return (
        <View style={[styles.wrap, { paddingBottom }]}>
            <View style={[styles.card, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]} accessibilityLiveRegion="polite">
                {answered ? (
                    <View style={styles.row}>
                        <View style={[styles.tag, { backgroundColor: colors.accent.primary }]}>
                            <Text style={[styles.tagText, { color: colors.text.inverse }]}>{effortLabel(value)}</Text>
                        </View>
                        <Text style={[styles.note, { color: colors.text.secondary }]}>{note}</Text>
                        <TouchableOpacity onPress={onChange} style={styles.small} accessibilityRole="button" accessibilityLabel="Change your answer">
                            <Text style={[styles.link, { color: colors.tint.accentText }]}>Change</Text>
                        </TouchableOpacity>
                    </View>
                ) : (
                    <>
                        <View style={styles.row}>
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.title, { color: colors.text.primary }]}>How hard was set {setNumber}?</Text>
                                <Text style={[styles.hint, { color: colors.text.tertiary }]}>{timed ? 'How much longer could you have held it?' : 'How many more reps could you have done?'}</Text>
                            </View>
                            <TouchableOpacity onPress={onClose} style={styles.small} accessibilityRole="button" accessibilityLabel="Skip this question">
                                <Ionicons name="close" size={20} color={colors.text.tertiary} />
                            </TouchableOpacity>
                        </View>
                        <View style={styles.options}>
                            {EFFORTS.map((e, i) => (
                                <TouchableOpacity
                                    key={e.value}
                                    style={[styles.option, { backgroundColor: value === e.value ? colors.accent.primary : colors.background.elevated }]}
                                    onPress={() => onRate(e.value)}
                                    accessibilityRole="button"
                                    accessibilityLabel={`${e.label}. ${timed ? TIMED_HINTS[i] : e.hint}`}
                                >
                                    <Text style={[styles.label, { color: value === e.value ? colors.text.inverse : colors.text.primary }]}>{e.label}</Text>
                                    <Text style={[styles.optionHint, { color: value === e.value ? colors.tint.heroSub : colors.text.tertiary }]}>{timed ? TIMED_HINTS[i] : e.hint}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </>
                )}
            </View>
        </View>
    );
}

const TIMED_HINTS = ['Much longer', '10 sec', '5 sec', 'Not at all'];

const styles = StyleSheet.create({
    wrap: { paddingHorizontal: 14, paddingTop: 8 },
    card: { borderRadius: 24, borderWidth: 1, padding: 12, gap: 10 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    title: { fontFamily: fonts.heading, fontSize: 17, lineHeight: 22 },
    hint: { fontSize: 13, lineHeight: 17 },
    options: { flexDirection: 'row', gap: 6 },
    option: { flex: 1, minHeight: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
    label: { fontFamily: fonts.heading, fontSize: 15, lineHeight: 20 },
    optionHint: { fontSize: 12, lineHeight: 15 },
    small: { minWidth: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    tag: { borderRadius: 12, paddingHorizontal: 10, paddingVertical: 6 },
    tagText: { fontSize: 13, fontWeight: '700' },
    note: { flex: 1, fontSize: 14, lineHeight: 19 },
    link: { fontSize: 14, fontWeight: '600' },
});
