import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../store/useTheme';

interface SmartSuggestionsBannerProps {
    onPress: () => void;
    message: string;
    actionLabel: string;
}

export const SmartSuggestionsBanner: React.FC<SmartSuggestionsBannerProps> = ({ onPress, message, actionLabel }) => {
    const { colors } = useTheme();

    return (
        <TouchableOpacity 
            style={[styles.container, { backgroundColor: colors.tint.accentBg, borderColor: colors.tint.accentBorder }]} 
            onPress={onPress}
        >
            <View style={[styles.iconBox, { backgroundColor: colors.accent.primary }]}>
                <Ionicons name="sparkles" size={20} color={colors.text.inverse} />
            </View>
            <View style={styles.textContainer}>
                <Text style={[styles.message, { color: colors.text.primary }]}>{message}</Text>
                <Text style={[styles.action, { color: colors.tint.accentText }]}>{actionLabel}</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.tint.accentText} />
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    container: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 22, borderWidth: 1, marginBottom: 14 },
    iconBox: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginRight: 12 },
    textContainer: {
        flex: 1,
    },
    message: {
        fontSize: 14,
        fontWeight: '600',
    },
    action: { fontSize: 13, fontWeight: '700', marginTop: 2 },
});
