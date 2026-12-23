import React, { memo } from 'react';
import { View, Text, StyleSheet, TextInput, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../store/useTheme';
import { fonts } from '../../../constants/theme';
import * as Haptics from 'expo-haptics';

interface FoodSearchProps {
    searchQuery: string;
    onSearchChange: (query: string) => void;
    recentFoods: any[];
    searchResults: any[];
    onSelectFood: (food: any) => void;
    /** Space left under the list so a floating card never covers the last row. */
    bottomInset?: number;
    onCreateFood?: (name: string) => void;
}

const FoodRow = memo(function FoodRow({ food, onSelectFood }: { food: any; onSelectFood: (food: any) => void }) {
    const { colors } = useTheme();

    return (
        <TouchableOpacity
            style={[styles.resultItem, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}
            onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                onSelectFood(food);
            }}
        >
            <View style={styles.resultMain}>
                <Text style={[styles.resultName, { color: colors.text.primary }]} numberOfLines={2}>{food.name}</Text>
                <Text style={[styles.resultSub, { color: colors.text.tertiary }]} numberOfLines={1}>
                    {food.category || 'General Food'}
                </Text>
                <View style={styles.macroRow}>
                    <Text style={[styles.macroText, { color: colors.nutrition.protein }]}>P {food.per100g.protein}g</Text>
                    <Text style={[styles.macroText, { color: colors.nutrition.carbs }]}>C {food.per100g.carbs}g</Text>
                    <Text style={[styles.macroText, { color: colors.nutrition.fats }]}>F {food.per100g.fats}g</Text>
                </View>
            </View>
            <View style={styles.resultRight}>
                <Text style={[styles.resultCal, { color: colors.text.primary }]}>{food.per100g.calories}</Text>
                <Text style={[styles.resultUnit, { color: colors.text.tertiary }]}>kcal/100g</Text>
            </View>
        </TouchableOpacity>
    );
});

export const FoodSearch: React.FC<FoodSearchProps> = ({
    searchQuery,
    onSearchChange,
    recentFoods,
    searchResults,
    onSelectFood,
    bottomInset = 40,
    onCreateFood
}) => {
    const { colors } = useTheme();

    return (
        <View style={styles.container}>
            <View style={[styles.searchBar, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                <Ionicons name="search" size={20} color={colors.text.tertiary} />
                <TextInput
                    style={[styles.input, { color: colors.text.primary }]}
                    placeholder="Search foods, snacks, drinks..."
                    placeholderTextColor={colors.text.tertiary}
                    value={searchQuery}
                    onChangeText={onSearchChange}
                />
                {searchQuery.length > 0 && (
                    <TouchableOpacity onPress={() => onSearchChange('')} style={styles.clearBtn} accessibilityLabel="Clear search">
                        <Ionicons name="close-circle" size={20} color={colors.text.tertiary} />
                    </TouchableOpacity>
                )}
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: bottomInset }}>
                {recentFoods.length > 0 && searchQuery.length === 0 && (
                    <View style={styles.section}>
                        <Text style={[styles.sectionTitle, { color: colors.text.primary }]}>Recent and frequent</Text>
                        <View style={styles.chipRow}>
                            {recentFoods.map((food, idx) => (
                                <TouchableOpacity
                                    key={idx}
                                    style={[styles.chip, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}
                                    onPress={() => {
                                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                        onSelectFood(food);
                                    }}
                                >
                                    <Text style={[styles.chipLabel, { color: colors.text.secondary }]} numberOfLines={1}>{food.name}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>
                )}

                <Text style={[styles.sectionTitle, { color: colors.text.primary }]}>
                    {searchQuery.length > 0 ? 'Search results' : 'Recommended'}
                </Text>

                <View style={styles.resultList}>
                    {searchResults.map((food, idx) => (
                        <FoodRow key={food.id || idx} food={food} onSelectFood={onSelectFood} />
                    ))}
                </View>

                {searchResults.length === 0 && searchQuery.length > 0 && (
                    <View style={styles.noResults}>
                        <Text style={[styles.noResultsText, { color: colors.text.tertiary }]}>
                            No foods found matching “{searchQuery}”
                        </Text>
                        <TouchableOpacity
                            style={[styles.addCustomLink, { backgroundColor: colors.tint.accentBg }]}
                            onPress={() => onCreateFood?.(searchQuery.trim())}
                        >
                            <Text style={[styles.addCustomLinkText, { color: colors.tint.accentText }]}>
                                + Add as custom food
                            </Text>
                        </TouchableOpacity>
                    </View>
                )}
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
    },
    searchBar: {
        flexDirection: 'row',
        alignItems: 'center',
        height: 50,
        borderRadius: 18,
        borderWidth: 1,
        paddingLeft: 16,
        paddingRight: 4,
        gap: 10,
        marginBottom: 16,
    },
    input: {
        flex: 1,
        height: '100%',
        fontSize: 15,
        paddingVertical: 0,
    },
    clearBtn: {
        width: 44,
        height: 44,
        alignItems: 'center',
        justifyContent: 'center',
    },
    section: {
        marginBottom: 20,
    },
    sectionTitle: {
        fontFamily: fonts.heading,
        fontSize: 18,
        lineHeight: 24,
        marginBottom: 12,
    },
    chipRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    chip: {
        minHeight: 44,
        maxWidth: '100%',
        justifyContent: 'center',
        paddingHorizontal: 16,
        borderRadius: 999,
        borderWidth: 1,
    },
    chipLabel: {
        fontSize: 14,
        fontWeight: '500',
    },
    resultList: {
        gap: 10,
    },
    resultItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderRadius: 22,
        borderWidth: 1,
    },
    resultMain: {
        flex: 1,
    },
    resultName: {
        fontSize: 16,
        fontWeight: '600',
    },
    resultSub: {
        fontSize: 12,
        marginTop: 2,
        textTransform: 'capitalize',
    },
    macroRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        columnGap: 12,
        marginTop: 6,
    },
    macroText: {
        fontSize: 12,
        fontWeight: '600',
    },
    resultRight: {
        alignItems: 'flex-end',
    },
    resultCal: {
        fontFamily: fonts.heading,
        fontSize: 20,
        lineHeight: 24,
    },
    resultUnit: {
        fontSize: 11,
    },
    noResults: {
        paddingVertical: 24,
        alignItems: 'center',
    },
    noResultsText: {
        fontSize: 14,
        textAlign: 'center',
        marginBottom: 14,
    },
    addCustomLink: {
        minHeight: 44,
        justifyContent: 'center',
        paddingHorizontal: 20,
        borderRadius: 999,
    },
    addCustomLinkText: {
        fontSize: 14,
        fontWeight: '700',
    },
});
