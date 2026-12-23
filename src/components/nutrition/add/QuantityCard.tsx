import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../store/useTheme';
import { fonts } from '../../../constants/theme';
import * as Haptics from 'expo-haptics';

interface QuantityCardProps {
    food: {
        name: string;
        per100g: {
            calories: number;
            protein: number;
            carbs: number;
            fats: number;
        };
        servingOptions?: { label: string; grams: number }[];
    };
    onAdd: (quantity: number, unit: 'g' | 'pc') => void;
    onCancel: () => void;
}

export const QuantityCard: React.FC<QuantityCardProps> = ({ food, onAdd, onCancel }) => {
    const { colors } = useTheme();
    const [quantity, setQuantity] = useState('100');
    const [unit, setUnit] = useState<'g' | 'pc'>('g');

    const hasNosOption = food.servingOptions && food.servingOptions.length > 0;
    const presets = unit === 'g' ? [100, 150, 200, 250] : [1, 2, 3, 4];
    const servingWeight = hasNosOption ? food.servingOptions![0].grams : null;

    const amount = parseFloat(quantity.replace(',', '.')) || 0;

    const calculateMacros = () => {
        const q = amount;
        let multiplier = 0;

        if (unit === 'g') {
            multiplier = q / 100;
        } else {
            if (hasNosOption) {
                multiplier = (q * servingWeight!) / 100;
            } else {
                multiplier = q; // Fallback
            }
        }

        return {
            calories: Math.round(food.per100g.calories * multiplier),
            protein: Math.round(food.per100g.protein * multiplier * 10) / 10,
            carbs: Math.round(food.per100g.carbs * multiplier * 10) / 10,
            fats: Math.round(food.per100g.fats * multiplier * 10) / 10,
        };
    };

    const macros = calculateMacros();

    const unitOptions: { key: 'g' | 'pc'; label: string; start: string }[] = [
        { key: 'g', label: 'Grams', start: '100' },
        { key: 'pc', label: 'Nos', start: '1' },
    ];

    const macroItems = [
        { label: 'kcal', value: `${macros.calories}`, color: colors.nutrition.calories },
        { label: 'Protein', value: `${macros.protein}g`, color: colors.nutrition.protein },
        { label: 'Carbs', value: `${macros.carbs}g`, color: colors.nutrition.carbs },
        { label: 'Fats', value: `${macros.fats}g`, color: colors.nutrition.fats },
    ];

    return (
        <View style={[styles.container, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
            <View style={styles.header}>
                <View style={{ flex: 1 }}>
                    <Text style={[styles.foodName, { color: colors.text.primary }]}>{food.name}</Text>
                    <Text style={[styles.baseInfo, { color: colors.text.tertiary }]}>
                        {food.per100g.calories} kcal / 100g
                    </Text>
                </View>
                <TouchableOpacity
                    onPress={onCancel}
                    style={[styles.closeBtn, { backgroundColor: colors.background.elevated }]}
                    accessibilityLabel="Close"
                >
                    <Ionicons name="close" size={20} color={colors.text.secondary} />
                </TouchableOpacity>
            </View>

            <View style={[styles.segments, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                {unitOptions.map(({ key, label, start }) => {
                    const selected = unit === key;
                    return (
                        <TouchableOpacity
                            key={key}
                            style={[styles.segment, selected && { backgroundColor: colors.background.elevated }]}
                            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setUnit(key); setQuantity(start); }}
                            accessibilityState={{ selected }}
                        >
                            <Text style={[styles.segmentText, { color: selected ? colors.tint.accentText : colors.text.tertiary }]}>{label}</Text>
                        </TouchableOpacity>
                    );
                })}
            </View>
            {unit === 'pc' && servingWeight && (
                <Text style={[styles.servingNote, { color: colors.text.tertiary }]}>1 Nos = {servingWeight}g</Text>
            )}

            <View style={styles.presetsRow}>
                {presets.map(p => {
                    const selected = quantity === p.toString();
                    return (
                        <TouchableOpacity
                            key={p}
                            style={[
                                styles.preset,
                                { backgroundColor: colors.background.card, borderColor: colors.border.primary },
                                selected && { backgroundColor: colors.accent.primary, borderColor: colors.accent.primary }
                            ]}
                            onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setQuantity(p.toString()); }}
                            accessibilityState={{ selected }}
                        >
                            <Text style={[styles.presetText, { color: selected ? colors.text.inverse : colors.text.secondary }]}>
                                {p}{unit === 'g' ? 'g' : ''}
                            </Text>
                        </TouchableOpacity>
                    );
                })}
            </View>

            <View style={[styles.inputWrapper, { backgroundColor: colors.background.elevated, borderColor: colors.border.primary }]}>
                <TextInput
                    style={[styles.input, { color: colors.text.primary }]}
                    value={quantity}
                    onChangeText={setQuantity}
                    keyboardType="numeric"
                    placeholder="0"
                    placeholderTextColor={colors.text.tertiary}
                    selectTextOnFocus
                />
                <Text style={[styles.inputUnit, { color: colors.text.tertiary }]}>{unit === 'g' ? 'grams' : 'pieces'}</Text>
            </View>

            <View style={[styles.macroGrid, { backgroundColor: colors.background.elevated }]}>
                {macroItems.map(m => (
                    <View key={m.label} style={styles.macroItem}>
                        <Text style={[styles.macroValue, { color: m.color }]} numberOfLines={1} adjustsFontSizeToFit>{m.value}</Text>
                        <Text style={[styles.macroLabel, { color: colors.text.tertiary }]}>{m.label}</Text>
                    </View>
                ))}
            </View>

            <TouchableOpacity
                style={[styles.addBtn, { backgroundColor: colors.accent.primary }, amount <= 0 && { opacity: 0.4 }]}
                disabled={amount <= 0}
                onPress={() => onAdd(amount, unit)}
                activeOpacity={0.8}
            >
                <Text style={[styles.addBtnText, { color: colors.text.inverse }]}>Add to meal</Text>
                <Ionicons name="add" size={20} color={colors.text.inverse} />
            </TouchableOpacity>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        borderRadius: 26,
        borderWidth: 1,
        padding: 18,
        width: '100%',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 12,
        marginBottom: 16,
    },
    foodName: {
        fontFamily: fonts.heading,
        fontSize: 20,
        lineHeight: 26,
    },
    baseInfo: {
        fontSize: 13,
        marginTop: 2,
    },
    closeBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
    },
    segments: {
        flexDirection: 'row',
        borderRadius: 16,
        borderWidth: 1,
        padding: 4,
    },
    segment: {
        flex: 1,
        minHeight: 44,
        borderRadius: 12,
        alignItems: 'center',
        justifyContent: 'center',
    },
    segmentText: {
        fontSize: 14,
        fontWeight: '600',
    },
    servingNote: {
        fontSize: 12,
        marginTop: 8,
        textAlign: 'center',
    },
    presetsRow: {
        flexDirection: 'row',
        marginVertical: 14,
        gap: 8,
    },
    preset: {
        flex: 1,
        height: 44,
        borderRadius: 22,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    presetText: {
        fontSize: 14,
        fontWeight: '700',
    },
    inputWrapper: {
        flexDirection: 'row',
        alignItems: 'center',
        borderWidth: 1,
        borderRadius: 18,
        paddingHorizontal: 18,
        height: 60,
        marginBottom: 14,
    },
    input: {
        flex: 1,
        height: '100%',
        paddingVertical: 0,
        fontFamily: fonts.heading,
        fontSize: 24,
    },
    inputUnit: {
        fontSize: 14,
        fontWeight: '600',
    },
    macroGrid: {
        flexDirection: 'row',
        gap: 8,
        paddingVertical: 14,
        paddingHorizontal: 10,
        borderRadius: 18,
        marginBottom: 16,
    },
    macroItem: {
        flex: 1,
        alignItems: 'center',
    },
    macroValue: {
        fontFamily: fonts.heading,
        fontSize: 18,
    },
    macroLabel: {
        fontSize: 12,
        marginTop: 2,
    },
    addBtn: {
        height: 54,
        borderRadius: 27,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
    },
    addBtnText: {
        fontSize: 16,
        fontWeight: '700',
    },
});
