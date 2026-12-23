import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity, ScrollView, Dimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BADGES } from '../../constants/badges';
import { fonts } from '../../constants/theme';
import { useTheme } from '../../store/useTheme';

interface BadgesModalProps {
    visible: boolean;
    onClose: () => void;
    unlockedBadgeIds: string[];
}

const { height } = Dimensions.get('window');

export default function BadgesModal({ visible, onClose, unlockedBadgeIds }: BadgesModalProps) {
    const { colors } = useTheme();
    const unlockedCount = unlockedBadgeIds.length;
    const totalCount = BADGES.length;

    // Group badges by category
    const categories = ['workout', 'streak', 'nutrition', 'milestone'] as const;

    return (
        <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
            <View style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.6)' }]} />
            <View style={s.modalContainer}>
                <View style={[s.content, { backgroundColor: colors.background.primary, borderColor: colors.border.primary }]}>
                    {/* Header */}
                    <View style={s.header}>
                        <View style={s.headerText}>
                            <Text style={[s.title, { color: colors.text.primary }]}>Achievements</Text>
                            <Text style={[s.subtitle, { color: colors.text.tertiary }]}>
                                Unlocked {unlockedCount} of {totalCount} badges
                            </Text>
                        </View>
                        <TouchableOpacity onPress={onClose} style={[s.closeBtn, { backgroundColor: colors.background.elevated }]}>
                            <Ionicons name="close" size={22} color={colors.text.primary} />
                        </TouchableOpacity>
                    </View>

                    {/* Progress Bar */}
                    <View style={s.progressContainer}>
                        <View style={[s.progressBar, { backgroundColor: colors.border.primary }]}>
                            <View style={[s.progressFill, { width: `${(unlockedCount / totalCount) * 100}%`, backgroundColor: colors.accent.primary }]} />
                        </View>
                    </View>

                    {/* Badge List */}
                    <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scrollContent}>
                        {categories.map(category => {
                            const categoryBadges = BADGES.filter(b => b.category === category);
                            if (categoryBadges.length === 0) return null;

                            return (
                                <View key={category} style={s.categorySection}>
                                    <Text style={[s.categoryTitle, { color: colors.text.primary }]}>
                                        {category.charAt(0).toUpperCase() + category.slice(1)}
                                    </Text>
                                    <View style={s.badgeGrid}>
                                        {categoryBadges.map(badge => {
                                            const isUnlocked = unlockedBadgeIds.includes(badge.id);
                                            return (
                                                <View key={badge.id} style={[
                                                    s.badgeCard,
                                                    {
                                                        backgroundColor: isUnlocked ? colors.background.card : 'transparent',
                                                        borderColor: colors.border.primary,
                                                    },
                                                ]}>
                                                    <View style={[
                                                        s.iconContainer, 
                                                        { backgroundColor: isUnlocked ? badge.color + '20' : colors.background.elevated }
                                                    ]}>
                                                        <Ionicons 
                                                            name={badge.icon as any} 
                                                            size={24} 
                                                            color={isUnlocked ? badge.color : colors.text.disabled} 
                                                        />
                                                    </View>
                                                    <Text style={[s.badgeName, { color: isUnlocked ? colors.text.primary : colors.text.tertiary }]} numberOfLines={1}>
                                                        {badge.name}
                                                    </Text>
                                                    <Text style={[s.badgeDesc, { color: colors.text.tertiary }]} numberOfLines={3}>
                                                        {isUnlocked ? badge.description : 'Locked'}
                                                    </Text>
                                                </View>
                                            );
                                        })}
                                    </View>
                                </View>
                            );
                        })}
                        <View style={{ height: 40 }} />
                    </ScrollView>
                </View>
            </View>
        </Modal>
    );
}

const s = StyleSheet.create({
    modalContainer: {
        flex: 1,
        justifyContent: 'flex-end',
    },
    content: {
        height: height * 0.85,
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        borderTopWidth: 1,
        paddingHorizontal: 20,
        paddingTop: 20,
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 16,
    },
    headerText: {
        flex: 1,
    },
    title: {
        fontFamily: fonts.heading,
        fontSize: 26,
        lineHeight: 32,
    },
    subtitle: {
        fontSize: 14,
        marginTop: 2,
    },
    closeBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
    },
    progressContainer: {
        marginBottom: 20,
    },
    progressBar: {
        height: 6,
        borderRadius: 3,
        overflow: 'hidden',
    },
    progressFill: {
        height: '100%',
        borderRadius: 3,
    },
    scrollContent: {
        paddingBottom: 40,
    },
    categorySection: {
        marginBottom: 24,
    },
    categoryTitle: {
        fontFamily: fonts.heading,
        fontSize: 18,
        lineHeight: 24,
        marginBottom: 12,
    },
    badgeGrid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 12,
    },
    badgeCard: {
        width: '48%',
        borderRadius: 22,
        padding: 14,
        borderWidth: 1,
        alignItems: 'center',
    },
    iconContainer: {
        width: 44,
        height: 44,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 10,
    },
    badgeName: {
        fontSize: 14,
        fontWeight: '700',
        textAlign: 'center',
        marginBottom: 4,
    },
    badgeDesc: {
        fontSize: 12,
        textAlign: 'center',
        lineHeight: 16,
    },
});
