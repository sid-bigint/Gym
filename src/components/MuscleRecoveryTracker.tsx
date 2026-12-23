import { MaterialCommunityIcons } from '@expo/vector-icons';
import { MuscleGroup } from '@/store/useMuscleStore';
import { useTheme } from '@/store/useTheme';
import { fonts, borderRadius } from '@/constants/theme';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, ActivityIndicator } from 'react-native';

type RecoveryStatus = 'FRESH' | 'FATIGUED' | 'SORE' | 'RECOVERING';

export interface RecoveryData {
    [muscleGroup: string]: {
        soreness: number;
        recoveryStatus: RecoveryStatus;
    };
}

interface MuscleRecoveryProps {
    onSave?: (data: RecoveryData) => void;
    initialData?: RecoveryData;
    muscleData?: Map<MuscleGroup, any>;
}

const MUSCLE_GROUPS: MuscleGroup[] = [
    'Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Forearms',
    'Core', 'Abs', 'Quadriceps', 'Hamstrings', 'Glutes', 'Calves'
];

const createEmptyRecoveryData = (): RecoveryData =>
    MUSCLE_GROUPS.reduce<RecoveryData>((acc, muscle) => {
        acc[muscle] = { soreness: 0, recoveryStatus: 'FRESH' };
        return acc;
    }, {});

export const MuscleRecoveryTracker: React.FC<MuscleRecoveryProps> = ({ onSave, initialData }) => {
    const { colors } = useTheme();
    const styles = useMemo(() => createStyles(colors), [colors]);
    const [recoveryData, setRecoveryData] = useState<RecoveryData>({
        ...createEmptyRecoveryData(),
        ...initialData,
    });
    const [savingMuscle, setSavingMuscle] = useState<string | null>(null);

    React.useEffect(() => {
        if (initialData && Object.keys(initialData).length > 0) {
            setRecoveryData(prev => ({ ...prev, ...initialData }));
        }
    }, [initialData]);

    const handleSorenessChange = (muscle: MuscleGroup, value: number) => {
        const soreness = Math.round(value);
        setRecoveryData(prev => ({
            ...prev,
            [muscle]: { ...prev[muscle], soreness, recoveryStatus: getStatusFromSoreness(soreness) }
        }));
    };

    const handleStatusSelect = (muscle: MuscleGroup, status: RecoveryStatus) => {
        setRecoveryData(prev => ({
            ...prev,
            [muscle]: { ...prev[muscle], recoveryStatus: status }
        }));
    };

    const handleSingleSave = async (muscle: MuscleGroup) => {
        setSavingMuscle(muscle);
        const singleMuscleData = { [muscle]: recoveryData[muscle] };
        await onSave?.(singleMuscleData as any);
        setTimeout(() => setSavingMuscle(null), 800);
    };

    return (
        <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
            <View style={styles.explanationCard}>
                <View style={styles.infoTile}>
                    <MaterialCommunityIcons name="information-outline" size={22} color={colors.tint.blueText} />
                </View>
                <View style={{ flex: 1 }}>
                    <Text style={styles.explanationTitle}>Recovery insights</Text>
                    <Text style={styles.explanationText}>
                        Track muscle fatigue and soreness to optimize your training split. Tap the checkmark to log status.
                    </Text>
                </View>
            </View>

            <View style={styles.muscleList}>
                {MUSCLE_GROUPS.map((muscle) => {
                    const data = recoveryData[muscle] ?? { soreness: 0, recoveryStatus: 'FRESH' };
                    const isSaving = savingMuscle === muscle;

                    return (
                        <View key={muscle} style={styles.muscleCard}>
                            <View style={styles.cardHeader}>
                                <View style={{ flex: 1 }}>
                                    <Text style={styles.muscleTitle}>{muscle}</Text>
                                    <Text style={[styles.statusText, { color: getStatusTint(data.recoveryStatus, colors).text }]}>
                                        {STATUS_LABELS[data.recoveryStatus]}
                                    </Text>
                                </View>

                                <Pressable
                                    style={[styles.miniSaveBtn, isSaving && styles.miniSaveBtnActive]}
                                    onPress={() => handleSingleSave(muscle)}
                                    accessibilityRole="button"
                                    accessibilityLabel={`Save ${muscle} recovery`}
                                >
                                    {isSaving ? (
                                        <ActivityIndicator size="small" color={colors.text.inverse} />
                                    ) : (
                                        <MaterialCommunityIcons name="check" size={20} color={colors.tint.accentText} />
                                    )}
                                </Pressable>
                            </View>

                            <View style={styles.statusRow}>
                                {(['FRESH', 'RECOVERING', 'FATIGUED', 'SORE'] as const).map((s) => {
                                    const selected = data.recoveryStatus === s;
                                    const tint = getStatusTint(s, colors);
                                    return (
                                        <Pressable
                                            key={s}
                                            onPress={() => handleStatusSelect(muscle, s)}
                                            accessibilityRole="button"
                                            accessibilityState={{ selected }}
                                            style={[styles.chip, selected && { backgroundColor: tint.bg, borderColor: tint.text }]}
                                        >
                                            <Text style={[styles.chipText, selected && { color: tint.text }]} numberOfLines={1}>
                                                {STATUS_LABELS[s]}
                                            </Text>
                                        </Pressable>
                                    );
                                })}
                            </View>
                        </View>
                    );
                })}
            </View>
            <View style={{ height: 40 }} />
        </ScrollView>
    );
};

