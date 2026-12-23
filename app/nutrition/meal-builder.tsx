import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useKeyboardVisible } from '../../src/hooks/useKeyboardVisible';
import { useTheme } from '../../src/store/useTheme';
import { useUserStore } from '../../src/store/useUserStore';
import { useAlertStore } from '../../src/store/useAlertStore';
import { fonts, modalTopPadding } from '../../src/constants/theme';
import { KeyboardAwareScreen } from '../../src/components/KeyboardAwareScreen';
import { IngredientRow } from '../../src/components/nutrition/recipe/IngredientRow';
import { IngredientPicker } from '../../src/components/nutrition/recipe/IngredientPicker';
import { MacroSummary } from '../../src/components/nutrition/recipe/MacroSummary';
import { addCustomFood, CustomFood, getUserCustomFoods } from '../../src/services/customFoodsService';
import { addSavedMeal, getSavedMeal, updateSavedMeal } from '../../src/services/savedMealsService';
import { buildFoodLibrary, LibraryFood } from '../../src/utils/foodLibrary';
import { takeMealDraft } from '../../src/utils/mealDraft';
import { createIngredient, formatAmount, Ingredient, perServing, totalsOf } from '../../src/utils/recipe';

const MAX_SERVINGS = 20;
let nextId = 0;
const newId = () => `ing-${Date.now()}-${nextId++}`;

/** Create or edit a home-made meal from ingredients. */
export default function MealBuilderScreen() {
    const { colors } = useTheme();
    const insets = useSafeAreaInsets();
    const typing = useKeyboardVisible();
    const { user } = useUserStore();
    const showAlert = useAlertStore(s => s.showAlert);
    const params = useLocalSearchParams<{ id?: string }>();
    const editId = params.id ? Number(params.id) : undefined;

    const [name, setName] = useState('');
    const [servings, setServings] = useState(1);
    const [items, setItems] = useState<Ingredient[]>([]);
    const [customFoods, setCustomFoods] = useState<CustomFood[]>([]);
    const [showPicker, setShowPicker] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState('');
    const dirty = useRef(false);
    const touch = () => { dirty.current = true; setError(''); };

    useEffect(() => {
        const draft = takeMealDraft();
        if (draft) {
            setName(draft.name);
            setItems(draft.items.map(i => ({ ...i, id: newId() })));
            dirty.current = true;
        }
    }, []);

    useEffect(() => {
        if (!user?.id) return;
        const userId = user.id as any;
        getUserCustomFoods(userId).then(setCustomFoods);
        if (editId) {
            getSavedMeal(editId, userId).then(meal => {
                if (!meal) return;
                setName(meal.name);
                setServings(meal.servings);
                setItems(meal.items);
            });
        }
    }, [user?.id, editId]);

    const library = useMemo(() => buildFoodLibrary(customFoods), [customFoods]);
    const addedIds = useMemo(() => new Set(items.map(i => i.foodId)), [items]);
    const totals = useMemo(() => totalsOf(items), [items]);

    const addFood = (food: LibraryFood) => {
        touch();
        setItems(prev => [...prev, createIngredient(food, newId())]);
    };

    const createFood = async (food: { name: string; calories: number; protein: number; carbs: number; fats: number }) => {
        if (!user?.id) return;
        const userId = user.id as any;
        const id = await addCustomFood({ userId, category: 'Custom', ...food });
        setCustomFoods(await getUserCustomFoods(userId));
        const { name: foodName, ...per100g } = food;
        addFood({ id: `custom-${id}`, name: foodName, category: 'Custom', isCustom: true, per100g });
    };

    const changeItem = useCallback((next: Ingredient) => {
        dirty.current = true;
        setError('');
        setItems(prev => prev.map(i => (i.id === next.id ? next : i)));
    }, []);

    const removeItem = useCallback((id: string) => {
        dirty.current = true;
        setItems(prev => prev.filter(i => i.id !== id));
    }, []);

    const close = useCallback(() => {
        if (!dirty.current) { router.back(); return; }
        showAlert('Discard changes?', 'This meal has not been saved.', [
            { text: 'Keep editing', style: 'cancel' },
            { text: 'Discard', style: 'destructive', onPress: () => router.back() },
        ]);
    }, [showAlert]);

    useEffect(() => {
        const sub = BackHandler.addEventListener('hardwareBackPress', () => { close(); return true; });
        return () => sub.remove();
    }, [close]);

    const save = async () => {
        if (saving) return;
        if (!name.trim()) { setError('Give your meal a name.'); return; }
        if (items.length === 0) { setError('Add at least one ingredient.'); return; }
        const empty = items.find(i => i.per100g && i.grams <= 0);
        if (empty) { setError(`Enter an amount for ${empty.name}.`); return; }
        if (!user?.id) { setError('Could not find your profile. Restart the app and try again.'); return; }

        setSaving(true);
        try {
            const userId = user.id as any;
            if (editId) await updateSavedMeal(editId, userId, name, items, servings);
            else await addSavedMeal(userId, name, items, servings);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            router.back();
        } catch (e) {
            console.error('Failed to save meal', e);
            setError('Could not save the meal. Try again.');
            setSaving(false);
        }
    };

    const changeServings = (by: number) => {
        touch();
        setServings(s => Math.min(MAX_SERVINGS, Math.max(1, Math.round(s) + by)));
    };

    return (
        <View style={{ flex: 1, backgroundColor: colors.background.primary }}>
            <Stack.Screen options={{ headerShown: false, gestureEnabled: false }} />

            <View style={styles.header}>
                <TouchableOpacity onPress={close} style={[styles.closeBtn, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]} accessibilityLabel="Close">
                    <Ionicons name="close" size={22} color={colors.text.primary} />
                </TouchableOpacity>
                <Text style={[styles.title, { color: colors.text.primary }]}>{editId ? 'Edit meal' : 'Create a meal'}</Text>
                <View style={{ width: 44 }} />
            </View>

            <KeyboardAwareScreen
                contentContainerStyle={styles.content}
                footer={
                    <View style={[styles.footer, { backgroundColor: colors.tabBar, borderTopColor: colors.border.primary, paddingBottom: typing ? 12 : insets.bottom + 14 }]}>
                        <MacroSummary
                            macros={servings > 1 ? perServing(totals, servings) : totals}
                            label={servings > 1 ? `Per serving (${totals.calories} kcal in all)` : 'Whole meal'}
                        />
                        {!!error && <Text style={[styles.error, { color: colors.tint.redText }]} accessibilityLiveRegion="polite">{error}</Text>}
                        {!typing && <TouchableOpacity style={[styles.save, { backgroundColor: colors.accent.primary }]} onPress={save} disabled={saving}>
                            <Text style={[styles.saveText, { color: colors.text.inverse }]}>{saving ? 'Saving...' : editId ? 'Save changes' : 'Save meal'}</Text>
                        </TouchableOpacity>}
                    </View>
                }
            >
                <View style={styles.form}>
                <TextInput
                    value={name}
                    onChangeText={t => { touch(); setName(t); }}
                    placeholder="Meal name, like Egg bhurji"
                    placeholderTextColor={colors.text.tertiary}
                    maxLength={60}
                    returnKeyType="done"
                    accessibilityLabel="Meal name"
                    style={[styles.nameInput, { color: colors.text.primary, backgroundColor: colors.background.card, borderColor: colors.border.primary }]}
                />

                <View style={[styles.servings, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.servingsTitle, { color: colors.text.primary }]}>Servings</Text>
                        <Text style={[styles.servingsSub, { color: colors.text.tertiary }]}>How many portions this makes</Text>
                    </View>
                    <TouchableOpacity onPress={() => changeServings(-1)} style={[styles.roundBtn, { backgroundColor: colors.background.elevated }]} accessibilityLabel="Fewer servings">
                        <Ionicons name="remove" size={20} color={colors.text.primary} />
                    </TouchableOpacity>
                    <Text style={[styles.servingsValue, { color: colors.text.primary }]}>{formatAmount(servings)}</Text>
                    <TouchableOpacity onPress={() => changeServings(1)} style={[styles.roundBtn, { backgroundColor: colors.background.elevated }]} accessibilityLabel="More servings">
                        <Ionicons name="add" size={20} color={colors.text.primary} />
                    </TouchableOpacity>
                </View>

                <Text style={[styles.section, { color: colors.text.primary }]}>Ingredients</Text>
                {items.map(item => (
                    <IngredientRow key={item.id} item={item} onChange={changeItem} onRemove={removeItem} />
                ))}

                <TouchableOpacity style={[styles.addBtn, { borderColor: colors.tint.accentBorder }]} onPress={() => setShowPicker(true)}>
                    <Ionicons name="add" size={22} color={colors.tint.accentText} />
                    <Text style={[styles.addText, { color: colors.tint.accentText }]}>{items.length ? 'Add more ingredients' : 'Add ingredients'}</Text>
                </TouchableOpacity>
                {items.length === 0 && (
                    <Text style={[styles.help, { color: colors.text.tertiary }]}>
                        Pick what goes in, then set each amount: 4 eggs, 5 g oil, 1 onion.
                    </Text>
                )}
                </View>
            </KeyboardAwareScreen>

            <IngredientPicker
                visible={showPicker}
                library={library}
                addedIds={addedIds}
                onAdd={addFood}
                onCreate={createFood}
                onClose={() => setShowPicker(false)}
            />
        </View>
    );
}

