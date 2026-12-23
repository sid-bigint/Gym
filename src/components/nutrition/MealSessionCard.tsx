import React, { useRef, useState } from 'react';
import {
    LayoutAnimation,
    Platform,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    UIManager,
    View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useTheme } from '../../store/useTheme';
import { fonts } from '../../constants/theme';
import { useAlertStore } from '../../store/useAlertStore';
import { useNutritionStore } from '../../store/useNutritionStore';
import type { MealSession, NutritionLog } from '../../store/useNutritionStore';
import { setMealDraft } from '../../utils/mealDraft';

if (Platform.OS === 'android') {
    UIManager.setLayoutAnimationEnabledExperimental?.(true);
}

const MEAL_META: Record<string, { icon: string; tint: 'orange' | 'accent' | 'purple' | 'blue'; label: string }> = {
    breakfast: { icon: 'sunny-outline',      tint: 'orange', label: 'Breakfast' },
    lunch:     { icon: 'restaurant-outline', tint: 'accent', label: 'Lunch' },
    dinner:    { icon: 'moon-outline',       tint: 'purple', label: 'Dinner' },
    snack:     { icon: 'cafe-outline',       tint: 'blue',   label: 'Snack' },
};

interface Props {
    session: MealSession;
    onDeleteSession: (id: number) => void;
    onRenameSession: (id: number, name: string) => void;
    onDeleteLog: (logId: number) => void;
    onAddMore: (sessionId: number, mealType: string) => void;
    onEditLog?: (log: NutritionLog) => void;
}

