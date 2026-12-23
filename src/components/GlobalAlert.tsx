import React from 'react';
import { Modal, View, Text, TouchableOpacity, StyleSheet, Dimensions } from 'react-native';
import { useAlertStore } from '../store/useAlertStore';
import { useTheme } from '../store/useTheme';
import { borderRadius, fonts, spacing } from '../constants/theme';

const { width } = Dimensions.get('window');

export const GlobalAlert = () => {
    const { visible, title, message, buttons, hideAlert } = useAlertStore();
    const { colors } = useTheme();

    if (!visible) return null;

    return (
        <Modal
            transparent
            visible={visible}
            animationType="fade"
            onRequestClose={hideAlert}
            statusBarTranslucent
        >
            <View style={styles.overlay}>
                <View style={[styles.alertContainer, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                    <Text style={[styles.title, { color: colors.text.primary }]}>{title}</Text>
                    {message ? <Text style={[styles.message, { color: colors.text.secondary }]}>{message}</Text> : null}

                    <View style={[styles.buttonContainer, { marginTop: spacing.xl }]}>
                        {buttons.map((btn, index) => {
                            const isDestructive = btn.style === 'destructive';
                            const isCancel = btn.style === 'cancel';
                            // Default is primary
                            const isPrimary = !isDestructive && !isCancel;

                            return (
                                <TouchableOpacity
                                    key={index}
                                    style={[
                                        styles.button,
                                        isCancel && { backgroundColor: colors.background.elevated, borderColor: colors.border.primary },
                                        isDestructive && { backgroundColor: colors.tint.redBg, borderColor: colors.tint.redBorder },
                                        isPrimary && { backgroundColor: colors.accent.primary, borderColor: colors.accent.primary },
                                    ]}
                                    onPress={() => {
                                        hideAlert();
                                        if (btn.onPress) btn.onPress();
                                    }}
                                >
                                    <Text style={[
                                        styles.buttonText,
                                        isCancel && { color: colors.text.primary },
                                        isDestructive && { color: colors.tint.redText },
                                        isPrimary && { color: colors.text.inverse }
                                    ]}>
                                        {btn.text}
                                    </Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </View>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        backgroundColor: 'rgba(0,0,0,0.6)',
        justifyContent: 'center',
        alignItems: 'center',
        padding: spacing.xl,
    },
    alertContainer: {
        width: Math.min(width * 0.88, 360),
        borderRadius: 26,
        borderWidth: 1,
        padding: spacing.xl,
        alignItems: 'center',
    },
    title: {
        fontFamily: fonts.heading,
        fontSize: 20,
        lineHeight: 26,
        marginBottom: spacing.sm,
        textAlign: 'center',
    },
    message: {
        fontSize: 15,
        textAlign: 'center',
        lineHeight: 22,
    },
    buttonContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        justifyContent: 'center',
        gap: 10,
        width: '100%',
    },
    button: {
        minHeight: 48,
        paddingVertical: 12,
        paddingHorizontal: 16,
        borderRadius: borderRadius.full,
        borderWidth: 1,
        minWidth: '45%', // Ensure 2 buttons fit side-by-side
        alignItems: 'center',
        justifyContent: 'center',
        flexGrow: 1,
    },
    buttonText: {
        fontSize: 15,
        fontWeight: '700',
        textAlign: 'center',
    }
});
