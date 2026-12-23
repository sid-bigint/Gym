import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../store/useTheme';
import { fonts } from '../../../constants/theme';
import * as Haptics from 'expo-haptics';

type Source = 'search' | 'saved' | 'custom';

interface SourceSelectorProps {
    selectedMealType: string;
    /** The source currently shown on the screen, highlighted in the segmented control. */
    selectedSource?: string;
    onSelectMealType: (type: string) => void;
    onSelectSource: (source: Source) => void;
    onClose: () => void;
}

const SOURCES: { key: Source; label: string; icon: keyof typeof Ionicons.glyphMap }[] = [
    { key: 'search', label: 'Food library', icon: 'search' },
    { key: 'saved', label: 'Saved meals', icon: 'bookmark' },
    { key: 'custom', label: 'Create new', icon: 'add-circle' },
];

export const SourceSelector: React.FC<SourceSelectorProps> = ({
    selectedMealType,
    selectedSource,
    onSelectMealType,
    onSelectSource,
    onClose
}) => {
    const { colors } = useTheme();

    const mealTypes = ['Breakfast', 'Lunch', 'Dinner', 'Snack'];

    const handleSourceSelect = (source: Source) => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        onSelectSource(source);
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background.primary }]}>
            <View style={styles.header}>
                <View style={{ flex: 1 }}>
                    <Text style={[styles.title, { color: colors.text.primary }]}>Add food</Text>
                    <Text style={[styles.subtitle, { color: colors.text.tertiary }]}>Choose how to add to your log</Text>
                </View>
                <TouchableOpacity
                    onPress={onClose}
                    style={[styles.closeBtn, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}
                    accessibilityLabel="Close"
                >
                    <Ionicons name="close" size={20} color={colors.text.primary} />
                </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
                <Text style={[styles.sectionTitle, { color: colors.text.primary }]}>Logging for</Text>
                <View style={styles.chipRow}>
                    {mealTypes.map(type => {
                        const selected = selectedMealType === type;
                        return (
                            <TouchableOpacity
                                key={type}
                                style={[
                                    styles.chip,
                                    { backgroundColor: colors.background.card, borderColor: colors.border.primary },
                                    selected && { backgroundColor: colors.accent.primary, borderColor: colors.accent.primary }
                                ]}
                                onPress={() => {
                                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                                    onSelectMealType(type);
                                }}
                                accessibilityState={{ selected }}
                            >
                                <Text style={[
                                    styles.chipLabel,
                                    { color: selected ? colors.text.inverse : colors.text.secondary },
                                    selected && { fontWeight: '700' }
                                ]}>
                                    {type}
                                </Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>

                <Text style={[styles.sectionTitle, { color: colors.text.primary, marginTop: 24 }]}>Add from</Text>
                <View style={[styles.segments, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                    {SOURCES.map(({ key, label, icon }) => {
                        const selected = selectedSource === key;
                        const color = selected ? colors.tint.accentText : colors.text.tertiary;
                        return (
                            <TouchableOpacity
                                key={key}
                                style={[styles.segment, selected && { backgroundColor: colors.background.elevated }]}
                                onPress={() => handleSourceSelect(key)}
                                accessibilityState={{ selected }}
                            >
                                <Ionicons name={icon} size={20} color={color} />
                                <Text style={[styles.segmentLabel, { color }]}>{label}</Text>
                            </TouchableOpacity>
                        );
                    })}
                </View>
            </ScrollView>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        padding: 20,
        maxHeight: '70%',
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginBottom: 20,
    },
    title: {
        fontFamily: fonts.heading,
        fontSize: 24,
        lineHeight: 30,
    },
    subtitle: {
        fontSize: 14,
        marginTop: 2,
    },
    closeBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    scrollContent: {
        paddingBottom: 24,
    },
    sectionTitle: {
        fontFamily: fonts.heading,
        fontSize: 17,
        lineHeight: 22,
        marginBottom: 12,
    },
    chipRow: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 8,
    },
    chip: {
        minHeight: 44,
        justifyContent: 'center',
        paddingHorizontal: 18,
        borderRadius: 999,
        borderWidth: 1,
    },
    chipLabel: {
        fontSize: 14,
        fontWeight: '500',
    },
    segments: {
        flexDirection: 'row',
        borderRadius: 16,
        borderWidth: 1,
        padding: 4,
    },
    segment: {
        flex: 1,
        minHeight: 60,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
        paddingVertical: 8,
        borderRadius: 12,
    },
    segmentLabel: {
        fontSize: 12,
        fontWeight: '600',
        textAlign: 'center',
    },
});
