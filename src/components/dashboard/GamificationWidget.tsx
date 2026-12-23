import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../store/useTheme';
import { fonts } from '../../constants/theme';
import { UserProfile } from '../../types';
import BadgesModal from './BadgesModal';
import { BADGES } from '../../constants/badges';

interface GamificationWidgetProps {
    user: UserProfile | null;
}

export function GamificationWidget({ user }: GamificationWidgetProps) {
    const { colors } = useTheme();
    const [showBadges, setShowBadges] = useState(false);

    if (!user) return null;

    const level = user.level || 1;
    const xp = user.xp || 0;
    const xpForNextLevel = level * 100;
    const progress = Math.min(xp / xpForNextLevel, 1);

    return (
        <View style={[styles.container, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
            <View style={styles.header}>
                <View style={[styles.levelBadge, { backgroundColor: colors.tint.orangeBg }]}>
                    <Ionicons name="star" size={14} color={colors.tint.orangeText} />
                    <Text style={[styles.levelText, { color: colors.tint.orangeText }]}>Level {level}</Text>
                </View>
                <Text style={[styles.xpText, { color: colors.text.tertiary }]}>
                    {xp} / {xpForNextLevel} XP
                </Text>
            </View>

            <View style={styles.progressContainer}>
                <View style={[styles.progressTrack, { backgroundColor: colors.background.elevated }]}>
                    <View style={[styles.progressFill, { width: `${progress * 100}%`, backgroundColor: colors.accent.primary }]} />
                </View>
            </View>

            <View style={styles.badgesHeaderRow}>
                <Text style={[styles.badgesTitle, { color: colors.text.primary }]}>Recent badges</Text>
                <TouchableOpacity onPress={() => setShowBadges(true)} hitSlop={{ top: 14, bottom: 14, left: 14, right: 14 }}>
                    <Text style={[styles.viewAllBtn, { color: colors.tint.accentText }]}>View all ({user.badges?.length || 0})</Text>
                </TouchableOpacity>
            </View>

            {user.badges && user.badges.length > 0 ? (
                <View style={styles.badgesContainer}>
                    {user.badges.slice(-3).map((badgeId, idx) => {
                        const bInfo = BADGES.find(b => b.id === badgeId);
                        return (
                            <View key={idx} style={[styles.badgeItem, { backgroundColor: colors.background.elevated }]}>
                                <Ionicons name={bInfo?.icon as any || 'medal'} size={16} color={bInfo?.color || colors.tint.blueText} />
                                <Text style={[styles.badgeText, { color: colors.text.secondary }]} numberOfLines={1}>
                                    {bInfo?.name || badgeId}
                                </Text>
                            </View>
                        );
                    })}
                </View>
            ) : (
                <Text style={[styles.noBadgesText, { color: colors.text.tertiary }]}>Complete workouts to earn badges!</Text>
            )}

            <BadgesModal 
                visible={showBadges} 
                onClose={() => setShowBadges(false)} 
                unlockedBadgeIds={user.badges || []} 
            />
        </View>
    );
}

const styles = StyleSheet.create({
    container: { padding: 16, borderRadius: 24, borderWidth: 1 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    levelBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999 },
    levelText: { fontSize: 13, fontWeight: '700' },
    xpText: { fontSize: 12, fontWeight: '600' },
    progressContainer: { marginBottom: 4 },
    progressTrack: { height: 8, borderRadius: 4, overflow: 'hidden' },
    progressFill: { height: '100%', borderRadius: 4 },
    badgesHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, marginBottom: 10 },
    badgesTitle: { fontFamily: fonts.heading, fontSize: 17 },
    viewAllBtn: { fontSize: 13, fontWeight: '600' },
    noBadgesText: { fontSize: 13 },
    badgesContainer: { flexDirection: 'row', gap: 8 },
    badgeItem: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 8, borderRadius: 14 },
    badgeText: { flexShrink: 1, fontSize: 12, fontWeight: '600' },
});
