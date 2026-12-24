import React, { useEffect, useRef, useState } from 'react';
import { Animated, View, Text, StyleSheet, TouchableOpacity, Image, Platform, StatusBar } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useTheme } from '../../store/useTheme';
import { fonts } from '../../constants/theme';
import { UserProfile, WorkoutStreak } from '../../types';
import LevelInfoModal from './LevelInfoModal';
import { useSyncStore } from '../../store/useSyncStore';

interface DashboardHeaderProps {
    user: UserProfile | null;
    streak: WorkoutStreak;
    greeting: string;
}

function SyncIndicator() {
    const { colors } = useTheme();
    const { isSyncing, lastSyncedAt } = useSyncStore();
    const [showSynced, setShowSynced] = useState(false);
    const opacityAnim = useRef(new Animated.Value(0)).current;
    const prevSyncedAt = useRef<string | null>(null);

    useEffect(() => {
        if (lastSyncedAt && lastSyncedAt !== prevSyncedAt.current) {
            prevSyncedAt.current = lastSyncedAt;
            setShowSynced(true);
            Animated.sequence([
                Animated.timing(opacityAnim, { toValue: 1, duration: 250, useNativeDriver: true }),
                Animated.delay(2500),
                Animated.timing(opacityAnim, { toValue: 0, duration: 400, useNativeDriver: true }),
            ]).start(() => setShowSynced(false));
        }
    }, [lastSyncedAt, opacityAnim]);

    if (!isSyncing && !showSynced) return null;

    return (
        <Animated.View style={[styles.syncPill, { backgroundColor: colors.background.elevated }, isSyncing ? undefined : { opacity: opacityAnim }]}>
            <Ionicons
                name={isSyncing ? 'cloud-upload-outline' : 'checkmark-circle-outline'}
                size={11}
                color={colors.text.tertiary}
            />
            <Text style={[styles.syncText, { color: colors.text.tertiary }]}>{isSyncing ? 'Syncing…' : 'Synced'}</Text>
        </Animated.View>
    );
}

// Dashboard header (dark redesign): avatar + greeting on the left, streak pill on the right.
export function DashboardHeader({ user, streak, greeting }: DashboardHeaderProps) {
    const { colors, colorScheme } = useTheme();
    const [showLevelInfo, setShowLevelInfo] = React.useState(false);
    const firstName = user?.name?.trim().split(' ')[0] || 'Athlete';

    return (
        <View style={styles.header}>
            <StatusBar barStyle={colorScheme === 'dark' ? 'light-content' : 'dark-content'} />
            <View style={styles.left}>
                <TouchableOpacity
                    onPress={() => router.push('/(tabs)/settings' as any)}
                    accessibilityLabel="Open profile"
                    style={[styles.avatar, { backgroundColor: colors.background.elevated, borderColor: colors.accent.primary }]}
                >
                    {user?.picture ? (
                        <Image source={{ uri: user.picture }} style={styles.avatarImg} />
                    ) : (
                        <Text style={[styles.avatarInitial, { color: colors.tint.accentText }]}>
                            {firstName.charAt(0).toUpperCase()}
                        </Text>
                    )}
                </TouchableOpacity>
                <View style={{ flexShrink: 1 }}>
                    <Text style={[styles.greeting, { color: colors.text.tertiary }]}>{greeting}</Text>
                    <Text style={[styles.name, { color: colors.text.primary }]} numberOfLines={1}>{firstName}</Text>
                    {!!user?.level && (
                        <TouchableOpacity onPress={() => setShowLevelInfo(true)} activeOpacity={0.7} hitSlop={{ top: 8, bottom: 12, left: 8, right: 24 }}>
                            <Text style={[styles.level, { color: colors.text.tertiary }]}>Level {user.level}</Text>
                        </TouchableOpacity>
                    )}
                </View>
            </View>

            <View style={styles.right}>
                <SyncIndicator />
                {user?.streakShields ? (
                    <View style={[styles.pill, { backgroundColor: colors.tint.blueBg }]}>
                        <Ionicons name="shield" size={14} color={colors.tint.blueText} />
                        <Text style={[styles.pillText, { color: colors.tint.blueText }]}>{user.streakShields}</Text>
                    </View>
                ) : null}
                <View style={[styles.pill, { backgroundColor: colors.tint.orangeBg }]} accessible accessibilityLabel={`${streak.current} day streak, best ${streak.longest}`}>
                    <Ionicons name="flame" size={16} color={colors.tint.orangeText} />
                    <Text style={[styles.pillText, { color: colors.tint.orangeText }]}>{streak.current}</Text>
                </View>
            </View>

            <LevelInfoModal visible={showLevelInfo} onClose={() => setShowLevelInfo(false)} user={user} />
        </View>
    );
}

const styles = StyleSheet.create({
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        paddingHorizontal: 20,
        paddingTop: Platform.OS === 'ios' ? 54 : (StatusBar.currentHeight || 24) + 12,
        paddingBottom: 12,
    },
    left: { flexDirection: 'row', alignItems: 'center', gap: 12, flexShrink: 1 },
    avatar: {
        width: 48,
        height: 48,
        borderRadius: 24,
        borderWidth: 2,
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden',
    },
    avatarImg: { width: 44, height: 44, borderRadius: 22 },
    avatarInitial: { fontFamily: fonts.heading, fontSize: 19 },
    greeting: { fontSize: 13, lineHeight: 16 },
    name: { fontFamily: fonts.heading, fontSize: 24, lineHeight: 30 },
    level: { fontSize: 12, fontWeight: '600', marginTop: 1 },
    right: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    pill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        paddingHorizontal: 12,
        paddingVertical: 8,
        borderRadius: 999,
    },
    pillText: { fontSize: 14, fontWeight: '700' },
    syncPill: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: 8,
        paddingVertical: 4,
        borderRadius: 999,
    },
    syncText: { fontSize: 11, fontWeight: '600' },
});
