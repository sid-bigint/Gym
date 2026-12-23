import React, { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useKeyboardVisible } from '../../../hooks/useKeyboardVisible';
import { useTheme } from '../../../store/useTheme';
import { fonts } from '../../../constants/theme';
import type { SavedMeal } from '../../../services/savedMealsService';
import { formatAmount, Ingredient, portionOf, totalsOf } from '../../../utils/recipe';
import { IngredientRow } from './IngredientRow';
import { MacroSummary } from './MacroSummary';

interface SavedMealSheetProps {
    meal: SavedMeal | null;
    actionLabel: string;
    busy?: boolean;
    onUse: (meal: SavedMeal, items: Ingredient[]) => void;
    onEdit: (meal: SavedMeal) => void;
    onDelete: (meal: SavedMeal) => void;
    onClose: () => void;
}

/** Use a saved meal: choose the portion, adjust today's amounts, log. The template itself never changes here. */
export function SavedMealSheet({ meal, actionLabel, busy, onUse, onEdit, onDelete, onClose }: SavedMealSheetProps) {
    const { colors } = useTheme();
    const insets = useSafeAreaInsets();
    const typing = useKeyboardVisible();
    const [eaten, setEaten] = useState(1);
    const [items, setItems] = useState<Ingredient[]>([]);

    useEffect(() => {
        if (!meal) return;
        setEaten(1);
        setItems(portionOf(meal.items, 1, meal.servings));
    }, [meal]);

    const portions = useMemo(() => {
        if (!meal) return [];
        return [0.5, 1, 2, ...(meal.servings > 2 ? [meal.servings] : [])];
    }, [meal]);

    if (!meal) return null;
    const totals = totalsOf(items);
    const usable = items.filter(i => i.grams > 0 || !i.per100g);

    return (
        <Modal visible transparent animationType="slide" onRequestClose={onClose}>
            <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
                <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} accessibilityLabel="Close" />
                <View style={[styles.sheet, { backgroundColor: colors.background.primary, borderColor: colors.border.primary, paddingBottom: typing ? 12 : insets.bottom + 16 }]}>
                    <View style={styles.header}>
                        <Text style={[styles.title, { color: colors.text.primary }]} numberOfLines={2}>{meal.name}</Text>
                        <TouchableOpacity onPress={() => onEdit(meal)} style={[styles.iconBtn, { backgroundColor: colors.background.elevated }]} accessibilityLabel="Edit this meal">
                            <Ionicons name="pencil" size={18} color={colors.text.primary} />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => onDelete(meal)} style={[styles.iconBtn, { backgroundColor: colors.tint.redBg }]} accessibilityLabel="Delete this meal">
                            <Ionicons name="trash-outline" size={18} color={colors.tint.redText} />
                        </TouchableOpacity>
                        <TouchableOpacity onPress={onClose} style={[styles.iconBtn, { backgroundColor: colors.background.elevated }]} accessibilityLabel="Close">
                            <Ionicons name="close" size={20} color={colors.text.primary} />
                        </TouchableOpacity>
                    </View>

                    {!typing && <>
                    <Text style={[styles.hint, { color: colors.text.tertiary }]}>
                        How much are you having?{meal.servings !== 1 ? ` The recipe makes ${formatAmount(meal.servings)} servings.` : ''}
                    </Text>
                    <View style={styles.portions}>
                        {portions.map(p => {
                            const selected = p === eaten;
                            return (
                                <TouchableOpacity
                                    key={p}
                                    onPress={() => { setEaten(p); setItems(portionOf(meal.items, p, meal.servings)); }}
                                    accessibilityState={{ selected }}
                                    style={[styles.portion, { backgroundColor: selected ? colors.accent.primary : colors.background.card, borderColor: selected ? colors.accent.primary : colors.border.primary }]}
                                >
                                    <Text style={[styles.portionText, { color: selected ? colors.text.inverse : colors.text.secondary }]}>
                                        {p === 0.5 ? 'Half' : p === meal.servings && p > 2 ? `All ${formatAmount(p)}` : `${formatAmount(p)} serving${p === 1 ? '' : 's'}`}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                    </>}

                    <ScrollView style={styles.list} contentContainerStyle={{ gap: 10, paddingBottom: 12 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                        <Text style={[styles.hint, { color: colors.text.tertiary }]}>Changes here are only for today. Use the pencil to change the saved meal.</Text>
                        {items.map(item => (
                            <IngredientRow
                                key={item.id}
                                item={item}
                                onChange={next => setItems(prev => prev.map(i => (i.id === next.id ? next : i)))}
                                onRemove={items.length > 1 ? id => setItems(prev => prev.filter(i => i.id !== id)) : undefined}
                            />
                        ))}
                    </ScrollView>

                    <MacroSummary macros={totals} label="You will log" />
                    {!typing && <TouchableOpacity
                        style={[styles.action, { backgroundColor: usable.length ? colors.accent.primary : colors.background.elevated }]}
                        disabled={busy || usable.length === 0}
                        onPress={() => onUse(meal, usable)}
                    >
                        <Text style={[styles.actionText, { color: usable.length ? colors.text.inverse : colors.text.tertiary }]}>{actionLabel}</Text>
                    </TouchableOpacity>}
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.6)' },
    backdrop: { flex: 1, minHeight: 60 },
    sheet: { maxHeight: '88%', borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, borderBottomWidth: 0, paddingHorizontal: 20, paddingTop: 20, gap: 12 },
    header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    title: { flex: 1, fontFamily: fonts.heading, fontSize: 24, lineHeight: 30 },
    iconBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    hint: { fontSize: 13, lineHeight: 18 },
    portions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    portion: { height: 44, paddingHorizontal: 16, borderRadius: 22, borderWidth: 1, justifyContent: 'center' },
    portionText: { fontSize: 14, fontWeight: '600' },
    list: { flexShrink: 1 },
    action: { height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
    actionText: { fontSize: 16, fontWeight: '700' },
});