export function MealSessionCard({
    session,
    onDeleteSession,
    onRenameSession,
    onDeleteLog,
    onAddMore,
    onEditLog,
}: Props) {
    const { colors } = useTheme();
    const [expanded, setExpanded] = useState(false);
    const [isRenaming, setIsRenaming] = useState(false);
    const [draftName, setDraftName] = useState(session.name);
    const renameInputRef = useRef<TextInput>(null);

    const meta = MEAL_META[session.mealType] ?? MEAL_META.snack;
    const { tint } = colors;
    const tintBg = tint[`${meta.tint}Bg`];
    const tintText = tint[`${meta.tint}Text`];

    const toggle = () => {
        LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
        setExpanded(v => !v);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    };

    const saveAsTemplate = async () => {
        const items = await useNutritionStore.getState().ingredientsFromLogs(session.logs);
        setMealDraft(session.name, items);
        router.push('/nutrition/meal-builder' as any);
    };

    const openMenu = () => {
        const { showAlert } = useAlertStore.getState();
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        showAlert(session.name, 'What do you want to do with this meal?', [
            {
                text: 'Rename',
                onPress: () => {
                    setDraftName(session.name);
                    setIsRenaming(true);
                    setTimeout(() => renameInputRef.current?.focus(), 100);
                },
            },
            {
                text: 'Save as template',
                onPress: saveAsTemplate,
            },
            {
                text: 'Delete meal',
                style: 'destructive',
                onPress: () =>
                    showAlert(
                        'Delete meal?',
                        `Remove "${session.name}" and all ${session.logs.length} item${session.logs.length !== 1 ? 's' : ''} inside it?`,
                        [
                            { text: 'Cancel', style: 'cancel' },
                            { text: 'Delete', style: 'destructive', onPress: () => onDeleteSession(session.id) },
                        ]
                    ),
            },
            { text: 'Cancel', style: 'cancel' },
        ]);
    };

    const commitRename = () => {
        setIsRenaming(false);
        const trimmed = draftName.trim();
        if (trimmed && trimmed !== session.name) {
            onRenameSession(session.id, trimmed);
        } else {
            setDraftName(session.name);
        }
    };

    return (
        <View style={[styles.card, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
            {/* ── Header ── */}
            <TouchableOpacity
                style={styles.header}
                onPress={toggle}
                onLongPress={openMenu}
                activeOpacity={0.75}
            >
                {/* Type icon */}
                <View style={[styles.typeIcon, { backgroundColor: tintBg }]}>
                    <Ionicons name={meta.icon as any} size={20} color={tintText} />
                </View>

                {/* Name + subtitle */}
                <View style={styles.headerCenter}>
                    {isRenaming ? (
                        <TextInput
                            ref={renameInputRef}
                            value={draftName}
                            onChangeText={setDraftName}
                            onBlur={commitRename}
                            onSubmitEditing={commitRename}
                            returnKeyType="done"
                            style={[styles.renameInput, { color: colors.text.primary, borderColor: tintText }]}
                        />
                    ) : (
                        <>
                            <Text style={[styles.sessionName, { color: colors.text.primary }]} numberOfLines={1}>
                                {session.name}
                            </Text>
                            <Text style={[styles.sessionSub, { color: colors.text.tertiary }]}>
                                {meta.label} · {session.logs.length} item{session.logs.length !== 1 ? 's' : ''}
                            </Text>
                        </>
                    )}
                </View>

                {/* Kcal + chevron */}
                <View style={styles.headerRight}>
                    <Text style={[styles.kcalValue, { color: colors.text.primary }]}>{session.totals.calories}</Text>
                    <Text style={[styles.kcalUnit, { color: colors.text.tertiary }]}>kcal</Text>
                    <Ionicons
                        name={expanded ? 'chevron-up' : 'chevron-down'}
                        size={16}
                        color={colors.text.tertiary}
                        style={{ marginLeft: 6 }}
                    />
                </View>
            </TouchableOpacity>

            {/* ── Collapsed macro strip ── */}
            {!expanded && (
                <View style={styles.macroStrip}>
                    <MacroPill label="P" value={session.totals.protein} color={colors.nutrition.protein} bg={`${colors.nutrition.protein}22`} />
                    <MacroPill label="C" value={session.totals.carbs}   color={colors.nutrition.carbs} bg={`${colors.nutrition.carbs}22`} />
                    <MacroPill label="F" value={session.totals.fats}    color={colors.nutrition.fats} bg={`${colors.nutrition.fats}22`} />
                </View>
            )}

            {/* ── Expanded body ── */}
            {expanded && (
                <View>
                    <View style={[styles.divider, { backgroundColor: colors.border.secondary }]} />

                    {session.logs.map((log, idx) => (
                        <View
                            key={log.id}
                            style={[
                                styles.logRow,
                                idx < session.logs.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border.secondary },
                            ]}
                        >
                            <TouchableOpacity
                                style={styles.logMain}
                                onPress={() => onEditLog?.(log)}
                                activeOpacity={0.65}
                            >
                                <Text style={[styles.logName, { color: colors.text.primary }]} numberOfLines={1}>
                                    {log.foodName}
                                </Text>
                                <Text style={[styles.logMacros, { color: colors.text.tertiary }]}>
                                    P {log.protein}g · C {log.carbs}g · F {log.fats}g
                                </Text>
                            </TouchableOpacity>
                            <Text style={[styles.logCal, { color: colors.text.secondary }]}>{log.calories}</Text>
                            <Text style={[styles.logCalUnit, { color: colors.text.tertiary }]}>kcal</Text>
                            <TouchableOpacity
                                onPress={() => {
                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                    onDeleteLog(log.id);
                                }}
                                style={styles.deleteBtn}
                                accessibilityRole="button"
                                accessibilityLabel={`Delete ${log.foodName}`}
                            >
                                <Ionicons name="trash-outline" size={18} color={tint.redText} />
                            </TouchableOpacity>
                        </View>
                    ))}

                    {/* Macro summary */}
                    <View style={styles.macroSummary}>
                        <MacroPill label="Protein" value={session.totals.protein} color={colors.nutrition.protein} bg={`${colors.nutrition.protein}22`} />
                        <MacroPill label="Carbs"   value={session.totals.carbs}   color={colors.nutrition.carbs} bg={`${colors.nutrition.carbs}22`} />
                        <MacroPill label="Fats"    value={session.totals.fats}    color={colors.nutrition.fats} bg={`${colors.nutrition.fats}22`} />
                    </View>

                    {/* Add more button */}
                    <TouchableOpacity
                        style={[styles.addMoreBtn, { backgroundColor: tint.accentBg }]}
                        onPress={() => onAddMore(session.id, session.mealType)}
                        activeOpacity={0.7}
                    >
                        <Ionicons name="add-circle-outline" size={18} color={tint.accentText} />
                        <Text style={[styles.addMoreText, { color: tint.accentText }]}>
                            Add more to this meal
                        </Text>
                    </TouchableOpacity>
                </View>
            )}
        </View>
    );
}

function MacroPill({ label, value, color, bg }: { label: string; value: number; color: string; bg: string }) {
    return (
        <View style={[macroStyles.pill, { backgroundColor: bg }]}>
            <Text style={[macroStyles.label, { color }]}>{label}</Text>
            <Text style={[macroStyles.value, { color }]}>{value}g</Text>
        </View>
    );
}

const macroStyles = StyleSheet.create({
    pill:  { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20 },
    label: { fontSize: 12, fontWeight: '600' },
    value: { fontSize: 12, fontWeight: '700' },
});

const styles = StyleSheet.create({
    card: { borderRadius: 22, borderWidth: 1, marginBottom: 12, overflow: 'hidden' },
    header: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 },
    typeIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
    headerCenter: {
        flex: 1,
    },
    sessionName: { fontSize: 15, fontWeight: '600' },
    sessionSub: { fontSize: 12, marginTop: 2 },
    headerRight: { alignItems: 'center', flexDirection: 'row', gap: 4 },
    kcalValue: { fontFamily: fonts.heading, fontSize: 18 },
    kcalUnit: { fontSize: 12 },
    renameInput: {
        fontSize: 15,
        fontWeight: '700',
        borderBottomWidth: 1.5,
        paddingVertical: 2,
        paddingHorizontal: 0,
    },
    macroStrip: {
        flexDirection: 'row',
        gap: 6,
        paddingHorizontal: 14,
        paddingBottom: 12,
    },
    divider: {
        height: 1,
        marginHorizontal: 14,
    },
    logRow: { flexDirection: 'row', alignItems: 'center', paddingLeft: 14, paddingRight: 4, paddingVertical: 6 },
    logMain: {
        flex: 1,
        marginRight: 8,
    },
    logName: {
        fontSize: 14,
        fontWeight: '600',
    },
    logMacros: { fontSize: 12, marginTop: 2 },
    logCal: {
        fontSize: 14,
        fontWeight: '700',
    },
    logCalUnit: { fontSize: 12, marginLeft: 3 },
    macroSummary: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginHorizontal: 14, marginTop: 8, marginBottom: 12 },
    addMoreBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, marginHorizontal: 14, marginBottom: 14, height: 46, borderRadius: 999 },
    addMoreText: { fontSize: 14, fontWeight: '700' },
    deleteBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
