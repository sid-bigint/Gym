import React, { memo, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useTheme } from '../../../store/useTheme';
import { fonts } from '../../../constants/theme';
import { formatAmount, GRAM_UNIT, Ingredient, IngredientUnit, nudge, parseAmount, withAmount, withUnit } from '../../../utils/recipe';

interface NumberFieldProps {
    value: number;
    onChange: (value: number) => void;
    label: string;
    style?: any;
}

/** Keeps what the user is typing ("1.", "") while the parent holds the parsed number. */
function NumberField({ value, onChange, label, style }: NumberFieldProps) {
    const [text, setText] = useState(formatAmount(value));

    useEffect(() => {
        setText(prev => (parseAmount(prev) === value ? prev : formatAmount(value)));
    }, [value]);

    return (
        <TextInput
            value={text}
            onChangeText={t => { setText(t); onChange(parseAmount(t)); }}
            onBlur={() => setText(formatAmount(value))}
            keyboardType="decimal-pad"
            selectTextOnFocus
            maxLength={7}
            accessibilityLabel={label}
            style={style}
        />
    );
}

interface IngredientRowProps {
    item: Ingredient;
    onChange: (item: Ingredient) => void;
    /** Leave out to hide the remove button. */
    onRemove?: (id: string) => void;
}

export const IngredientRow = memo(function IngredientRow({ item, onChange, onRemove }: IngredientRowProps) {
    const { colors } = useTheme();
    const [showUnits, setShowUnits] = useState(false);
    const quantity = item.quantity ?? item.grams;
    const unitGrams = item.unitGrams ?? 1;
    const unit = item.unit || 'g';
    const isWeight = unit === 'g' || unit === 'ml';
    const units = item.units?.length ? item.units : [GRAM_UNIT];

    const step = (direction: 1 | -1) => {
        Haptics.selectionAsync();
        onChange(withAmount(item, nudge(quantity, unitGrams, direction)));
    };

    const pickUnit = (next: IngredientUnit) => {
        Haptics.selectionAsync();
        onChange(withUnit(item, next));
        if (next.grams === 1) setShowUnits(false); // pieces stay open so their weight can be set
    };

    const setPieceWeight = (grams: number) => {
        const next = { label: unit, grams };
        const updated = withAmount(item, quantity, next);
        onChange({ ...updated, units: units.map(u => (u.label === unit ? next : u)) });
    };

    return (
        <View style={[styles.card, { backgroundColor: colors.background.card, borderColor: quantity > 0 ? colors.border.primary : colors.tint.redBorder }]}>
            <View style={styles.top}>
                <View style={{ flex: 1 }}>
                    <Text style={[styles.name, { color: colors.text.primary }]} numberOfLines={2}>{item.name}</Text>
                    <Text style={[styles.macros, { color: colors.text.tertiary }]}>
                        {isWeight || unit === 'portion' ? '' : `${formatAmount(item.grams)} g · `}P {item.protein} · C {item.carbs} · F {item.fats}
                    </Text>
                </View>
                <Text style={[styles.kcal, { color: colors.text.primary }]}>
                    {item.calories}<Text style={[styles.kcalUnit, { color: colors.text.tertiary }]}> kcal</Text>
                </Text>
            </View>

            <View style={styles.controls}>
                <View style={[styles.stepper, { backgroundColor: colors.background.elevated }]}>
                    <TouchableOpacity onPress={() => step(-1)} style={styles.stepBtn} accessibilityLabel={`Less ${item.name}`}>
                        <Ionicons name="remove" size={20} color={colors.text.primary} />
                    </TouchableOpacity>
                    <NumberField
                        value={quantity}
                        onChange={q => onChange(withAmount(item, q))}
                        label={`Amount of ${item.name}`}
                        style={[styles.amount, { color: colors.text.primary }]}
                    />
                    <TouchableOpacity onPress={() => step(1)} style={styles.stepBtn} accessibilityLabel={`More ${item.name}`}>
                        <Ionicons name="add" size={20} color={colors.text.primary} />
                    </TouchableOpacity>
                </View>

                <TouchableOpacity
                    onPress={() => setShowUnits(v => !v)}
                    style={[styles.unitBtn, { backgroundColor: colors.tint.accentBg }]}
                    accessibilityLabel={`Unit: ${unit}. Change unit`}
                    accessibilityState={{ expanded: showUnits }}
                >
                    <Text style={[styles.unitText, { color: colors.tint.accentText }]} numberOfLines={1}>{unit}</Text>
                    <Ionicons name={showUnits ? 'chevron-up' : 'chevron-down'} size={16} color={colors.tint.accentText} />
                </TouchableOpacity>

                {onRemove && (
                    <TouchableOpacity onPress={() => onRemove(item.id)} style={styles.stepBtn} accessibilityLabel={`Remove ${item.name}`}>
                        <Ionicons name="trash-outline" size={20} color={colors.tint.redText} />
                    </TouchableOpacity>
                )}
            </View>

            {showUnits && (
                <View style={[styles.unitPanel, { borderTopColor: colors.border.primary }]}>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{ gap: 8 }}>
                        {units.map(u => {
                            const selected = u.label === unit;
                            return (
                                <TouchableOpacity
                                    key={u.label}
                                    onPress={() => pickUnit(u)}
                                    accessibilityState={{ selected }}
                                    style={[styles.chip, { borderColor: selected ? colors.accent.primary : colors.border.primary, backgroundColor: selected ? colors.accent.primary : colors.background.elevated }]}
                                >
                                    <Text style={[styles.chipText, { color: selected ? colors.text.inverse : colors.text.secondary }]}>
                                        {u.label === 'g' ? 'grams' : u.label}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </ScrollView>
                    {!isWeight && unit !== 'portion' && (
                        <View style={styles.pieceRow}>
                            <Text style={[styles.pieceText, { color: colors.text.secondary }]} numberOfLines={1}>1 {unit}{/^(small|medium|large)$/.test(unit) ? " one" : ""} weighs</Text>
                            <NumberField
                                value={unitGrams}
                                onChange={setPieceWeight}
                                label={`Weight of one ${unit} in grams`}
                                style={[styles.pieceInput, { color: colors.text.primary, backgroundColor: colors.background.elevated, borderColor: colors.border.primary }]}
                            />
                            <Text style={[styles.pieceText, { color: colors.text.secondary }]}>g</Text>
                        </View>
                    )}
                </View>
            )}
        </View>
    );
});

const styles = StyleSheet.create({
    card: { borderWidth: 1, borderRadius: 22, padding: 14, gap: 12 },
    top: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
    name: { fontSize: 16, fontWeight: '600' },
    macros: { fontSize: 12, marginTop: 2 },
    kcal: { fontFamily: fonts.heading, fontSize: 20, lineHeight: 24 },
    kcalUnit: { fontFamily: fonts.headingMedium, fontSize: 12 },
    controls: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    stepper: { flex: 1, flexDirection: 'row', alignItems: 'center', borderRadius: 22 },
    stepBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    amount: { flex: 1, minWidth: 44, height: 44, padding: 0, textAlign: 'center', fontFamily: fonts.heading, fontSize: 18 },
    unitBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, height: 44, maxWidth: 140, paddingHorizontal: 14, borderRadius: 22 },
    unitText: { fontSize: 14, fontWeight: '700', flexShrink: 1 },
    unitPanel: { borderTopWidth: 1, paddingTop: 12, gap: 12 },
    chip: { height: 40, paddingHorizontal: 16, borderRadius: 20, borderWidth: 1, justifyContent: 'center' },
    chipText: { fontSize: 14, fontWeight: '600' },
    pieceRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    pieceText: { fontSize: 14, flexShrink: 1 },
    pieceInput: { width: 84, height: 44, borderRadius: 16, borderWidth: 1, padding: 0, textAlign: 'center', fontFamily: fonts.heading, fontSize: 16 },
});
