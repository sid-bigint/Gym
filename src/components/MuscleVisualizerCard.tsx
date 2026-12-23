import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { MuscleData, MuscleGroup } from '@/store/useMuscleStore';
import { useTheme } from '@/store/useTheme';
import { fonts } from '@/constants/theme';

interface MuscleVisualizerCardProps {
    muscleData: Map<MuscleGroup, MuscleData>;
    loading?: boolean;
    onPress?: () => void;
    todaysExercises?: { muscleGroup: MuscleGroup; exerciseName: string; volume: number }[];
}

export const MuscleVisualizerCard: React.FC<MuscleVisualizerCardProps> = ({
    muscleData,
    loading = false,
    onPress,
}) => {
    const { colors } = useTheme();
    const workedMuscles = Array.from(muscleData.entries())
        .filter(([_, data]) => data.volume > 0)
        .sort((a, b) => b[1].volume - a[1].volume)
        .slice(0, 2);

    const muscleCount = Array.from(muscleData.values()).filter(d => d.volume > 0).length;

    if (loading) {
        return (
            <View style={[styles.miniCardCompact, { backgroundColor: colors.background.card, borderColor: colors.border.primary, justifyContent: 'center', alignItems: 'center', height: 72 }]}>
                <ActivityIndicator size="small" color={colors.accent.primary} />
            </View>
        );
    }

    const muscleNames = workedMuscles.map(([muscle]) => muscle).join(', ');

    return (
        <Pressable
            onPress={onPress}
            style={[styles.miniCardCompact, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}
        >
            <View style={[styles.iconTile, { backgroundColor: colors.tint.purpleBg }]}>
                <MaterialCommunityIcons name="human" size={22} color={colors.tint.purpleText} />
            </View>
            <View style={styles.textColCompact}>
                <Text style={[styles.titleCompact, { color: colors.text.primary }]}>Body map & muscles</Text>
                <Text style={[styles.subTitleCompact, { color: colors.text.tertiary }]} numberOfLines={1}>
                    {workedMuscles.length > 0 
                        ? `Trained: ${muscleNames}${muscleCount > 2 ? ` (+${muscleCount - 2} more)` : ''}`
                        : 'Tap to track recovery & view trained muscles'}
                </Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={20} color={colors.text.tertiary} />
        </Pressable>
    );
};

export const WeeklyMuscleHeatmap: React.FC<{ weeklyData: Map<MuscleGroup, number[]> }> = ({ weeklyData }) => {
    const { colors } = useTheme();
    const muscleGroups = Array.from(weeklyData.keys()).slice(0, 8);
    const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

    const getIntensityColor = (volume: number, maxVolume: number): string => {
        const intensity = volume / (maxVolume || 100);
        if (intensity === 0) return colors.background.elevated;
        if (intensity < 0.3) return colors.tint.accentBorder;
        if (intensity < 0.7) return `${colors.accent.primary}A6`;
        return colors.accent.primary;
    };

    const maxVolume = Math.max(...Array.from(weeklyData.values()).flatMap(v => v), 1);

    return (
        <View style={[styles.analyticsCard, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
            <View style={styles.analyticsHeader}>
                <MaterialCommunityIcons name="calendar-month" size={18} color={colors.tint.accentText} />
                <Text style={[styles.analyticsTitle, { color: colors.text.primary }]}>Weekly consistency</Text>
            </View>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View>
                    <View style={styles.heatmapHeader}>
                        <View style={{ width: 80 }} />
                        {days.map(day => (
                            <View key={day} style={styles.dayCell}><Text style={[styles.dayText, { color: colors.text.tertiary }]}>{day}</Text></View>
                        ))}
                    </View>
                    {muscleGroups.map((muscle) => (
                        <View key={muscle} style={styles.heatmapRow}>
                            <Text style={[styles.heatmapMuscleLabel, { color: colors.text.secondary }]}>{muscle}</Text>
                            {(weeklyData.get(muscle) || Array(7).fill(0)).map((vol, i) => (
                                <View key={i} style={[styles.heatmapCell, { backgroundColor: getIntensityColor(vol, maxVolume) }]} />
                            ))}
                        </View>
                    ))}
                </View>
            </ScrollView>
        </View>
    );
};

export const MuscleProgressChart: React.FC<{ muscleData: Map<MuscleGroup, MuscleData> }> = ({ muscleData }) => {
    const { colors } = useTheme();
    const sorted = Array.from(muscleData.entries()).sort((a, b) => b[1].volume - a[1].volume).slice(0, 10);
    const max = Math.max(...sorted.map(([_, d]) => d.volume), 1);

    return (
        <View style={[styles.analyticsCard, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
            <View style={styles.analyticsHeader}>
                <MaterialCommunityIcons name="chart-bar" size={18} color={colors.tint.purpleText} />
                <Text style={[styles.analyticsTitle, { color: colors.text.primary }]}>Volume distribution</Text>
            </View>
            {sorted.map(([muscle, data]) => (
                <View key={muscle} style={styles.progressRow}>
                    <Text style={[styles.progressLabel, { color: colors.text.secondary }]}>{muscle}</Text>
                    <View style={[styles.progressBarContainer, { backgroundColor: colors.background.elevated }]}>
                        <View style={[styles.progressBarFill, { width: `${(data.volume / max) * 100}%`, backgroundColor: data.color }]} />
                    </View>
                    <Text style={[styles.progressValue, { color: colors.text.primary }]}>{data.volume > 1000 ? (data.volume/1000).toFixed(1) + 'k' : data.volume.toFixed(0)}</Text>
                </View>
            ))}
        </View>
    );
};

const styles = StyleSheet.create({
    miniCardCompact: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 22, padding: 14 },
    iconTile: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    textColCompact: { flex: 1, gap: 2 },
    titleCompact: { fontSize: 15, fontWeight: '600' },
    subTitleCompact: { fontSize: 12 },
    analyticsCard: { borderRadius: 24, padding: 16, marginBottom: 14, borderWidth: 1 },
    analyticsHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
    analyticsTitle: { fontFamily: fonts.heading, fontSize: 17 },
    heatmapHeader: { flexDirection: 'row', marginBottom: 12 },
    dayCell: { width: 34, height: 20, justifyContent: 'center', alignItems: 'center' },
    dayText: { fontSize: 10, fontWeight: '700' },
    heatmapRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
    heatmapMuscleLabel: { width: 80, fontSize: 10, fontWeight: '700' },
    heatmapCell: { width: 30, height: 30, borderRadius: 8, margin: 2 },
    progressRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 14, gap: 10 },
    progressLabel: { width: 75, fontSize: 11, fontWeight: '700' },
    progressBarContainer: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
    progressBarFill: { height: '100%', borderRadius: 3 },
    progressValue: { width: 45, fontSize: 11, fontWeight: '800', textAlign: 'right' },
});

export default MuscleVisualizerCard;
