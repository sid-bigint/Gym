import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated } from 'react-native';
import { useTheme } from '../store/useTheme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fonts } from '../constants/theme';

interface RestTimerOverlayProps {
    visible: boolean;
    duration: number;
    onClose: () => void;
    onAddSeconds: (seconds: number) => void;
}

// Sits in the normal layout flow (the screen's footer), so it never covers the content above it.
export const RestTimerOverlay = ({ visible, duration, onClose, onAddSeconds }: RestTimerOverlayProps) => {
    const { colors } = useTheme();
    const insets = useSafeAreaInsets();
    const [timeLeft, setTimeLeft] = useState(duration);
    const progressAnim = useRef(new Animated.Value(1)).current;
    const isVisibleRef = useRef(false);
    const prevDurationRef = useRef(duration);

    useEffect(() => {
        if (visible && !isVisibleRef.current) {
            setTimeLeft(duration);
            progressAnim.setValue(1);
            Animated.timing(progressAnim, {
                toValue: 0,
                duration: duration * 1000,
                useNativeDriver: false
            }).start();
        }
        isVisibleRef.current = visible;
    }, [visible]);

    useEffect(() => {
        if (visible && duration > prevDurationRef.current) {
            const delta = duration - prevDurationRef.current;
            setTimeLeft(prev => prev + delta);
            
            // Extend animation
            Animated.timing(progressAnim, {
                toValue: 0,
                duration: (timeLeft + delta) * 1000,
                useNativeDriver: false
            }).start();
        }
        prevDurationRef.current = duration;
    }, [duration, visible]);

    useEffect(() => {
        if (!visible) return;

        if (timeLeft <= 0) {
            onClose();
            return;
        }

        const interval = setInterval(() => {
            setTimeLeft(prev => prev - 1);
        }, 1000);

        return () => clearInterval(interval);
    }, [visible, timeLeft]);

    if (!visible) return null;

    const formatTime = (s: number) => {
        const min = Math.floor(s / 60);
        const sec = s % 60;
        return `${min}:${sec < 10 ? '0' : ''}${sec}`;
    };

    return (
        <View style={[styles.container, { paddingBottom: Math.max(insets.bottom, 10) + 8 }]}>
            <View style={[styles.card, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                <View style={styles.content}>
                    <View style={styles.left}>
                        <Text style={[styles.label, { color: colors.tint.orangeText }]}>REST</Text>
                        <Text style={[styles.timer, { color: colors.text.primary }]}>{formatTime(timeLeft)}</Text>
                    </View>

                    <TouchableOpacity
                        style={[styles.btn, { backgroundColor: colors.background.elevated }]}
                        onPress={() => onAddSeconds(30)}
                        accessibilityRole="button"
                        accessibilityLabel="Add 30 seconds of rest"
                    >
                        <Text style={[styles.btnText, { color: colors.text.primary }]}>+30s</Text>
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.btn, { backgroundColor: colors.accent.warning }]}
                        onPress={onClose}
                        accessibilityRole="button"
                        accessibilityLabel="Skip rest"
                    >
                        <Text style={[styles.btnText, { color: colors.tint.onAccent }]}>Skip</Text>
                    </TouchableOpacity>
                </View>

                <View style={[styles.progressBg, { backgroundColor: colors.border.primary }]}>
                    <Animated.View
                        style={[
                            styles.progressFill,
                            {
                                backgroundColor: colors.accent.warning,
                                width: progressAnim.interpolate({
                                    inputRange: [0, 1],
                                    outputRange: ['0%', '100%']
                                })
                            }
                        ]}
                    />
                </View>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        paddingHorizontal: 14,
        paddingTop: 8,
    },
    card: {
        borderRadius: 24,
        borderWidth: 1,
        paddingVertical: 14,
        paddingHorizontal: 16,
    },
    content: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    left: {
        flex: 1,
    },
    label: {
        fontSize: 11,
        fontWeight: '600',
        letterSpacing: 1.1,
    },
    timer: {
        fontFamily: fonts.heading,
        fontSize: 30,
        lineHeight: 36,
        fontVariant: ['tabular-nums'],
    },
    btn: {
        height: 44,
        paddingHorizontal: 18,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
    },
    btnText: {
        fontSize: 14,
        fontWeight: '700',
    },
    progressBg: {
        height: 5,
        borderRadius: 3,
        marginTop: 12,
        overflow: 'hidden',
    },
    progressFill: {
        height: 5,
        borderRadius: 3,
    },
});