const STATUS_LABELS: Record<RecoveryStatus, string> = {
    FRESH: 'Fresh',
    RECOVERING: 'Recovering',
    FATIGUED: 'Fatigued',
    SORE: 'Sore',
};

const getStatusTint = (status: RecoveryStatus, colors: any): { bg: string; text: string } => {
    switch (status) {
        case 'FRESH': return { bg: colors.tint.accentBg, text: colors.tint.accentText };
        case 'RECOVERING': return { bg: colors.tint.blueBg, text: colors.tint.blueText };
        case 'FATIGUED': return { bg: colors.tint.orangeBg, text: colors.tint.orangeText };
        case 'SORE': return { bg: colors.tint.redBg, text: colors.tint.redText };
        default: return { bg: colors.background.elevated, text: colors.text.tertiary };
    }
};

const getStatusFromSoreness = (soreness: number): RecoveryStatus => {
    if (soreness === 0) return 'FRESH';
    if (soreness <= 3) return 'RECOVERING';
    if (soreness <= 7) return 'FATIGUED';
    return 'SORE';
};

const createStyles = (colors: any) => StyleSheet.create({
    container: {
        flex: 1,
    },
    explanationCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        backgroundColor: colors.background.card,
        borderWidth: 1,
        borderColor: colors.border.primary,
        borderRadius: 22,
        padding: 16,
        marginBottom: 12,
    },
    infoTile: {
        width: 42,
        height: 42,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.tint.blueBg,
    },
    explanationTitle: {
        fontFamily: fonts.heading,
        color: colors.text.primary,
        fontSize: 17,
    },
    explanationText: {
        color: colors.text.tertiary,
        fontSize: 12,
        lineHeight: 18,
        marginTop: 2,
    },
    muscleList: {
        gap: 12,
    },
    muscleCard: {
        backgroundColor: colors.background.card,
        borderWidth: 1,
        borderColor: colors.border.primary,
        borderRadius: 22,
        padding: 14,
    },
    cardHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    muscleTitle: {
        fontFamily: fonts.heading,
        color: colors.text.primary,
        fontSize: 17,
    },
    statusText: {
        fontSize: 13,
        fontWeight: '600',
        marginTop: 2,
    },
    miniSaveBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        backgroundColor: colors.tint.accentBg,
        alignItems: 'center',
        justifyContent: 'center',
    },
    miniSaveBtnActive: {
        backgroundColor: colors.accent.primary,
    },
    statusRow: {
        flexDirection: 'row',
        gap: 6,
    },
    chip: {
        flexGrow: 1,
        minHeight: 44,
        paddingHorizontal: 6,
        borderRadius: borderRadius.full,
        backgroundColor: colors.background.elevated,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: colors.border.primary,
    },
    chipText: {
        color: colors.text.tertiary,
        fontSize: 12,
        fontWeight: '600',
    },
});
