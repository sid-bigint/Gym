import React, { useState, useEffect, useRef } from 'react';
import { StyleSheet, Text, TouchableOpacity, View, Animated, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../store/useTheme';

interface EnhancedFABProps {
    onQuickLog: () => void;
    onWizard: () => void;
    onCopyYesterday: () => void;
    onBarcodePress: () => void;
}

export const EnhancedFAB: React.FC<EnhancedFABProps> = ({ onQuickLog, onWizard, onCopyYesterday, onBarcodePress }) => {
    const { colors } = useTheme();
    const [isOpen, setIsOpen] = useState(false);
    const animation = useRef(new Animated.Value(0)).current;
    const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

    const toggleMenu = () => {
        const toValue = isOpen ? 0 : 1;
        
        // Clear existing timer
        if (timerRef.current) {
            clearTimeout(timerRef.current);
            timerRef.current = null;
        }

        Animated.spring(animation, {
            toValue,
            friction: 5,
            useNativeDriver: true,
        }).start();

        setIsOpen(!isOpen);

        // Set auto-dismiss timer if opening
        if (!isOpen) {
            timerRef.current = setTimeout(() => {
                if (isOpen) toggleMenu(); // This might have stale isOpen, so better use a ref or check state correctly
            }, 5000);
        }
    };

    // Correct way to handle auto-dismiss with latest state
    useEffect(() => {
        if (isOpen) {
            timerRef.current = setTimeout(() => {
                closeMenu();
            }, 5000);
        }
        return () => {
            if (timerRef.current) clearTimeout(timerRef.current);
        };
    }, [isOpen]);

    const closeMenu = () => {
        Animated.spring(animation, {
            toValue: 0,
            friction: 5,
            useNativeDriver: true,
        }).start();
        setIsOpen(false);
    };

    const rotation = animation.interpolate({
        inputRange: [0, 1],
        outputRange: ['0deg', '45deg'],
    });

    const getActionStyle = (index: number) => ({
        transform: [
            { scale: animation },
            {
                translateY: animation.interpolate({
                    inputRange: [0, 1],
                    outputRange: [0, -70 * (index + 1)],
                }),
            },
        ],
        opacity: animation,
    });

    return (
        <View style={styles.fullScreenContainer} pointerEvents="box-none">
            {isOpen && (
                <Pressable 
                    style={styles.backdrop} 
                    onPress={closeMenu}
                />
            )}
            
            <View style={styles.fabContainer} pointerEvents="box-none">
                <Animated.View 
                    pointerEvents={isOpen ? 'auto' : 'none'}
                    style={[styles.actionBtn, getActionStyle(3), { backgroundColor: colors.background.elevated, borderColor: colors.border.primary, opacity: 0.6 }]}
                >
                    <TouchableOpacity onPress={onBarcodePress} style={styles.actionInner}>
                        <View style={styles.actionLabelContainer}>
                            <Text style={[styles.actionLabel, { color: colors.text.primary, backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>Scan barcode</Text>
                            <View style={[styles.soonBadge, { backgroundColor: colors.tint.orangeBg }]}>
                                <Text style={[styles.soonText, { color: colors.tint.orangeText }]}>Soon</Text>
                            </View>
                        </View>
                        <Ionicons name="barcode-outline" size={20} color={colors.text.disabled} />
                    </TouchableOpacity>
                </Animated.View>

                <Animated.View 
                    pointerEvents={isOpen ? 'auto' : 'none'}
                    style={[styles.actionBtn, getActionStyle(2), { backgroundColor: colors.background.elevated, borderColor: colors.border.primary }]}
                >
                    <TouchableOpacity onPress={() => { onCopyYesterday(); closeMenu(); }} style={styles.actionInner}>
                        <Text style={[styles.actionLabel, { color: colors.text.primary, backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>Copy yesterday</Text>
                        <Ionicons name="copy-outline" size={20} color={colors.tint.accentText} />
                    </TouchableOpacity>
                </Animated.View>

                <Animated.View 
                    pointerEvents={isOpen ? 'auto' : 'none'}
                    style={[styles.actionBtn, getActionStyle(1), { backgroundColor: colors.background.elevated, borderColor: colors.border.primary }]}
                >
                    <TouchableOpacity onPress={() => { onWizard(); closeMenu(); }} style={styles.actionInner}>
                        <Text style={[styles.actionLabel, { color: colors.text.primary, backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>Full wizard</Text>
                        <Ionicons name="list-outline" size={20} color={colors.tint.accentText} />
                    </TouchableOpacity>
                </Animated.View>

                <Animated.View 
                    pointerEvents={isOpen ? 'auto' : 'none'}
                    style={[styles.actionBtn, getActionStyle(0), { backgroundColor: colors.background.elevated, borderColor: colors.border.primary }]}
                >
                    <TouchableOpacity onPress={() => { onQuickLog(); closeMenu(); }} style={styles.actionInner}>
                        <Text style={[styles.actionLabel, { color: colors.text.primary, backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>Quick search</Text>
                        <Ionicons name="search-outline" size={20} color={colors.tint.accentText} />
                    </TouchableOpacity>
                </Animated.View>

                <TouchableOpacity 
                    onPress={toggleMenu} 
                    style={[styles.mainBtn, { backgroundColor: colors.accent.primary }]}
                    activeOpacity={0.8}
                >
                    <Animated.View style={{ transform: [{ rotate: rotation }] }}>
                        <Ionicons name="add" size={32} color={colors.text.inverse} />
                    </Animated.View>
                </TouchableOpacity>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    fullScreenContainer: {
        ...StyleSheet.absoluteFillObject,
        zIndex: 999,
    },
    backdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(0,0,0,0.6)' },
    fabContainer: {
        position: 'absolute',
        bottom: 30,
        right: 30,
        alignItems: 'center',
    },
    mainBtn: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
    actionBtn: { position: 'absolute', width: 48, height: 48, borderRadius: 24, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    actionInner: {
        width: '100%',
        height: '100%',
        alignItems: 'center',
        justifyContent: 'center',
        position: 'relative',
    },
    actionLabel: { position: 'absolute', right: 60, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 14, borderWidth: 1, fontSize: 13, fontWeight: '600', overflow: 'hidden', minWidth: 124, textAlign: 'center' },
    actionLabelContainer: {
        position: 'absolute',
        right: 60,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
    },
    soonBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 999, marginLeft: -10, zIndex: 1 },
    soonText: { fontSize: 11, fontWeight: '700' },
});
