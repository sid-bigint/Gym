import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useNutritionStore, RecentFood } from '../../store/useNutritionStore';
import { useTheme } from '../../store/useTheme';
import { fonts } from '../../constants/theme';
import { SavedMeal } from '../../services/savedMealsService';

interface ShortcutsBarProps {
    onSelectRecent: (food: RecentFood) => void;
    onSelectSavedMeal: (meal: SavedMeal) => void;
    onLongPressSavedMeal: (meal: SavedMeal) => void;
    onCopyYesterday: () => void;
}

export const ShortcutsBar: React.FC<ShortcutsBarProps> = ({ 
    onSelectRecent, 
    onSelectSavedMeal, 
    onLongPressSavedMeal,
    onCopyYesterday 
}) => {
    const { recentFoods, savedMeals } = useNutritionStore();
    const { colors } = useTheme();

    const sortedRecent = [...recentFoods].sort((a, b) => b.frequency_count - a.frequency_count).slice(0, 5);

    if (recentFoods.length === 0 && savedMeals.length === 0) return null;

    return (
        <View style={styles.container}>
            <Text style={[styles.title, { color: colors.text.primary }]}>Quick log</Text>
            <ScrollView 
                horizontal 
                showsHorizontalScrollIndicator={false} 
                contentContainerStyle={styles.scrollContent}
            >
                <TouchableOpacity 
                    style={[styles.shortcut, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}
                    onPress={onCopyYesterday}
                >
                    <View style={[styles.iconContainer, { backgroundColor: colors.tint.accentBg }]}>
                        <Ionicons name="copy-outline" size={18} color={colors.tint.accentText} />
                    </View>
                    <Text style={[styles.label, { color: colors.text.primary }]} numberOfLines={1}>Yesterday</Text>
                </TouchableOpacity>

                {savedMeals.slice(0, 3).map((meal) => (
                    <TouchableOpacity 
                        key={`saved-${meal.id}`} 
                        style={[styles.shortcut, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}
                        onPress={() => onSelectSavedMeal(meal)}
                        onLongPress={() => onLongPressSavedMeal(meal)}
                    >
                        <View style={[styles.iconContainer, { backgroundColor: colors.tint.orangeBg }]}>
                            <Ionicons name="star" size={18} color={colors.tint.orangeText} />
                        </View>
                        <Text style={[styles.label, { color: colors.text.primary }]} numberOfLines={1}>{meal.name}</Text>
                        <View style={[styles.badge, { backgroundColor: colors.accent.primary }]}>
                            <Text style={[styles.badgeText, { color: colors.text.inverse }]}>+</Text>
                        </View>
                    </TouchableOpacity>
                ))}

                {sortedRecent.map((food) => (
                    <TouchableOpacity 
                        key={`recent-${food.id}`} 
                        style={[styles.shortcut, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}
                        onPress={() => onSelectRecent(food)}
                    >
                        <View style={[styles.iconContainer, { backgroundColor: colors.tint.accentBg }]}>
                            <Ionicons name="time-outline" size={18} color={colors.tint.accentText} />
                        </View>
                        <Text style={[styles.label, { color: colors.text.primary }]} numberOfLines={1}>{food.name}</Text>
                        
                        {food.frequency_count > 1 && (
                            <View style={[styles.freqBadge, { backgroundColor: colors.background.elevated }]}>
                                <Text style={[styles.freqText, { color: colors.text.secondary }]}>{food.frequency_count}x</Text>
                            </View>
                        )}

                        <View style={[styles.badge, { backgroundColor: colors.accent.primary }]}>
                            <Text style={[styles.badgeText, { color: colors.text.inverse }]}>+</Text>
                        </View>
                    </TouchableOpacity>
                ))}
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        marginBottom: 24,
    },
    title: { fontFamily: fonts.heading, fontSize: 18, marginBottom: 12 },
    scrollContent: {
        paddingRight: 20,
        gap: 12,
    },
    shortcut: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 20, borderWidth: 1, minWidth: 130, maxWidth: 240 },
    iconContainer: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    label: { fontSize: 14, fontWeight: '600', flexShrink: 1, flexGrow: 1 },
    badge: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    badgeText: { fontSize: 15, lineHeight: 18, fontWeight: '700' },
    freqBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999 },
    freqText: { fontSize: 11, fontWeight: '600' },
});
