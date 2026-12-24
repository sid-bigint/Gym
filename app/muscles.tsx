import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BodyMapPanel } from '../src/components/body/BodyMapPanel';
import { fonts, spacing } from '../src/constants/theme';
import { useTheme } from '../src/store/useTheme';

export default function BodyMapScreen() {
    const { colors } = useTheme();
    const insets = useSafeAreaInsets();
    return (
        <View style={[styles.container, { backgroundColor: colors.background.primary, paddingTop: insets.top }]}>
            <View style={styles.header}>
                <TouchableOpacity style={[styles.back, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]} onPress={() => router.back()} accessibilityRole="button" accessibilityLabel="Go back">
                    <Ionicons name="arrow-back" size={20} color={colors.text.primary} />
                </TouchableOpacity>
                <Text style={[styles.title, { color: colors.text.primary }]}>Body map</Text>
                <View style={{ width: 44 }} />
            </View>
            <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + 24 }]} showsVerticalScrollIndicator={false}>
                <BodyMapPanel />
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.xl, paddingVertical: 10 },
    back: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    title: { fontFamily: fonts.heading, fontSize: 24, lineHeight: 30 },
    content: { paddingHorizontal: spacing.xl, paddingTop: 6, maxWidth: 560, width: '100%', alignSelf: 'center' },
});
