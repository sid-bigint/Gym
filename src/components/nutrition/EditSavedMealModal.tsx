import { KeyboardAvoider } from '../KeyboardAvoider';
import { useBottomSpace } from '../../hooks/useBottomSpace';
import React, { useState, useEffect, useMemo } from 'react';
import { Modal, StyleSheet, Text, TextInput, TouchableOpacity, View, ScrollView, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../store/useTheme';
import { fonts } from '../../constants/theme';
import { SavedMeal, SavedMealItem } from '../../services/savedMealsService';

interface EditSavedMealModalProps {
    visible: boolean;
    meal: SavedMeal | null;
    onClose: () => void;
    onSave: (id: number, name: string, items: SavedMealItem[]) => void;
}

export const EditSavedMealModal: React.FC<EditSavedMealModalProps> = ({ visible, meal, onClose, onSave }) => {
    const { colors } = useTheme();
    const bottomSpace = useBottomSpace(20);
    const [name, setName] = useState('');
    const [items, setItems] = useState<SavedMealItem[]>([]);

    useEffect(() => {
        if (meal) {
            setName(meal.name);
            setItems(meal.items);
        }
    }, [meal, visible]);

    const totals = useMemo(() => {
        return items.reduce((acc, item) => ({
            calories: acc.calories + item.calories,
            protein: acc.protein + item.protein,
            carbs: acc.carbs + item.carbs,
            fats: acc.fats + item.fats,
        }), { calories: 0, protein: 0, carbs: 0, fats: 0 });
    }, [items]);

    const handleUpdateItem = (index: number, grams: number) => {
        const newItems = [...items];
        const item = newItems[index];
        const ratio = grams / item.grams;
        
        newItems[index] = {
            ...item,
            grams,
            calories: Math.round(item.calories * ratio),
            protein: Math.round(item.protein * ratio * 10) / 10,
            carbs: Math.round(item.carbs * ratio * 10) / 10,
            fats: Math.round(item.fats * ratio * 10) / 10,
        };
        setItems(newItems);
    };

    const handleRemoveItem = (index: number) => {
        setItems(items.filter((_, i) => i !== index));
    };

    if (!meal) return null;

    return (
        <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
            <KeyboardAvoider style={styles.overlay}>
                <View style={[styles.content, { backgroundColor: colors.background.primary }]}>
                    <View style={[styles.header, { borderBottomColor: colors.border.primary }]}>
                        <Text style={[styles.title, { color: colors.text.primary }]}>Edit template</Text>
                        <TouchableOpacity
                            onPress={onClose}
                            style={[styles.closeBtn, { backgroundColor: colors.background.elevated }]}
                            accessibilityRole="button"
                            accessibilityLabel="Close"
                        >
                            <Ionicons name="close" size={20} color={colors.text.primary} />
                        </TouchableOpacity>
                    </View>

                    <ScrollView style={styles.body}>
                        <Text style={[styles.label, { color: colors.text.secondary }]}>Template name</Text>
                        <TextInput
                            style={[styles.input, { color: colors.text.primary, backgroundColor: colors.background.elevated, borderColor: colors.border.primary }]}
                            value={name}
                            onChangeText={setName}
                        />

                        <View style={[styles.summaryCard, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                            <Text style={[styles.summaryTitle, { color: colors.text.primary }]}>Total macros</Text>
                            <View style={styles.summaryGrid}>
                                <View style={styles.summaryItem}>
                                    <Text style={[styles.summaryVal, { color: colors.text.primary }]}>{Math.round(totals.calories)}</Text>
                                    <Text style={[styles.summaryLab, { color: colors.text.tertiary }]}>kcal</Text>
                                </View>
                                <View style={styles.summaryItem}>
                                    <Text style={[styles.summaryVal, { color: colors.tint.accentText }]}>{totals.protein.toFixed(1)}g</Text>
                                    <Text style={[styles.summaryLab, { color: colors.text.tertiary }]}>Protein</Text>
                                </View>
                                <View style={styles.summaryItem}>
                                    <Text style={[styles.summaryVal, { color: colors.tint.orangeText }]}>{totals.carbs.toFixed(1)}g</Text>
                                    <Text style={[styles.summaryLab, { color: colors.text.tertiary }]}>Carbs</Text>
                                </View>
                                <View style={styles.summaryItem}>
                                    <Text style={[styles.summaryVal, { color: colors.tint.blueText }]}>{totals.fats.toFixed(1)}g</Text>
                                    <Text style={[styles.summaryLab, { color: colors.text.tertiary }]}>Fats</Text>
                                </View>
                            </View>
                        </View>

                        <Text style={[styles.label, { color: colors.text.secondary, marginTop: 24 }]}>Ingredients</Text>
                        {items.map((item, idx) => (
                            <View key={idx} style={[styles.itemCard, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                                <View style={styles.itemHeader}>
                                    <Text style={[styles.itemName, { color: colors.text.primary }]} numberOfLines={1}>{item.name}</Text>
                                    <TouchableOpacity
                                        onPress={() => handleRemoveItem(idx)}
                                        style={styles.removeBtn}
                                        accessibilityRole="button"
                                        accessibilityLabel={`Remove ${item.name}`}
                                    >
                                        <Ionicons name="trash-outline" size={18} color={colors.tint.redText} />
                                    </TouchableOpacity>
                                </View>
                                <View style={styles.itemDetails}>
                                    <View style={styles.qtyBox}>
                                        <TextInput
                                            style={[styles.qtyInput, { color: colors.text.primary, borderBottomColor: colors.border.primary }]}
                                            value={String(item.grams)}
                                            keyboardType="numeric"
                                            onChangeText={(t) => handleUpdateItem(idx, Number(t) || 0)}
                                        />
                                        <Text style={[styles.qtyUnit, { color: colors.text.tertiary }]}>g</Text>
                                    </View>
                                    <Text style={[styles.itemMacros, { color: colors.text.tertiary }]}>
                                        {Math.round(item.calories)} kcal • P: {item.protein}g
                                    </Text>
                                </View>
                            </View>
                        ))}
                    </ScrollView>

                    <View style={[styles.footer, { paddingBottom: bottomSpace, borderTopColor: colors.border.primary }]}>
                        <TouchableOpacity 
                            style={[styles.saveBtn, { backgroundColor: colors.accent.primary }]}
                            onPress={() => onSave(meal.id, name, items)}
                        >
                            <Text style={[styles.saveBtnText, { color: colors.text.inverse }]}>Update template</Text>
                        </TouchableOpacity>
                    </View>
                </View>
            </KeyboardAvoider>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
    content: { borderTopLeftRadius: 28, borderTopRightRadius: 28, height: '90%' },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1 },
    title: { fontFamily: fonts.heading, fontSize: 20 },
    body: { padding: 20 },
    label: { fontSize: 13, fontWeight: '600', marginBottom: 8 },
    input: { height: 50, borderRadius: 16, borderWidth: 1, paddingHorizontal: 16, marginBottom: 16, fontSize: 16 },
    summaryCard: { padding: 16, borderRadius: 22, borderWidth: 1 },
    summaryTitle: { fontFamily: fonts.heading, fontSize: 17, marginBottom: 12 },
    summaryGrid: { flexDirection: 'row', justifyContent: 'space-between' },
    summaryItem: { alignItems: 'center' },
    summaryVal: { fontFamily: fonts.heading, fontSize: 18 },
    summaryLab: { fontSize: 12, marginTop: 2 },
    itemCard: { paddingHorizontal: 16, paddingTop: 6, paddingBottom: 14, borderRadius: 22, borderWidth: 1, marginBottom: 12 },
    itemHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
    itemName: { fontSize: 15, fontWeight: '600', flex: 1, marginRight: 12 },
    itemDetails: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    qtyBox: { flexDirection: 'row', alignItems: 'center', gap: 4 },
    qtyInput: { fontSize: 16, fontWeight: '700', borderBottomWidth: 1, minWidth: 48, textAlign: 'center' },
    qtyUnit: { fontSize: 14 },
    itemMacros: { fontSize: 12 },
    footer: { padding: 20, borderTopWidth: 1 },
    saveBtn: { height: 52, borderRadius: 999, alignItems: 'center', justifyContent: 'center' },
    saveBtnText: { fontSize: 16, fontWeight: '700' },
    closeBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    removeBtn: { width: 44, height: 44, marginRight: -12, alignItems: 'center', justifyContent: 'center' },
});
