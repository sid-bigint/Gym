import React, { useState } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../store/useTheme';
import { fonts } from '../../../constants/theme';
import * as Haptics from 'expo-haptics';

interface CustomFoodFormProps {
    onSave: (food: { name: string; calories: number; protein: number; carbs: number; fats: number }) => void;
    onCancel: () => void;
    initialName?: string;
    saveLabel?: string;
}

export const CustomFoodForm: React.FC<CustomFoodFormProps> = ({ onSave, onCancel, initialName = '', saveLabel = 'Save & add to log' }) => {
    const { colors } = useTheme();
    const [form, setForm] = useState({
        name: initialName,
        calories: '',
        protein: '',
        carbs: '',
        fats: ''
    });

    const handleSave = () => {
        if (!form.name || !form.calories) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
            return;
        }

        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        onSave({
            name: form.name,
            calories: parseFloat(form.calories) || 0,
            protein: parseFloat(form.protein) || 0,
            carbs: parseFloat(form.carbs) || 0,
            fats: parseFloat(form.fats) || 0,
        });
    };

    const inputColors = {
        backgroundColor: colors.background.elevated,
        borderColor: colors.border.primary,
        color: colors.text.primary,
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
            <View style={styles.header}>
                <View style={[styles.iconBox, { backgroundColor: colors.tint.accentBg }]}>
                    <Ionicons name="add" size={24} color={colors.tint.accentText} />
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={[styles.title, { color: colors.text.primary }]}>Create custom food</Text>
                    <Text style={[styles.subtitle, { color: colors.text.tertiary }]}>Define macros per 100g</Text>
                </View>
                <TouchableOpacity onPress={onCancel} style={styles.closeBtn} accessibilityLabel="Cancel">
                    <Ionicons name="close" size={22} color={colors.text.tertiary} />
                </TouchableOpacity>
            </View>

            <View style={styles.form}>
                <View>
                    <Text style={[styles.label, { color: colors.text.secondary }]}>Food name</Text>
                    <TextInput
                        style={[styles.input, inputColors]}
                        placeholder="e.g. Grandma's Apple Pie"
                        placeholderTextColor={colors.text.tertiary}
                        value={form.name}
                        onChangeText={t => setForm(f => ({ ...f, name: t }))}
                    />
                </View>

                <View style={styles.grid}>
                    <View style={styles.gridItem}>
                        <Text style={[styles.label, { color: colors.text.secondary }]}>Calories</Text>
                        <TextInput
                            style={[styles.input, styles.numberInput, inputColors]}
                            placeholder="0"
                            placeholderTextColor={colors.text.tertiary}
                            keyboardType="numeric"
                            value={form.calories}
                            onChangeText={t => setForm(f => ({ ...f, calories: t }))}
                        />
                    </View>
                    <View style={styles.gridItem}>
                        <Text style={[styles.label, { color: colors.nutrition.protein }]}>Protein (g)</Text>
                        <TextInput
                            style={[styles.input, styles.numberInput, inputColors]}
                            placeholder="0"
                            placeholderTextColor={colors.text.tertiary}
                            keyboardType="numeric"
                            value={form.protein}
                            onChangeText={t => setForm(f => ({ ...f, protein: t }))}
                        />
                    </View>
                </View>

                <View style={styles.grid}>
                    <View style={styles.gridItem}>
                        <Text style={[styles.label, { color: colors.nutrition.carbs }]}>Carbs (g)</Text>
                        <TextInput
                            style={[styles.input, styles.numberInput, inputColors]}
                            placeholder="0"
                            placeholderTextColor={colors.text.tertiary}
                            keyboardType="numeric"
                            value={form.carbs}
                            onChangeText={t => setForm(f => ({ ...f, carbs: t }))}
                        />
                    </View>
                    <View style={styles.gridItem}>
                        <Text style={[styles.label, { color: colors.nutrition.fats }]}>Fats (g)</Text>
                        <TextInput
                            style={[styles.input, styles.numberInput, inputColors]}
                            placeholder="0"
                            placeholderTextColor={colors.text.tertiary}
                            keyboardType="numeric"
                            value={form.fats}
                            onChangeText={t => setForm(f => ({ ...f, fats: t }))}
                        />
                    </View>
                </View>

                <TouchableOpacity
                    style={[styles.saveBtn, { backgroundColor: colors.accent.primary }]}
                    onPress={handleSave}
                >
                    <Text style={[styles.saveBtnText, { color: colors.text.inverse }]}>{saveLabel}</Text>
                </TouchableOpacity>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        borderRadius: 24,
        borderWidth: 1,
        padding: 18,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 18,
    },
    iconBox: {
        width: 44,
        height: 44,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    title: {
        fontFamily: fonts.heading,
        fontSize: 18,
        lineHeight: 24,
    },
    subtitle: {
        fontSize: 12,
    },
    closeBtn: {
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
    },
    form: {
        gap: 14,
    },
    label: {
        fontSize: 13,
        fontWeight: '600',
        marginBottom: 6,
    },
    input: {
        height: 52,
        borderRadius: 16,
        borderWidth: 1,
        paddingHorizontal: 16,
        fontSize: 16,
    },
    numberInput: {
        fontFamily: fonts.heading,
        fontSize: 18,
    },
    grid: {
        flexDirection: 'row',
        gap: 12,
    },
    gridItem: {
        flex: 1,
    },
    saveBtn: {
        height: 52,
        borderRadius: 26,
        alignItems: 'center',
        justifyContent: 'center',
        marginTop: 6,
    },
    saveBtnText: {
        fontSize: 16,
        fontWeight: '700',
    },
});
