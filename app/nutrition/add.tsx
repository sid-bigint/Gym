import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, ScrollView, StyleSheet, Text, TouchableOpacity, View, Animated } from 'react-native';
import { Stack, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { BlurView } from 'expo-blur';

import { useTheme } from '../../src/store/useTheme';
import { fonts } from '../../src/constants/theme';
import { useUserStore } from '../../src/store/useUserStore';
import { useNutritionStore } from '../../src/store/useNutritionStore';
import { getUserCustomFoods, addCustomFood, CustomFood } from '../../src/services/customFoodsService';
import { SavedMeal, deleteSavedMeal, getSavedMeals } from '../../src/services/savedMealsService';
import { useAlertStore } from '../../src/store/useAlertStore';
import { getMealTypeByTime } from '../../src/utils/nutritionUtils';
import { buildFoodLibrary } from '../../src/utils/foodLibrary';
import { setMealDraft } from '../../src/utils/mealDraft';
import { amountLabel, Ingredient, normalizeIngredient, unitsForFood } from '../../src/utils/recipe';

import { SourceSelector } from '../../src/components/nutrition/add/SourceSelector';
import { FoodSearch } from '../../src/components/nutrition/add/FoodSearch';
import { QuantityCard } from '../../src/components/nutrition/add/QuantityCard';
import { FloatingReviewCard } from '../../src/components/nutrition/add/FloatingReviewCard';
import { CustomFoodForm } from '../../src/components/nutrition/add/CustomFoodForm';
import { SavedMealsGrid } from '../../src/components/nutrition/add/SavedMealsGrid';
import { SavedMealSheet } from '../../src/components/nutrition/recipe/SavedMealSheet';

type AddSource = 'none' | 'search' | 'saved' | 'custom';

export default function AddFoodScreen() {
    const { colors } = useTheme();
    const { user } = useUserStore();
    const { recentFoods, createMealSession, mealSessions } = useNutritionStore();

    // Route params: sessionId (add-more flow) + mealType override
    const params = useLocalSearchParams<{ sessionId?: string; mealType?: string; source?: string }>();
    const targetSessionId = params.sessionId ? Number(params.sessionId) : undefined;

    // If adding to an existing session, find its name for the header
    const existingSession = targetSessionId
        ? mealSessions.find(s => s.id === targetSessionId)
        : undefined;

    const [mealType, setMealType] = useState<string>(
        params.mealType ?? getMealTypeByTime()
    );
    const [source, setSource] = useState<AddSource>(params.source === 'saved' ? 'saved' : 'search');
    const [showSourceSelector, setShowSourceSelector] = useState(false);
    const [selectedFood, setSelectedFood] = useState<any | null>(null);
    const [searchQuery, setSearchQuery] = useState('');
    const [addedItems, setAddedItems] = useState<any[]>([]);
    const [customFoods, setCustomFoods] = useState<CustomFood[]>([]);
    const [savedMeals, setSavedMeals] = useState<SavedMeal[]>([]);
    const overlayAnim = useRef(new Animated.Value(0)).current;
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [openMeal, setOpenMeal] = useState<SavedMeal | null>(null);
    const [customName, setCustomName] = useState('');

    // Keep the last list item clear of the floating review card (which sits 32 above the bottom)
    const [reviewCardHeight, setReviewCardHeight] = useState(190);
    const listBottomInset = addedItems.length > 0 ? reviewCardHeight + 32 + 16 : 40;

    useEffect(() => {
        if (selectedFood) {
            Animated.spring(overlayAnim, { toValue: 1, useNativeDriver: true, tension: 50, friction: 8 }).start();
        } else {
            overlayAnim.setValue(0);
        }
    }, [selectedFood]);

    const loadData = useCallback(async () => {
        if (!user?.id) return;
        const [cf, sm] = await Promise.all([getUserCustomFoods(user.id), getSavedMeals(user.id)]);
        setCustomFoods(cf);
        setSavedMeals(sm);
    }, [user?.id]);

    // Also runs when coming back from the meal builder
    useFocusEffect(useCallback(() => { loadData(); }, [loadData]));

    const combinedFoods = useMemo(() => buildFoodLibrary(customFoods), [customFoods]);

    // Recent foods only remember what was logged (say 5 g of oil), not values per 100 g,
    // so look the food up again instead of treating that amount as 100 g.
    const recentLibraryFoods = useMemo(() => {
        const byName = new Map(combinedFoods.map(f => [f.name, f]));
        return recentFoods.map(r => byName.get(r.name)).filter((f): f is NonNullable<typeof f> => !!f).slice(0, 8);
    }, [recentFoods, combinedFoods]);

    const filteredFoods = useMemo(() => {
        if (!searchQuery) {
            const staples = [
                'chicken_breast', 'egg_whole', 'egg_white', 'roti_whole_wheat', 'rice_white', 'oats',
                'paneer_bhurji', 'yogurt_greek', 'banana', 'apple', 'broccoli',
                'spinach', 'fish_salmon', 'sweet_potato', 'almonds', 'blueberry', 'strawberry',
                'whey_protein_powder', 'peanut_butter', 'milk_whole', 'milk_skim', 'paneer',
                'tofu', 'avocado', 'rice_brown', 'rice_basmati', 'almond_butter', 'coffee_black', 'tea_black',
            ];
            return combinedFoods.filter(f => staples.includes(f.id)).slice(0, 30);
        }
        return combinedFoods
            .filter(f =>
                f.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                f.category.toLowerCase().includes(searchQuery.toLowerCase())
            )
            .slice(0, 50);
    }, [combinedFoods, searchQuery]);

    const isAddingRef = useRef(false);

    const handleAddFoodToLog = (quantity: number, unit: 'g' | 'pc') => {
        if (!selectedFood || isAddingRef.current) return;
        isAddingRef.current = true;

        const multiplier = unit === 'g' ? quantity / 100 : quantity;
        let actualMultiplier = multiplier;
        if (unit === 'pc' && selectedFood.servingOptions?.length > 0) {
            actualMultiplier = (quantity * selectedFood.servingOptions[0].grams) / 100;
        }

        // Kept so the item can become an ingredient of a saved meal
        const serving = selectedFood.servingOptions?.[0];
        const grams = actualMultiplier * 100;
        const pieceUnit = serving && unitsForFood(selectedFood).find(u => u.grams === serving.grams && u.label !== 'g');
        const ingredient: Ingredient = normalizeIngredient({
            id: `item-${Date.now()}`,
            name: selectedFood.name,
            foodId: selectedFood.id,
            per100g: selectedFood.per100g,
            units: unitsForFood(selectedFood),
            grams,
            quantity: unit === 'pc' && pieceUnit ? quantity : grams,
            unit: unit === 'pc' && pieceUnit ? pieceUnit.label : 'g',
            unitGrams: unit === 'pc' && pieceUnit ? pieceUnit.grams : 1,
            calories: Math.round(selectedFood.per100g.calories * actualMultiplier),
            protein: Math.round(selectedFood.per100g.protein * actualMultiplier * 10) / 10,
            carbs: Math.round(selectedFood.per100g.carbs * actualMultiplier * 10) / 10,
            fats: Math.round(selectedFood.per100g.fats * actualMultiplier * 10) / 10,
        });

        const newItem = {
            ingredient,
            foodName: selectedFood.name,
            calories: Math.round(selectedFood.per100g.calories * actualMultiplier),
            protein:  Math.round(selectedFood.per100g.protein  * actualMultiplier),
            carbs:    Math.round(selectedFood.per100g.carbs    * actualMultiplier),
            fats:     Math.round(selectedFood.per100g.fats     * actualMultiplier),
            quantity,
            unit,
            mealType: mealType.toLowerCase(),
        };

        setAddedItems(prev => [...prev, newItem]);
        setSelectedFood(null);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setTimeout(() => { isAddingRef.current = false; }, 500);
    };

    const handleSaveCustomFood = async (food: any) => {
        if (!user?.id) return;
        const newId = await addCustomFood({
            userId: user.id as any,
            name: food.name,
            category: 'Custom',
            calories: food.calories,
            protein: food.protein,
            carbs: food.carbs,
            fats: food.fats,
        });
        await loadData();
        setSelectedFood({
            id: `custom-${newId}`,
            name: food.name,
            category: 'Custom',
            isCustom: true,
            per100g: { calories: food.calories, protein: food.protein, carbs: food.carbs, fats: food.fats },
        });
        setSource('search');
    };

    const toLogItem = (item: Ingredient) => ({
        ingredient: item,
        foodName: item.name,
        calories: item.calories,
        protein: item.protein,
        carbs: item.carbs,
        fats: item.fats,
        amountLabel: amountLabel(item),
        mealType: mealType.toLowerCase(),
    });

    // Nothing else picked yet: log the saved meal straight away under its own name.
    // Otherwise add it to the meal being put together.
    const logsDirectly = addedItems.length === 0 && !targetSessionId;

    const handleUseSavedMeal = async (meal: SavedMeal, items: Ingredient[]) => {
        const logItems = items.map(toLogItem);
        if (!logsDirectly) {
            setAddedItems(prev => [...prev, ...logItems]);
            setOpenMeal(null);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            return;
        }
        if (isSubmitting) return;
        setIsSubmitting(true);
        try {
            await createMealSession(meal.name, mealType, logItems as any);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            setOpenMeal(null);
            router.back();
        } catch {
            useAlertStore.getState().showAlert('Could not log this meal', 'Please try again.');
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleEditSavedMeal = (meal: SavedMeal) => {
        setOpenMeal(null);
        router.push({ pathname: '/nutrition/meal-builder' as any, params: { id: String(meal.id) } });
    };

    const handleDeleteSavedMeal = (meal: SavedMeal) => {
        setOpenMeal(null);
        useAlertStore.getState().showAlert(`Delete "${meal.name}"?`, 'Meals you already logged stay in your diary.', [
            { text: 'Cancel', style: 'cancel' },
            {
                text: 'Delete', style: 'destructive', onPress: async () => {
                    if (!user?.id) return;
                    await deleteSavedMeal(meal.id, user.id as any);
                    await loadData();
                },
            },
        ]);
    };

    // Create (or extend) a named meal session with all added items
    const handleFinish = async (sessionName: string) => {
        if (isSubmitting || addedItems.length === 0) return;
        setIsSubmitting(true);
        try {
            await createMealSession(
                sessionName || mealType,
                mealType,
                addedItems,
                targetSessionId   // undefined = new session, number = add to existing
            );
            router.back();
        } catch (e) {
            console.error("Failed to log meal", e);
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleSaveAsTemplate = () => {
        setMealDraft('', addedItems.map(item => item.ingredient));
        router.push('/nutrition/meal-builder' as any);
    };

    const headerTitle = existingSession
        ? `Add to "${existingSession.name}"`
        : 'Add food';

    // Default session name: existing session name, or time-based meal type
    const defaultSessionName = existingSession?.name ?? capitalize(getMealTypeByTime());

    return (
        <View style={[styles.container, { backgroundColor: colors.background.primary }]}>
            <Stack.Screen options={{
                headerShown: true,
                headerTitle,
                headerStyle: { backgroundColor: colors.background.primary },
                headerTitleStyle: { color: colors.text.primary, fontFamily: fonts.heading, fontSize: 20 },
                headerShadowVisible: false,
                headerLeft: () => (
                    <TouchableOpacity onPress={() => router.back()} style={styles.headerBtn} accessibilityLabel="Close">
                        <Ionicons name="close" size={24} color={colors.text.primary} />
                    </TouchableOpacity>
                ),
                headerRight: () => (
                    <TouchableOpacity onPress={() => setShowSourceSelector(true)} style={styles.headerBtn} accessibilityLabel="Meal type and source">
                        <Ionicons name="options-outline" size={22} color={colors.text.secondary} />
                    </TouchableOpacity>
                ),
            }} />

            <View style={[styles.content, { paddingTop: 8 }]}>
                {/* Source segments */}
                <View style={[styles.tabBar, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                    {([
                        { key: 'search' as AddSource, label: 'Library', icon: 'search' as const },
                        { key: 'saved'  as AddSource, label: 'My meals', icon: 'bookmark' as const },
                        { key: 'custom' as AddSource, label: 'New food', icon: 'add-circle' as const },
                    ]).map(tab => (
                        <TouchableOpacity
                            key={tab.key}
                            style={[styles.tabPill, source === tab.key && { backgroundColor: colors.background.elevated }]}
                            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setSource(tab.key); }}
                        >
                            <Ionicons
                                name={tab.icon}
                                size={16}
                                color={source === tab.key ? colors.tint.accentText : colors.text.tertiary}
                            />
                            <Text style={[
                                styles.tabLabel,
                                { color: source === tab.key ? colors.tint.accentText : colors.text.tertiary },
                            ]}>
                                {tab.label}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                {source === 'search' && (
                    <FoodSearch
                        searchQuery={searchQuery}
                        onSearchChange={setSearchQuery}
                        recentFoods={recentLibraryFoods}
                        searchResults={filteredFoods}
                        onSelectFood={setSelectedFood}
                        bottomInset={listBottomInset}
                        onCreateFood={name => { setCustomName(name); setSource('custom'); }}
                    />
                )}

                {source === 'custom' && (
                    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: listBottomInset }}>
                        <CustomFoodForm key={customName} initialName={customName} onSave={handleSaveCustomFood} onCancel={() => setSource('search')} />
                    </ScrollView>
                )}

                {source === 'saved' && (
                    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: listBottomInset }}>
                        <SavedMealsGrid meals={savedMeals} onSelect={setOpenMeal} onLongPress={handleEditSavedMeal} onCreate={() => router.push('/nutrition/meal-builder' as any)} />
                    </ScrollView>
                )}
            </View>

            {/* Quantity overlay */}
            {selectedFood && (
                <View style={styles.overlay}>
                    <Animated.View style={[StyleSheet.absoluteFill, { opacity: overlayAnim }]}>
                        <BlurView intensity={20} tint="dark" style={StyleSheet.absoluteFill}>
                            <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={() => setSelectedFood(null)} />
                        </BlurView>
                    </Animated.View>
                    <Animated.View style={[styles.overlayContent, {
                        opacity: overlayAnim,
                        transform: [{ scale: overlayAnim.interpolate({ inputRange: [0, 1], outputRange: [0.9, 1] }) }],
                    }]}>
                        <QuantityCard food={selectedFood} onAdd={handleAddFoodToLog} onCancel={() => setSelectedFood(null)} />
                    </Animated.View>
                </View>
            )}

            <SavedMealSheet
                meal={openMeal}
                actionLabel={logsDirectly ? `Log as ${mealType.toLowerCase()}` : 'Add to this meal'}
                busy={isSubmitting}
                onUse={handleUseSavedMeal}
                onEdit={handleEditSavedMeal}
                onDelete={handleDeleteSavedMeal}
                onClose={() => setOpenMeal(null)}
            />

            {/* Meal type picker */}
            <Modal visible={showSourceSelector} transparent animationType="slide" onRequestClose={() => setShowSourceSelector(false)}>
                <View style={styles.modalOverlay}>
                    <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={() => setShowSourceSelector(false)} />
                    <SourceSelector
                        selectedMealType={mealType}
                        selectedSource={source}
                        onSelectMealType={setMealType}
                        onSelectSource={(s) => { setSource(s); setShowSourceSelector(false); }}
                        onClose={() => setShowSourceSelector(false)}
                    />
                </View>
            </Modal>

            {/* Review card with session name */}
            <FloatingReviewCard
                items={addedItems}
                defaultSessionName={defaultSessionName}
                onFinish={handleFinish}
                onSaveTemplate={handleSaveAsTemplate}
                onCompactHeight={setReviewCardHeight}
                onRemoveItem={(idx) => {
                    const next = [...addedItems];
                    next.splice(idx, 1);
                    setAddedItems(next);
                }}
            />
        </View>
    );
}

function capitalize(s: string) {
    return s.charAt(0).toUpperCase() + s.slice(1);
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    content: { flex: 1, paddingHorizontal: 20 },
    headerBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    tabBar: { flexDirection: 'row', borderRadius: 16, padding: 4, marginBottom: 14, borderWidth: 1 },
    tabPill: { flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, borderRadius: 12 },
    tabLabel: { fontSize: 14, fontWeight: '600' },
    overlay: { ...StyleSheet.absoluteFillObject, justifyContent: 'center', padding: 20, zIndex: 1000 },
    overlayContent: {},
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)' },
});
