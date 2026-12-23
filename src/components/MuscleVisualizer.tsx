import { MuscleData, MuscleGroup } from '@/store/useMuscleStore';
import React, { useCallback, useMemo, useState } from 'react';
import {
    StyleSheet,
    Text,
    View,
} from 'react-native';
import Body from 'react-native-body-highlighter';
import { useTheme } from '@/store/useTheme';
import { useUserStore } from '@/store/useUserStore';
import { fonts, borderRadius } from '@/constants/theme';

// Activity scale: these colours carry meaning, so they stay the same in every theme.
const INTENSITY_COLORS = ['#34d399', '#3b82f6', '#8b5cf6', '#ef4444'];
const INTENSITY_LABELS = ['Low', 'Med', 'High', 'Max'];
const SORE_COLOR = '#FFA94D';
const SORE_FROM = 4; // soreness above this (out of 10) is shown instead of training intensity
const LEGEND = [...INTENSITY_LABELS.map((label, i) => ({ label, color: INTENSITY_COLORS[i] })), { label: 'Sore', color: SORE_COLOR }];

interface MuscleVisualizerProps {
    muscleData: Map<MuscleGroup, MuscleData>;
    onMuscleSelect?: (muscle: MuscleGroup) => void;
}

const mapMuscleToSlug = (muscle: MuscleGroup): string[] => {
    switch (muscle) {
        case 'Chest': return ['chest'];
        case 'Back': return ['trapezius', 'upper-back', 'lower-back'];
        case 'Shoulders': return ['deltoids'];
        case 'Biceps': return ['biceps'];
        case 'Triceps': return ['triceps'];
        case 'Forearms': return ['forearm'];
        case 'Core': return ['obliques'];
        case 'Abs': return ['abs'];
        case 'Quadriceps': return ['quadriceps'];
        case 'Hamstrings': return ['hamstring'];
        case 'Glutes': return ['gluteal'];
        case 'Calves': return ['calves'];
        default: return [];
    }
};

const mapSlugToMuscle = (slug: string): MuscleGroup | null => {
    const map: Record<string, MuscleGroup> = {
        'chest': 'Chest',
        'trapezius': 'Back', 'upper-back': 'Back', 'lower-back': 'Back',
        'deltoids': 'Shoulders',
        'biceps': 'Biceps', 'triceps': 'Triceps', 'forearm': 'Forearms',
        'obliques': 'Core', 'abs': 'Abs',
        'quadriceps': 'Quadriceps', 'hamstring': 'Hamstrings',
        'gluteal': 'Glutes', 'calves': 'Calves',
    };
    return map[slug] || null;
};