const styles = StyleSheet.create({
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: modalTopPadding, paddingBottom: 12 },
    closeBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    title: { fontFamily: fonts.heading, fontSize: 22, lineHeight: 28 },
    content: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 24 },
    form: { gap: 12 },
    nameInput: { height: 58, borderRadius: 18, borderWidth: 1, paddingHorizontal: 18, fontSize: 17, fontWeight: '600' },
    servings: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 22, padding: 14 },
    servingsTitle: { fontSize: 16, fontWeight: '600' },
    servingsSub: { fontSize: 12, marginTop: 2 },
    servingsValue: { fontFamily: fonts.heading, fontSize: 20, minWidth: 26, textAlign: 'center' },
    roundBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    section: { fontFamily: fonts.heading, fontSize: 19, lineHeight: 26, marginTop: 6 },
    addBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 56, borderRadius: 20, borderWidth: 1.5, borderStyle: 'dashed' },
    addText: { fontSize: 15, fontWeight: '600' },
    help: { fontSize: 13, lineHeight: 19, textAlign: 'center' },
    footer: { borderTopWidth: 1, paddingHorizontal: 20, paddingTop: 14, gap: 12 },
    error: { fontSize: 13, fontWeight: '600' },
    save: { height: 54, borderRadius: 27, alignItems: 'center', justifyContent: 'center' },
    saveText: { fontSize: 16, fontWeight: '700' },
});
