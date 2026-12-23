import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ImageBackground } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '../store/useTheme';
import { fonts } from '../constants/theme';

interface ProgramCardProps {
    item: any;
    onSelect: (item: any) => void;
    onDelete: (id: string) => void;
}

export const ProgramCard = React.memo(function ProgramCard({ item, onSelect, onDelete }: ProgramCardProps) {
    const { colors } = useTheme();

    const count = item.routines.length;
    const countLabel = `${count} ${count === 1 ? 'workout' : 'workouts'} inside`;

    // No photo: flat card in the same layout as the other rows
    if (!item.bundle?.image) {
        return (
            <TouchableOpacity
                activeOpacity={0.9}
                onPress={() => onSelect(item)}
                style={[styles.card, styles.flatCard, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}
            >
                <View style={[styles.iconTile, { backgroundColor: colors.tint.purpleBg }]}>
                    <Ionicons name="albums" size={20} color={colors.tint.purpleText} />
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={[styles.flatTitle, { color: colors.text.primary }]} numberOfLines={2}>{item.name}</Text>
                    <Text style={[styles.cardSubtitle, { color: colors.text.tertiary }]}>{countLabel}</Text>
                </View>
                <TouchableOpacity
                    style={[styles.programDeleteBtn, { backgroundColor: colors.tint.redBg }]}
                    onPress={() => onDelete(item.id)}
                    accessibilityRole="button"
                    accessibilityLabel="Delete program"
                >
                    <Ionicons name="trash-outline" size={18} color={colors.tint.redText} />
                </TouchableOpacity>
                <Ionicons name="chevron-forward" size={20} color={colors.text.tertiary} />
            </TouchableOpacity>
        );
    }

    return (
        <TouchableOpacity
            activeOpacity={0.9}
            onPress={() => onSelect(item)}
            style={[styles.card, { backgroundColor: colors.background.card, borderColor: colors.border.primary, height: 170 }]}
        >
            <ImageBackground
                source={{ uri: item.bundle.image }}
                style={StyleSheet.absoluteFill}
            >
                {/* Keeps the white text readable on the photo */}
                <LinearGradient
                    colors={['rgba(0,0,0,0.3)', 'rgba(0,0,0,0.8)']}
                    style={StyleSheet.absoluteFill}
                />
            </ImageBackground>

            <View style={styles.photoContent}>
                <View style={styles.photoTopRow}>
                    <View style={styles.programBadge}>
                        <Ionicons name="albums" size={12} color="#fff" />
                        <Text style={styles.programBadgeText}>Program</Text>
                    </View>

                    {/* Program Delete Button */}
                    <TouchableOpacity
                        style={[styles.programDeleteBtn, { backgroundColor: 'rgba(0,0,0,0.5)' }]}
                        onPress={() => onDelete(item.id)}
                        accessibilityRole="button"
                        accessibilityLabel="Delete program"
                    >
                        <Ionicons name="trash-outline" size={18} color="#fff" />
                    </TouchableOpacity>
                </View>

                <Text style={styles.photoTitle} numberOfLines={2}>{item.name}</Text>
                <View style={styles.photoBottomRow}>
                    <Text style={[styles.cardSubtitle, { color: 'rgba(255,255,255,0.85)' }]}>{countLabel}</Text>
                    <View style={styles.viewRow}>
                        <Text style={styles.viewText}>View workouts</Text>
                        <Ionicons name="arrow-forward" size={16} color="#fff" />
                    </View>
                </View>
            </View>
        </TouchableOpacity>
    );
});

const styles = StyleSheet.create({
    card: {
        borderRadius: 22,
        marginBottom: 12,
        overflow: 'hidden',
        borderWidth: 1,
    },
    flatCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        padding: 14,
    },
    iconTile: {
        width: 44,
        height: 44,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    flatTitle: {
        fontFamily: fonts.heading,
        fontSize: 17,
    },
    photoContent: {
        flex: 1,
        padding: 16,
    },
    photoTopRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        marginBottom: 'auto',
    },
    programBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 5,
        backgroundColor: 'rgba(0,0,0,0.5)',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 999,
    },
    programBadgeText: {
        color: '#fff',
        fontSize: 12,
        fontWeight: '600',
    },
    programDeleteBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
    },
    photoTitle: {
        color: '#fff',
        fontFamily: fonts.heading,
        fontSize: 20,
        marginBottom: 2,
    },
    photoBottomRow: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    viewRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    viewText: {
        color: '#fff',
        fontSize: 14,
        fontWeight: '600',
    },
    cardSubtitle: {
        fontSize: 13,
    },
});
