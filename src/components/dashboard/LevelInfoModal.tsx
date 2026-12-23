import React from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../store/useTheme';
import { borderRadius, fonts } from '../../constants/theme';

interface LevelInfoModalProps {
    visible: boolean;
    onClose: () => void;
    user: any;
}

export default function LevelInfoModal({ visible, onClose, user }: LevelInfoModalProps) {
    const { colors } = useTheme();
    const level = user?.level || 1;
    const xp = user?.xp || 0;
    const xpForNextLevel = level * 100;
    const progress = Math.min(xp / xpForNextLevel, 1);

    const xpRules = [
        { icon: 'restaurant', label: 'Log a meal', xp: '+10 XP', bg: colors.tint.orangeBg, fg: colors.tint.orangeText },
        { icon: 'fitness', label: 'Complete a workout', xp: '+25 XP', bg: colors.tint.accentBg, fg: colors.tint.accentText },
        { icon: 'star', label: 'Perfect day', xp: '+50 XP', bg: colors.tint.blueBg, fg: colors.tint.blueText },
        { icon: 'trophy', label: 'Challenges', xp: '+50 XP', bg: colors.tint.purpleBg, fg: colors.tint.purpleText },
    ];

    return (
        <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
            <View style={styles.overlay}>
                <TouchableOpacity style={StyleSheet.absoluteFill} onPress={onClose} />
                <View style={[styles.content, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                    <View style={styles.header}>
                        <Text style={[styles.title, { color: colors.text.primary }]}>Level journey</Text>
                        <TouchableOpacity onPress={onClose} style={[styles.closeBtn, { backgroundColor: colors.background.elevated }]}>
                            <Ionicons name="close" size={20} color={colors.text.secondary} />
                        </TouchableOpacity>
                    </View>

                    <View style={styles.progressSection}>
                        <View style={[styles.levelBadge, { backgroundColor: colors.tint.accentBg, borderColor: colors.accent.primary }]}>
                            <Text style={[styles.levelNumber, { color: colors.tint.accentText }]}>{level}</Text>
                            <Text style={[styles.levelLabel, { color: colors.tint.accentText }]}>Level</Text>
                        </View>
                        
                        <View style={styles.xpInfo}>
                            <View style={styles.xpRow}>
                                <Text style={[styles.xpText, { color: colors.text.tertiary }]}>Progress</Text>
                                <Text style={[styles.xpValue, { color: colors.text.primary }]}>{xp} / {xpForNextLevel} XP</Text>
                            </View>
                            <View style={[styles.progressBar, { backgroundColor: colors.border.primary }]}>
                                <View style={[styles.progressFill, { width: `${progress * 100}%`, backgroundColor: colors.accent.primary }]} />
                            </View>
                            <Text style={[styles.xpNext, { color: colors.text.tertiary }]}>
                                {xpForNextLevel - xp} XP needed for level {level + 1}
                            </Text>
                        </View>
                    </View>

                    <Text style={[styles.sectionTitle, { color: colors.text.primary }]}>How to earn XP</Text>
                    
                    <View style={styles.rulesGrid}>
                        {xpRules.map((rule, idx) => (
                            <View key={idx} style={styles.ruleItem}>
                                <View style={[styles.ruleIcon, { backgroundColor: rule.bg }]}>
                                    <Ionicons name={rule.icon as any} size={20} color={rule.fg} />
                                </View>
                                <Text style={[styles.ruleLabel, { color: colors.text.primary }]}>{rule.label}</Text>
                                <Text style={[styles.ruleXp, { color: rule.fg }]}>{rule.xp}</Text>
                            </View>
                        ))}
                    </View>

                    <TouchableOpacity 
                        style={[styles.actionBtn, { backgroundColor: colors.accent.primary }]}
                        onPress={onClose}
                    >
                        <Text style={[styles.actionBtnText, { color: colors.text.inverse }]}>Keep pushing</Text>
                    </TouchableOpacity>
                </View>
            </View>
        </Modal>
    );
}

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: 20,
    },
    content: {
        width: '100%',
        maxWidth: 400,
        borderRadius: 26,
        borderWidth: 1,
        padding: 20,
        overflow: 'hidden',
    },
    header: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 16,
    },
    title: {
        fontFamily: fonts.heading,
        fontSize: 22,
        lineHeight: 28,
    },
    closeBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
    },
    progressSection: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
        marginBottom: 24,
    },
    levelBadge: {
        width: 72,
        height: 72,
        borderRadius: 26,
        borderWidth: 2,
        alignItems: 'center',
        justifyContent: 'center',
    },
    levelNumber: {
        fontFamily: fonts.heading,
        fontSize: 26,
        lineHeight: 30,
    },
    levelLabel: {
        fontSize: 11,
        fontWeight: '600',
    },
    xpInfo: {
        flex: 1,
    },
    xpRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 8,
    },
    xpText: {
        fontSize: 13,
        fontWeight: '500',
    },
    xpValue: {
        fontSize: 13,
        fontWeight: '700',
    },
    progressBar: {
        height: 6,
        borderRadius: 3,
        overflow: 'hidden',
        marginBottom: 8,
    },
    progressFill: {
        height: '100%',
        borderRadius: 3,
    },
    xpNext: {
        fontSize: 12,
    },
    sectionTitle: {
        fontFamily: fonts.heading,
        fontSize: 17,
        lineHeight: 22,
        marginBottom: 12,
    },
    rulesGrid: {
        gap: 12,
        marginBottom: 24,
    },
    ruleItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    ruleIcon: {
        width: 40,
        height: 40,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    ruleLabel: {
        flex: 1,
        fontSize: 15,
        fontWeight: '600',
    },
    ruleXp: {
        fontSize: 14,
        fontWeight: '700',
    },
    actionBtn: {
        height: 50,
        borderRadius: borderRadius.full,
        alignItems: 'center',
        justifyContent: 'center',
    },
    actionBtnText: {
        fontSize: 15,
        fontWeight: '700',
    },
});