export const MuscleVisualizer: React.FC<MuscleVisualizerProps> = ({ muscleData, onMuscleSelect }) => {
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);
    const { user } = useUserStore();
    const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup | null>(null);

    const gender = user?.gender === 'female' ? 'female' : 'male';

    const bodyData = useMemo(() => {
        const dataArray: Array<{ slug: any; intensity?: number; color?: string; styles?: any }> = [];

        // Neutral hair, so it never reads as muscle activity
        dataArray.push({
            slug: 'hair',
            styles: { fill: colors.text.disabled, stroke: colors.text.disabled }
        });

        muscleData.forEach((data, muscleGroup) => {
            if (data.intensity > 0 || data.soreness > 0) {
                const level = Math.min(4, Math.max(1, Math.ceil((data.intensity / 10) * 4)));
                mapMuscleToSlug(muscleGroup).forEach(slug => {
                    dataArray.push({
                        slug,
                        intensity: level,
                        color: data.soreness > SORE_FROM ? SORE_COLOR : INTENSITY_COLORS[level - 1],
                    });
                });
            }
        });

        // Selected muscle keeps its activity colour and gets a bright outline
        if (selectedMuscle) {
            const outline = { stroke: colors.text.primary, strokeWidth: 8 };
            mapMuscleToSlug(selectedMuscle).forEach(slug => {
                const idx = dataArray.findIndex(d => d.slug === slug);
                if (idx >= 0) dataArray[idx] = { ...dataArray[idx], styles: outline };
                else dataArray.push({ slug, styles: outline });
            });
        }

        return dataArray;
    }, [muscleData, selectedMuscle, colors]);

    const handleMusclePress = useCallback(
        (slugInfo: any) => {
            const slug = typeof slugInfo === 'string' ? slugInfo : slugInfo?.slug;
            const muscle = mapSlugToMuscle(slug);
            if (muscle) {
                setSelectedMuscle(prev => (prev === muscle ? null : muscle));
                onMuscleSelect?.(muscle);
            }
        },
        [onMuscleSelect]
    );

    const hasActivity = Array.from(muscleData.values()).some(d => d.intensity > 0 || d.soreness > 0);

    const renderBody = (side: 'front' | 'back', label: string) => (
        <View style={styles.bodyWrapper}>
            <Text style={styles.label}>{label}</Text>
            <Body
                data={bodyData}
                gender={gender}
                side={side}
                scale={0.85}
                onBodyPartPress={handleMusclePress}
                colors={INTENSITY_COLORS}
                defaultFill={colors.border.primary}
                defaultStroke={colors.text.disabled}
                defaultStrokeWidth={3}
                border={colors.text.disabled}
            />
        </View>
    );

    return (
        <View style={styles.card}>
            <Text style={styles.title}>Muscle activity</Text>
            <Text style={styles.subtitle}>
                {hasActivity ? 'Tap a muscle to see its numbers' : 'Nothing trained recently. Log a workout to light up the map.'}
            </Text>

            <View style={styles.visualizerRow}>
                {renderBody('front', 'Front')}
                <View style={styles.divider} />
                {renderBody('back', 'Back')}
            </View>

            {selectedMuscle && (
                <View style={styles.selectedIndicator}>
                    <View style={styles.indicatorPulse} />
                    <Text style={styles.selectedText}>Focus: {selectedMuscle}</Text>
                </View>
            )}

            <View style={styles.legend}>
                {LEGEND.map(({ label, color }) => (
                    <View key={label} style={styles.legendItem}>
                        <View style={[styles.legendDot, { backgroundColor: color }]} />
                        <Text style={styles.legendText}>{label}</Text>
                    </View>
                ))}
            </View>
        </View>
    );
};

const createStyles = (colors: any) => StyleSheet.create({
    card: {
        backgroundColor: colors.background.card,
        borderWidth: 1,
        borderColor: colors.border.primary,
        borderRadius: 26,
        padding: 16,
        marginBottom: 12,
        overflow: 'hidden',
    },
    title: {
        fontFamily: fonts.heading,
        fontSize: 17,
        color: colors.text.primary,
    },
    subtitle: {
        fontSize: 12,
        marginTop: 2,
        color: colors.text.tertiary,
    },
    visualizerRow: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        marginTop: 14,
    },
    bodyWrapper: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    divider: {
        width: 1,
        height: '30%',
        marginHorizontal: 10,
        backgroundColor: colors.border.primary,
    },
    label: {
        fontSize: 12,
        fontWeight: '600',
        color: colors.text.tertiary,
        marginBottom: 6,
    },
    selectedIndicator: {
        flexDirection: 'row',
        alignItems: 'center',
        alignSelf: 'center',
        paddingHorizontal: 14,
        paddingVertical: 7,
        borderRadius: borderRadius.full,
        backgroundColor: colors.tint.accentBg,
        marginTop: 14,
        gap: 8,
    },
    indicatorPulse: {
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: colors.tint.accentText,
    },
    selectedText: {
        fontSize: 13,
        fontWeight: '600',
        color: colors.tint.accentText,
    },
    legend: {
        flexDirection: 'row',
        justifyContent: 'center',
        gap: 16,
        marginTop: 14,
    },
    legendItem: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    legendDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
    },
    legendText: {
        fontSize: 12,
        fontWeight: '500',
        color: colors.text.tertiary,
    },
});
