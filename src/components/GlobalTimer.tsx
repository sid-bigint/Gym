import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Platform, StatusBar, Animated } from 'react-native';
import { useWorkoutStore } from '../store/useWorkoutStore';
import { useTheme } from '../store/useTheme';
import { router, usePathname } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { fonts } from '../constants/theme';

export function GlobalTimer() {
    const { activeWorkout } = useWorkoutStore();
    const { colors } = useTheme();
    const pathname = usePathname();
    const [elapsedTime, setElapsedTime] = useState('0:00');
    const pulseAnim = React.useRef(new Animated.Value(1)).current;

    useEffect(() => {
        if (!activeWorkout) return;

        const interval = setInterval(() => {
            const elapsed = Math.floor((Date.now() - activeWorkout.startTime) / 1000);
            const mins = Math.floor(elapsed / 60);
            const secs = elapsed % 60;
            setElapsedTime(`${mins}:${secs < 10 ? '0' : ''}${secs}`);
        }, 1000);

        return () => clearInterval(interval);
    }, [activeWorkout]);

    // Pulsing animation
    useEffect(() => {
        if (!activeWorkout) return;

        const pulse = Animated.loop(
            Animated.sequence([
                Animated.timing(pulseAnim, {
                    toValue: 1.3,
                    duration: 1000,
                    useNativeDriver: true,
                }),
                Animated.timing(pulseAnim, {
                    toValue: 1,
                    duration: 1000,
                    useNativeDriver: true,
                }),
            ])
        );
        pulse.start();

        return () => pulse.stop();
    }, [activeWorkout]);

    // Don't show on dashboard (route '/') as it has its own active card
    if (!activeWorkout || pathname === '/' || pathname === '/index') return null;

    return (
        <View style={styles.wrapper}>
            <TouchableOpacity
                style={[styles.container, { backgroundColor: colors.background.card, borderColor: colors.tint.accentBorder }]}
                onPress={() => router.push('/workout/active')}
                activeOpacity={0.9}
            >
                {/* Animated pulsing indicator */}
                <View style={styles.pulseContainer}>
                    <Animated.View
                        style={[
                            styles.pulseOuter,
                            {
                                backgroundColor: colors.accent.primary,
                                transform: [{ scale: pulseAnim }],
                                opacity: pulseAnim.interpolate({
                                    inputRange: [1, 1.3],
                                    outputRange: [0.3, 0]
                                })
                            }
                        ]}
                    />
                    <View style={[styles.pulseInner, { backgroundColor: colors.accent.primary }]} />
                </View>

                {/* Workout info */}
                <View style={styles.infoContainer}>
                    <Text style={[styles.workoutName, { color: colors.text.primary }]} numberOfLines={1}>
                        {activeWorkout.routineName}
                    </Text>
                    <Text style={[styles.liveLabel, { color: colors.text.tertiary }]}>Live workout</Text>
                </View>

                {/* Timer */}
                <Text style={[styles.timer, { color: colors.tint.accentText }]}>{elapsedTime}</Text>

                <Ionicons name="chevron-forward" size={18} color={colors.text.tertiary} />
            </TouchableOpacity>
        </View>
    );
}

const styles = StyleSheet.create({
    wrapper: {
        position: 'absolute',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 1000,
        paddingTop: Platform.OS === 'ios' ? 50 : (StatusBar.currentHeight || 24) + 4,
        paddingHorizontal: 12,
        paddingBottom: 8,
    },
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        minHeight: 52,
        paddingVertical: 7,
        paddingHorizontal: 14,
        borderRadius: 22,
        borderWidth: 1,
    },
    pulseContainer: {
        width: 28,
        height: 28,
        alignItems: 'center',
        justifyContent: 'center',
    },
    pulseOuter: {
        position: 'absolute',
        width: 28,
        height: 28,
        borderRadius: 14,
    },
    pulseInner: {
        width: 10,
        height: 10,
        borderRadius: 5,
    },
    infoContainer: {
        flex: 1,
    },
    workoutName: {
        fontSize: 14,
        fontWeight: '700',
        marginBottom: 1,
    },
    liveLabel: {
        fontSize: 11,
        fontWeight: '500',
    },
    timer: {
        fontFamily: fonts.heading,
        fontSize: 20,
        lineHeight: 26,
        fontVariant: ['tabular-nums'],
    },
});
