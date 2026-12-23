import React, { useEffect, useMemo, useState } from 'react';
import { FlatList, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../../../store/useTheme';
import { fonts, modalTopPadding } from '../../../constants/theme';
import { LibraryFood, searchIngredients } from '../../../utils/foodLibrary';
import { CustomFoodForm } from '../add/CustomFoodForm';

interface IngredientPickerProps {
    visible: boolean;
    library: LibraryFood[];
    /** Food ids already in the meal, shown with a check mark. */
    addedIds: Set<string | undefined>;
    onAdd: (food: LibraryFood) => void;
    onCreate: (food: { name: string; calories: number; protein: number; carbs: number; fats: number }) => Promise<void>;
    onClose: () => void;
}

export function IngredientPicker({ visible, library, addedIds, onAdd, onCreate, onClose }: IngredientPickerProps) {
    const { colors } = useTheme();
    const insets = useSafeAreaInsets();
    const [query, setQuery] = useState('');
    const [creating, setCreating] = useState(false);
    const results = useMemo(() => searchIngredients(library, query), [library, query]);

    useEffect(() => {
        if (visible) { setQuery(''); setCreating(false); }
    }, [visible]);

    const createRow = (
        <TouchableOpacity
            style={[styles.create, { borderColor: colors.tint.accentBorder }]}
            onPress={() => setCreating(true)}
        >
            <Ionicons name="add" size={20} color={colors.tint.accentText} />
            <Text style={[styles.createText, { color: colors.tint.accentText }]} numberOfLines={1}>
                {query.trim() ? `Create "${query.trim()}"` : 'Create your own ingredient'}
            </Text>
        </TouchableOpacity>
    );

    return (
        <Modal visible={visible} animationType="slide" onRequestClose={() => (creating ? setCreating(false) : onClose())}>
            <View style={[styles.screen, { backgroundColor: colors.background.primary }]}>
                <View style={styles.header}>
                    <Text style={[styles.title, { color: colors.text.primary }]}>{creating ? 'New ingredient' : 'Add ingredients'}</Text>
                    <TouchableOpacity
                        onPress={() => (creating ? setCreating(false) : onClose())}
                        style={[styles.done, { backgroundColor: creating ? colors.background.elevated : colors.accent.primary }]}
                    >
                        <Text style={[styles.doneText, { color: creating ? colors.text.primary : colors.text.inverse }]}>{creating ? 'Back' : 'Done'}</Text>
                    </TouchableOpacity>
                </View>

                {creating ? (
                    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 20, paddingBottom: 320 }}>
                        <CustomFoodForm
                            initialName={query.trim()}
                            saveLabel="Save and add"
                            onCancel={() => setCreating(false)}
                            onSave={async food => { await onCreate(food); setCreating(false); setQuery(''); }}
                        />
                    </ScrollView>
                ) : (
                    <>
                        <View style={[styles.search, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                            <Ionicons name="search" size={20} color={colors.text.tertiary} />
                            <TextInput
                                value={query}
                                onChangeText={setQuery}
                                placeholder="Eggs, oil, onion, flour..."
                                placeholderTextColor={colors.text.tertiary}
                                style={[styles.searchInput, { color: colors.text.primary }]}
                                autoCorrect={false}
                            />
                            {query.length > 0 && (
                                <TouchableOpacity onPress={() => setQuery('')} style={styles.clear} accessibilityLabel="Clear search">
                                    <Ionicons name="close-circle" size={20} color={colors.text.tertiary} />
                                </TouchableOpacity>
                            )}
                        </View>
                        <FlatList
                            data={results}
                            keyExtractor={f => f.id}
                            keyboardShouldPersistTaps="handled"
                            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 24, gap: 10 }}
                            ListHeaderComponent={
                                <Text style={[styles.section, { color: colors.text.primary }]}>
                                    {query.trim() ? (results.length ? 'Results' : 'Nothing found') : 'Common ingredients'}
                                </Text>
                            }
                            ListFooterComponent={createRow}
                            renderItem={({ item }) => {
                                const added = addedIds.has(item.id);
                                return (
                                    <TouchableOpacity
                                        style={[styles.food, { backgroundColor: added ? colors.tint.accentBg : colors.background.card, borderColor: added ? colors.accent.primary : colors.border.primary }]}
                                        onPress={() => {
                                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                            if (!added) onAdd(item);
                                        }}
                                        accessibilityState={{ selected: added }}
                                    >
                                        <View style={{ flex: 1 }}>
                                            <Text style={[styles.foodName, { color: colors.text.primary }]} numberOfLines={2}>{item.name}</Text>
                                            <Text style={[styles.foodSub, { color: colors.text.tertiary }]}>
                                                {Math.round(item.per100g.calories)} kcal per 100 g{item.isCustom ? ' · yours' : ''}
                                            </Text>
                                        </View>
                                        <View style={[styles.addDot, { backgroundColor: added ? colors.accent.primary : colors.background.elevated }]}>
                                            <Ionicons name={added ? 'checkmark' : 'add'} size={20} color={added ? colors.text.inverse : colors.text.primary} />
                                        </View>
                                    </TouchableOpacity>
                                );
                            }}
                        />
                    </>
                )}
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    screen: { flex: 1 },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: modalTopPadding, paddingBottom: 14 },
    title: { fontFamily: fonts.heading, fontSize: 24, lineHeight: 30, flexShrink: 1 },
    done: { height: 44, paddingHorizontal: 22, borderRadius: 22, justifyContent: 'center' },
    doneText: { fontSize: 15, fontWeight: '700' },
    search: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 52, marginHorizontal: 20, paddingLeft: 16, borderRadius: 18, borderWidth: 1 },
    searchInput: { flex: 1, height: 50, fontSize: 16, padding: 0 },
    clear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    section: { fontFamily: fonts.heading, fontSize: 18, lineHeight: 24, marginTop: 16, marginBottom: 2 },
    food: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, borderWidth: 1 },
    foodName: { fontSize: 15, fontWeight: '600' },
    foodSub: { fontSize: 12, marginTop: 2 },
    addDot: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
    create: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 54, borderRadius: 20, borderWidth: 1.5, borderStyle: 'dashed', paddingHorizontal: 16 },
    createText: { fontSize: 15, fontWeight: '600', flexShrink: 1 },
});
