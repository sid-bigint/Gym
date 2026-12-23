import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { formatDistanceToNow } from 'date-fns';
import { useTheme } from '../store/useTheme';
import { fonts } from '../constants/theme';

interface RoutineCardProps {
    item: any;
    analytics?: { lastPerformed: string; avgDuration: number };
    isSelectable?: boolean;
    isSelected?: boolean;
    isSelectionMode?: boolean;
    onToggleSelection?: (id: number) => void;
    onDelete?: (id: number) => void;
    onPin?: (id: number) => void;
    onStartWorkout?: (id: number) => void;
    styleOverride?: any;
    /** Bright accent version, used for the most recently performed routine */
    featured?: boolean;
}

export const RoutineCard = React.memo(function RoutineCard({
    item,
    analytics,
    isSelectable = false,
    isSelected = false,
    isSelectionMode = false,
    onToggleSelection,
    onDelete,
    onPin,
    onStartWorkout,
    styleOverride,
    featured = false
}: RoutineCardProps) {
    const { colors } = useTheme();
    const titleColor = featured ? colors.text.inverse : colors.text.primary;
    const mutedColor = featured ? colors.text.inverse : colors.text.tertiary;
    const iconBg = featured ? 'rgba(0,0,0,0.12)' : colors.background.elevated;
    const badgeBg = featured ? colors.text.inverse : colors.background.elevated;
    const badgeText = featured ? colors.accent.primary : colors.text.tertiary;
    const startColor = featured ? colors.accent.primary : colors.tint.accentText;

    const renderAnalytics = () => {
        if (!analytics) return null;
        
        let lastPerformedStr = "Never";
        if (analytics.lastPerformed) {
            try {
                // Remove 'about' from 'about X days ago' for cleaner UI
                lastPerformedStr = formatDistanceToNow(new Date(analytics.lastPerformed), { addSuffix: true }).replace('about ', '');
            } catch (e) {
                lastPerformedStr = "Unknown";
            }
        }

        const avgMins = analytics.avgDuration ? Math.round(analytics.avgDuration / 60) : 0;

        return (
            <View style={styles.analyticsContainer}>
                <View style={[styles.analyticBadge, { backgroundColor: badgeBg }]}>
                    <Ionicons name="calendar-outline" size={12} color={badgeText} />
                    <Text style={[styles.analyticText, { color: badgeText }]}>{lastPerformedStr}</Text>
                </View>
                {avgMins > 0 && (
                    <View style={[styles.analyticBadge, { backgroundColor: badgeBg }]}>
                        <Ionicons name="stopwatch-outline" size={12} color={badgeText} />
                        <Text style={[styles.analyticText, { color: badgeText }]}>~{avgMins}m avg</Text>
                    </View>
                )}
            </View>
        );
    };

    return (
        <TouchableOpacity
            activeOpacity={0.9}
            onLongPress={() => {
                if (isSelectable && onToggleSelection) {
                    onToggleSelection(item.id);
                }
            }}
            onPress={() => {
                if (isSelectionMode && isSelectable && onToggleSelection) {
                    onToggleSelection(item.id);
                }
            }}
            style={[
                styles.card,
                {
                    backgroundColor: featured ? colors.accent.primary : colors.background.card,
                    borderColor: isSelected ? colors.status.error : featured ? colors.accent.primary : colors.border.primary,
                    borderWidth: isSelected ? 2 : 1
                },
                styleOverride
            ]}
        >
            {featured && (
                <View style={[styles.heroCircle, { backgroundColor: colors.accent.secondary }]} pointerEvents="none" />
            )}
            <View style={[styles.cardContent, { opacity: (isSelectionMode && !isSelected) ? 0.6 : 1 }]}>
                <View style={styles.cardHeaderRow}>
                    <View style={{ flex: 1 }}>
                        <View style={styles.titleRow}>
                            <Text style={[styles.cardTitle, featured && styles.cardTitleFeatured, { color: titleColor }]}>{item.name}</Text>
                            {item.isPinned && <Ionicons name="star" size={14} color={featured ? colors.text.inverse : colors.tint.orangeText} style={{ marginLeft: 6 }} />}
                        </View>
                        <Text style={[styles.cardSubtitle, { color: mutedColor }]} numberOfLines={1}>
                            {item.exercises?.length > 0
                                ? item.exercises.map((e: any) => e.exercise?.name).join(', ')
                                : 'No exercises'}
                        </Text>
                    </View>
                    {isSelected && (
                        <View style={{ backgroundColor: colors.tint.redBg, borderRadius: 16, padding: 4, marginLeft: 8 }}>
                            <Ionicons name="checkmark-circle" size={24} color={colors.tint.redText} />
                        </View>
                    )}
                </View>

                {renderAnalytics()}

                <View style={[styles.actionRow, { opacity: isSelectionMode ? 0.3 : 1, borderTopColor: featured ? 'rgba(0,0,0,0.12)' : colors.border.primary }]} pointerEvents={isSelectionMode ? "none" : "auto"}>
                    <TouchableOpacity
                        style={[styles.iconButton, { backgroundColor: iconBg, marginRight: 8 }]}
                        accessibilityRole="button"
                        accessibilityLabel="Edit routine"
                        onPress={() => router.push({ pathname: '/programs/create', params: { id: item.id } })}
                    >
                        <Ionicons name="pencil" size={18} color={titleColor} />
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.iconButton, { backgroundColor: item.isPinned && !featured ? colors.tint.orangeBg : iconBg, marginRight: 8 }]}
                        accessibilityRole="button"
                        accessibilityLabel={item.isPinned ? 'Unpin routine' : 'Pin routine'}
                        onPress={() => onPin && onPin(item.id)}
                    >
                        <Ionicons name={item.isPinned ? "star" : "star-outline"} size={18} color={item.isPinned && !featured ? colors.tint.orangeText : titleColor} />
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.iconButton, { backgroundColor: featured ? iconBg : colors.tint.redBg, marginRight: 'auto' }]}
                        accessibilityRole="button"
                        accessibilityLabel="Delete routine"
                        onPress={() => onDelete && onDelete(item.id)}
                    >
                        <Ionicons name="trash" size={18} color={featured ? titleColor : colors.tint.redText} />
                    </TouchableOpacity>

                    <TouchableOpacity
                        style={[styles.startBtn, { backgroundColor: featured ? colors.text.inverse : colors.background.elevated }]}
                        onPress={() => onStartWorkout && onStartWorkout(item.id)}
                    >
                        <Ionicons name="play" size={14} color={startColor} />
                        <Text style={[styles.startBtnText, { color: startColor }]}>Start</Text>
                    </TouchableOpacity>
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
    },
    cardContent: {
        padding: 16,
    },
    cardHeaderRow: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 16,
    },
    heroCircle: {
        position: 'absolute',
        top: -40,
        right: -50,
        width: 160,
        height: 160,
        borderRadius: 80,
        opacity: 0.5,
    },
    titleRow: {
        flexDirection: 'row',
        alignItems: 'center',
    },
    cardTitle: {
        fontFamily: fonts.heading,
        fontSize: 19,
        marginBottom: 2,
        flexShrink: 1,
    },
    cardTitleFeatured: {
        fontSize: 24,
    },
    cardSubtitle: {
        fontSize: 14,
    },
    analyticsContainer: {
        flexDirection: 'row',
        alignItems: 'center',
        marginBottom: 16,
        gap: 12,
    },
    analyticBadge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: 10,
        paddingVertical: 5,
        borderRadius: 999,
        gap: 4,
    },
    analyticText: {
        fontSize: 12,
        fontWeight: '500',
    },
    actionRow: {
        flexDirection: 'row',
        alignItems: 'center',
        borderTopWidth: 1,
        paddingTop: 14,
    },
    iconButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
    },
    startBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingHorizontal: 20,
        height: 44,
        borderRadius: 22,
    },
    startBtnText: {
        fontSize: 15,
        fontWeight: '600',
    },
});
