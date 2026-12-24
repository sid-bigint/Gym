import { KeyboardAvoider } from '../KeyboardAvoider';
import { useBottomSpace } from '../../hooks/useBottomSpace';
import React, { useState, useEffect, useMemo } from 'react';
import { Modal, StyleSheet, Text, TextInput, TouchableOpacity, View, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../store/useTheme';
import { fonts } from '../../constants/theme';
import { RecentFood } from '../../store/useNutritionStore';
import { getMealTypeByTime } from '../../utils/nutritionUtils';

interface QuickQuantityModalProps {
    visible: boolean;
    food: RecentFood | null;
    onClose: () => void;
    onAdd: (quantity: number, unit: 'grams' | 'servings', mealType: 'breakfast' | 'lunch' | 'dinner' | 'snack') => void;
}

export const QuickQuantityModal: React.FC<QuickQuantityModalProps> = ({ visible, food, onClose, onAdd }) => {
    const { colors } = useTheme();
    const bottomSpace = useBottomSpace(20);
    const [quantity, setQuantity] = useState('100');
    const [unit, setUnit] = useState<'grams' | 'servings'>('grams');
    const [mealType, setMealType] = useState<'breakfast' | 'lunch' | 'dinner' | 'snack'>('snack');
    const [activePreset, setActivePreset] = useState<number | null>(null);

    useEffect(() => {
        if (visible) {
            setQuantity('100');
            setUnit('grams');
            setMealType(getMealTypeByTime());
            setActivePreset(null);
        }
    }, [visible]);

    const presets = useMemo(() => {
        if (!food?.servingSize) return [];
        const base = food.servingSize;
        const unitLabel = food.servingUnit || 'Nos';
        return [
            { label: `0.5 ${unitLabel}`, value: base * 0.5 },
            { label: `1 ${unitLabel}`, value: base },
            { label: `1.5 ${unitLabel}`, value: base * 1.5 },
            { label: `2 ${unitLabel}`, value: base * 2 },
        ];
    }, [food]);

    if (!food) return null;

    const multiplier = unit === 'grams' ? Number(quantity) / 100 : Number(quantity);
    const preview = {
        calories: Math.round(food.calories * multiplier),
        protein: Math.round(food.protein * multiplier * 10) / 10,
        carbs: Math.round(food.carbs * multiplier * 10) / 10,
        fats: Math.round(food.fats * multiplier * 10) / 10,
    };

    const handlePresetPress = (value: number, index: number) => {
        setQuantity(value.toString());
        setUnit('grams');
        setActivePreset(index);
    };

    return (
        <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
            <KeyboardAvoider style={styles.overlay}>
                <TouchableOpacity style={StyleSheet.absoluteFill} activeOpacity={1} onPress={onClose} />
                <View style={[styles.content, { backgroundColor: colors.background.card, borderColor: colors.border.primary, borderWidth: 1, paddingBottom: bottomSpace }]}>
                    <View style={[styles.indicator, { backgroundColor: colors.border.primary }]} />
                    <View style={styles.header}>
                        <View style={{ flex: 1 }}>
                            <Text style={[styles.foodName, { color: colors.text.primary }]}>{food.name}</Text>
                            <Text style={[styles.foodMeta, { color: colors.text.tertiary }]}>
                                {food.calories} kcal / 100g
                            </Text>
                        </View>
                        <TouchableOpacity onPress={onClose} style={[styles.closeBtn, { backgroundColor: colors.background.elevated }]} accessibilityRole="button" accessibilityLabel="Close">
                            <Ionicons name="close" size={20} color={colors.text.primary} />
                        </TouchableOpacity>
                    </View>

                    <ScrollView style={styles.body} showsVerticalScrollIndicator={false}>
                        <View style={[styles.previewRow, { backgroundColor: colors.background.elevated }]}>
                            <View style={styles.previewItem}>
                                <Text style={[styles.previewValue, { color: colors.text.primary }]}>{preview.calories}</Text>
                                <Text style={[styles.previewLabel, { color: colors.text.tertiary }]}>kcal</Text>
                            </View>
                            <View style={[styles.previewDivider, { backgroundColor: colors.border.primary }]} />
                            <View style={styles.previewItem}>
                                <Text style={[styles.previewValue, { color: colors.tint.accentText }]}>{preview.protein}g</Text>
                                <Text style={[styles.previewLabel, { color: colors.text.tertiary }]}>Protein</Text>
                            </View>
                            <View style={[styles.previewDivider, { backgroundColor: colors.border.primary }]} />
                            <View style={styles.previewItem}>
                                <Text style={[styles.previewValue, { color: colors.tint.orangeText }]}>{preview.carbs}g</Text>
                                <Text style={[styles.previewLabel, { color: colors.text.tertiary }]}>Carbs</Text>
                            </View>
                            <View style={[styles.previewDivider, { backgroundColor: colors.border.primary }]} />
                            <View style={styles.previewItem}>
                                <Text style={[styles.previewValue, { color: colors.tint.blueText }]}>{preview.fats}g</Text>
                                <Text style={[styles.previewLabel, { color: colors.text.tertiary }]}>Fats</Text>
                            </View>
                        </View>

                        <View style={styles.unitToggleRow}>
                            <Text style={[styles.sectionTitle, { color: colors.text.primary }]}>Quantity</Text>
                            <View style={[styles.toggleContainer, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                                <TouchableOpacity 
                                    onPress={() => { setUnit('grams'); setActivePreset(null); }}
                                    style={[styles.toggleBtn, unit === 'grams' && { backgroundColor: colors.background.elevated }]}
                                >
                                    <Text style={[styles.toggleBtnText, { color: unit === 'grams' ? colors.tint.accentText : colors.text.tertiary }]}>Grams</Text>
                                </TouchableOpacity>
                                <TouchableOpacity 
                                    onPress={() => { setUnit('servings'); setActivePreset(null); }}
                                    style={[styles.toggleBtn, unit === 'servings' && { backgroundColor: colors.background.elevated }]}
                                >
                                    <Text style={[styles.toggleBtnText, { color: unit === 'servings' ? colors.tint.accentText : colors.text.tertiary }]}>Nos</Text>
                                </TouchableOpacity>
                            </View>
                        </View>

                        <View style={[styles.inputWrapper, { backgroundColor: colors.background.elevated, borderColor: colors.border.primary }]}>
                            <TextInput
                                style={[styles.input, { color: colors.text.primary }]}
                                value={quantity}
                                onChangeText={(t) => { setQuantity(t); setActivePreset(null); }}
                                keyboardType="numeric"
                                selectTextOnFocus
                            />
                            <Text style={[styles.inputUnit, { color: colors.text.tertiary }]}>{unit === 'grams' ? 'g' : 'Nos'}</Text>
                        </View>

                        {presets.length > 0 && (
                            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.presetScroll} contentContainerStyle={styles.presetContent}>
                                {presets.map((p, idx) => (
                                    <TouchableOpacity 
                                        key={idx}
                                        onPress={() => handlePresetPress(p.value, idx)}
                                        style={[
                                            styles.presetBtn, 
                                            { backgroundColor: colors.background.card, borderColor: colors.border.primary },
                                            activePreset === idx && { borderColor: colors.accent.primary, backgroundColor: colors.accent.primary }
                                        ]}
                                    >
                                        <Text style={[styles.presetText, { color: colors.text.primary }, activePreset === idx && { color: colors.text.inverse }]}>{p.label}</Text>
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>
                        )}

                        <View style={styles.mealHeaderRow}>
                            <Text style={[styles.sectionTitle, { color: colors.text.primary }]}>Meal type</Text>
                            <View style={[styles.autoBadge, { backgroundColor: colors.tint.accentBg }]}>
                                <Ionicons name="sparkles" size={12} color={colors.tint.accentText} />
                                <Text style={[styles.autoText, { color: colors.tint.accentText }]}>Auto</Text>
                            </View>
                        </View>
                        <View style={styles.mealGrid}>
                            {['breakfast', 'lunch', 'dinner', 'snack'].map((type) => (
                                <TouchableOpacity 
                                    key={type}
                                    onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setMealType(type as any); }}
                                    style={[
                                        styles.mealBtn, 
                                        { backgroundColor: colors.background.card, borderColor: colors.border.primary },
                                        mealType === type && { borderColor: colors.accent.primary, backgroundColor: colors.accent.primary }
                                    ]}
                                >
                                    <Text style={[
                                        styles.mealBtnText, 
                                        { color: colors.text.secondary },
                                        mealType === type && { color: colors.text.inverse }
                                    ]}>
                                        {type.charAt(0).toUpperCase() + type.slice(1)}
                                    </Text>
                                </TouchableOpacity>
                            ))}
                        </View>

                        <TouchableOpacity 
                            style={[styles.addBtn, { backgroundColor: colors.accent.primary }]}
                            onPress={() => onAdd(Number(quantity), unit, mealType)}
                            activeOpacity={0.8}
                        >
                            <Text style={[styles.addBtnText, { color: colors.text.inverse }]}>Log to {mealType.charAt(0).toUpperCase() + mealType.slice(1)}</Text>
                            <Ionicons name="chevron-forward" size={18} color={colors.text.inverse} />
                        </TouchableOpacity>
                    </ScrollView>
                </View>
            </KeyboardAvoider>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'flex-end',
    },
    content: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingBottom: 40, maxHeight: '85%' },
    indicator: { width: 40, height: 5, borderRadius: 3, alignSelf: 'center', marginTop: 12 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, padding: 20, paddingBottom: 16 },
    foodName: { fontFamily: fonts.heading, fontSize: 20 },
    foodMeta: {
        fontSize: 13,
        marginTop: 4,
        fontWeight: '500',
    },
    closeBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    body: { paddingHorizontal: 20 },
    previewRow: { flexDirection: 'row', paddingVertical: 16, paddingHorizontal: 8, borderRadius: 22, marginBottom: 20, alignItems: 'center' },
    previewItem: {
        flex: 1,
        alignItems: 'center',
    },
    previewValue: { fontFamily: fonts.heading, fontSize: 18 },
    previewLabel: { fontSize: 12, marginTop: 2 },
    previewDivider: { width: 1, height: '60%' },
    unitToggleRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    sectionTitle: { fontFamily: fonts.heading, fontSize: 17 },
    toggleContainer: { flexDirection: 'row', borderRadius: 16, borderWidth: 1, padding: 4 },
    toggleBtn: { paddingHorizontal: 16, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    toggleBtnText: { fontSize: 13, fontWeight: '600' },
    inputWrapper: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 18, paddingHorizontal: 20, height: 60, marginBottom: 16 },
    input: { flex: 1, fontFamily: fonts.heading, fontSize: 24 },
    inputUnit: { fontSize: 14, fontWeight: '600' },
    presetScroll: { marginBottom: 20 },
    presetContent: {
        gap: 8,
        paddingRight: 24,
    },
    presetBtn: { paddingHorizontal: 16, height: 44, borderRadius: 999, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    presetText: { fontSize: 14, fontWeight: '600' },
    mealHeaderRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    autoBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999, gap: 4 },
    autoText: { fontSize: 12, fontWeight: '600' },
    mealGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    mealBtn: { flex: 1, minWidth: '45%', height: 46, borderRadius: 999, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    mealBtnText: { fontSize: 14, fontWeight: '600' },
    addBtn: { height: 54, borderRadius: 999, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 24, marginBottom: 20 },
    addBtnText: { fontSize: 16, fontWeight: '700' },
});
