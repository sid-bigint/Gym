import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../store/useTheme';
import { fonts } from '../../../constants/theme';
import { SavedMeal } from '../../../services/savedMealsService';
import { perServing, totalsOf } from '../../../utils/recipe';
import * as Haptics from 'expo-haptics';

const { width } = Dimensions.get('window');
const COLUMN_WIDTH = (width - 40 - 12) / 2;

interface SavedMealsGridProps {
    meals: SavedMeal[];
    onSelect: (meal: SavedMeal) => void;
    onLongPress: (meal: SavedMeal) => void;
    onCreate: () => void;
}

export const SavedMealsGrid: React.FC<SavedMealsGridProps> = ({ meals, onSelect, onLongPress, onCreate }) => {
    const { colors } = useTheme();
    const { tint } = colors;

    const getMealIcon = (name: string): { icon: keyof typeof Ionicons.glyphMap; bg: string; fg: string } => {
        const n = name.toLowerCase();
        if (n.includes('breakfast')) return { icon: 'cafe-outline', bg: tint.orangeBg, fg: tint.orangeText };
        if (n.includes('lunch')) return { icon: 'leaf-outline', bg: tint.accentBg, fg: tint.accentText };
        if (n.includes('dinner')) return { icon: 'restaurant-outline', bg: tint.blueBg, fg: tint.blueText };
        if (n.includes('snack')) return { icon: 'nutrition-outline', bg: tint.purpleBg, fg: tint.purpleText };
        return { icon: 'fast-food-outline', bg: tint.accentBg, fg: tint.accentText };
    };

    // Per serving, because that is what gets logged by default
    const calculateCalories = (meal: SavedMeal) => perServing(totalsOf(meal.items), meal.servings).calories;

    return (
        <View>
            <TouchableOpacity
                style={[styles.create, { backgroundColor: colors.accent.primary }]}
                onPress={onCreate}
                activeOpacity={0.85}
            >
                <View style={[styles.createIcon, { backgroundColor: tint.onAccent }]}>
                    <Ionicons name="add" size={24} color={colors.accent.primary} />
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={[styles.createTitle, { color: colors.text.inverse }]}>Create a meal</Text>
                    <Text style={[styles.createSub, { color: colors.text.inverse }]}>Build it from ingredients, save it, log it any time</Text>
                </View>
            </TouchableOpacity>
            <Text style={[styles.title, { color: colors.text.primary }]}>My meals</Text>
            <View style={styles.grid}>
                {meals.map((meal) => {
                    const { icon, bg, fg } = getMealIcon(meal.name);
                    return (
                        <TouchableOpacity
                            key={meal.id}
                            style={[styles.card, { backgroundColor: colors.background.card, borderColor: colors.border.primary, width: COLUMN_WIDTH }]}
                            onPress={() => {
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                                onSelect(meal);
                            }}
                            onLongPress={() => {
                                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                                onLongPress(meal);
                            }}
                        >
                            <View style={[styles.iconTile, { backgroundColor: bg }]}>
                                <Ionicons name={icon} size={22} color={fg} />
                            </View>
                            <Text style={[styles.mealName, { color: colors.text.primary }]} numberOfLines={1}>
                                {meal.name}
                            </Text>
                            <Text style={[styles.mealCalories, { color: colors.text.primary }]}>
                                {calculateCalories(meal)}
                                <Text style={[styles.mealUnit, { color: colors.text.tertiary }]}> kcal</Text>
                            </Text>
                            <Text style={[styles.mealStats, { color: colors.text.tertiary }]}>
                                {meal.items.length} ingredient{meal.items.length === 1 ? '' : 's'}{meal.servings !== 1 ? ' · per serving' : ''}
                            </Text>
                        </TouchableOpacity>
                    );
                })}

                {meals.length === 0 && (
                    <View style={[styles.empty, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                        <View style={[styles.iconTile, { backgroundColor: tint.accentBg }]}>
                            <Ionicons name="star-outline" size={22} color={tint.accentText} />
                        </View>
                        <Text style={[styles.emptyText, { color: colors.text.tertiary }]}>No meals yet. Create your first one above.</Text>
                    </View>
                )}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    create: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, borderRadius: 24, marginBottom: 20 },
    createIcon: { width: 46, height: 46, borderRadius: 23, alignItems: 'center', justifyContent: 'center' },
    createTitle: { fontFamily: fonts.heading, fontSize: 19, lineHeight: 24 },
    createSub: { fontSize: 13, lineHeight: 18, marginTop: 1 },
    title: {
        fontFamily: fonts.heading,
        fontSize: 18,
        lineHeight: 24,
        marginBottom: 12,
    },
    grid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
    },
    card: {
        padding: 16,
        borderRadius: 22,
        borderWidth: 1,
    },
    iconTile: {
        width: 44,
        height: 44,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 12,
    },
    mealName: {
        fontSize: 15,
        fontWeight: '600',
    },
    mealCalories: {
        fontFamily: fonts.heading,
        fontSize: 20,
        lineHeight: 26,
        marginTop: 4,
    },
    mealUnit: {
        fontFamily: fonts.headingMedium,
        fontSize: 12,
    },
    mealStats: {
        fontSize: 12,
        marginTop: 2,
    },
    empty: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        paddingVertical: 32,
        borderRadius: 22,
        borderWidth: 1,
    },
    emptyText: {
        fontSize: 14,
    },
});
