import { KeyboardAvoider } from '../../src/components/KeyboardAvoider';
import { useTrainingPrefs } from '../../src/store/useTrainingPrefs';
import { useBottomSpace } from '../../src/hooks/useBottomSpace';
import { Ionicons } from '@expo/vector-icons';
import { format } from 'date-fns';
import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import React, { useEffect, useMemo, useState } from 'react';
import { Image, Linking, Modal, ScrollView, StyleSheet, Switch, Text, TextInput, TouchableOpacity, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';
import { CalorieCalculator } from '../../src/components/CalorieCalculator';
import { accentColors, borderRadius, fonts, getThemeColors, spacing, ThemeType } from '../../src/constants/theme';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useHealthConnectStore } from '../../src/store/useHealthConnectStore';
import { useNotesStore } from '../../src/store/useNotesStore';
import { useProgressStore } from '../../src/store/useProgressStore';
import { useScreenPadding } from '../../src/store/useScreenPadding';
import { CloudSyncService } from '../../src/services/cloudSyncService';
import { useSyncStore } from '../../src/store/useSyncStore';
import { useTheme } from '../../src/store/useTheme';
import { useUserStore } from '../../src/store/useUserStore';
import { useWorkoutStore } from '../../src/store/useWorkoutStore';
import { subDays, startOfDay, isWithinInterval } from 'date-fns';
import { useAlertStore } from '../../src/store/useAlertStore';
import LevelInfoModal from '../../src/components/dashboard/LevelInfoModal';
import { DataExportService } from '../../src/services/DataExportService';
import { useReminderSettings } from '../../src/hooks/useReminderSettings';

// Avatar with the level progress ring around it
const AVATAR_SIZE = 80;
const RING_WIDTH = 5;
const RING_RADIUS = (AVATAR_SIZE - RING_WIDTH) / 2;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

export default function ProfileScreen() {
    const { user } = useUserStore();
    const { user: authUser } = useAuthStore();
    const { logout, deleteAccount } = useAuthStore();
    const { measurements, loadMeasurements, deleteMeasurement, addMeasurement } = useProgressStore();
    const { history: workoutHistory, loadHistory: loadWorkoutHistory } = useWorkoutStore();
    const {
        todaySteps,
        isAvailable: isHealthConnectAvailable,
        hasStepPermission,
        isLoading: isHealthConnectLoading,
        lastSyncedAt,
        error: healthConnectError,
        bootstrap: bootstrapHealthConnect,
        connectAndSync,
        openPermissionsScreen,
        openHealthConnectApp,
    } = useHealthConnectStore();
    const { colorScheme, setThemeMode, themeType, setThemeType, colors, initTheme } = useTheme();
    const bottomSpace = useBottomSpace(20);
    const { askEffort, update: updateTraining } = useTrainingPrefs();
    const { isSyncing: isBackingUp, lastSyncedAt: lastBackupAt, hasPendingChanges } = useSyncStore();
    const { enabled: remindersEnabled, toggle: toggleReminders } = useReminderSettings();
    const { contentTop } = useScreenPadding();


    const [showCalculator, setShowCalculator] = useState(false);
    const [showHistory, setShowHistory] = useState(false);
    const [isExporting, setIsExporting] = useState(false);
    const [deleteId, setDeleteId] = useState<number | null>(null);
    const [isLogging, setIsLogging] = useState(false);
    const [newWeight, setNewWeight] = useState('');
    const [editingItem, setEditingItem] = useState<any | null>(null);
    const [showLevelInfo, setShowLevelInfo] = useState(false);

    useEffect(() => {
        initTheme();
        loadMeasurements();
        bootstrapHealthConnect();
        loadWorkoutHistory();
    }, []);

    const pickImage = async () => {
        // No permissions request is necessary for launching the image library
        let result = await ImagePicker.launchImageLibraryAsync({
            mediaTypes: ImagePicker.MediaTypeOptions.Images,
            allowsEditing: true,
            aspect: [1, 1],
            quality: 0.5,
            base64: true,
        });

        if (!result.canceled) {
            const asset = result.assets[0];
            const imageUri = asset.uri; // Or `data:image/jpeg;base64,${asset.base64}` if you want to store base64 in DB (heavier)

            // For now, we store URI. Note: Local variable URIs might not persist well across installs/updates if not copied.
            // But usually this works for cache. Ideally, copy to document directory.
            // For simplicity in this step:

            await useUserStore.getState().updateProfile({ ...user, picture: imageUri });
            await useUserStore.getState().loadUser();
        }
    };

    const handleSyncGoogleImage = async () => {
        if (authUser?.picture) {
            await useUserStore.getState().updateProfile({ ...user, picture: authUser.picture });
            // Reload user to update UI
            await useUserStore.getState().loadUser();
            useAlertStore.getState().showAlert("Success", "Profile photo updated from Google account.");
        } else {
            useAlertStore.getState().showAlert("Error", "No Google profile picture found.");
        }
    };

    const handleAvatarPress = () => {
        const options: any[] = [
            { text: "Cancel", style: "cancel" }
        ];

        // Always add Gallery option
        options.push({
            text: "Choose from Library",
            onPress: pickImage
        });

        if (authUser?.picture) {
            options.push({
                text: "Use Google Profile Picture",
                onPress: handleSyncGoogleImage
            });
        }

        if (user?.picture) {
            options.push({
                text: "Remove Current Photo",
                style: "destructive",
                onPress: async () => {
                    await useUserStore.getState().updateProfile({ ...user, picture: null });
                    await useUserStore.getState().loadUser();
                }
            });
        }

        useAlertStore.getState().showAlert("Change Profile Photo", "Choose an option to update your profile picture.", options);
    };

    const handleExportData = async () => {
        if (!user?.id) return;
        
        setIsExporting(true);
        try {
            await DataExportService.exportAllDataAsPDF(String(user.id));
            useAlertStore.getState().showAlert('Export Success', 'Your progress report has been generated and is ready to share.');
        } catch (error) {
            useAlertStore.getState().showAlert('Export Failed', 'Something went wrong while generating your PDF report.');
        } finally {
            setIsExporting(false);
        }
    };

    const handleLogout = async () => {
        useAlertStore.getState().showAlert(
            "Log Out",
            "Are you sure you want to log out?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Log Out",
                    style: "destructive",
                    onPress: async () => {
                        const leave = async () => {
                            await logout();
                            router.replace('/auth/login');
                        };
                        if (await CloudSyncService.backupBeforeLogout()) {
                            await leave();
                            return;
                        }
                        useAlertStore.getState().showAlert(
                            'Backup not finished',
                            'Your latest changes are not saved online yet. They stay on this phone if you log out now.',
                            [
                                { text: 'Stay', style: 'cancel' },
                                { text: 'Log out', style: 'destructive', onPress: leave },
                            ]
                        );
                    }
                }
            ]
        );
    };

    const handleDeleteAccount = async () => {
        useAlertStore.getState().showAlert(
            "Delete Account",
            "Are you sure you want to delete your account? This action cannot be undone and will permanently erase all your data.",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Delete",
                    style: "destructive",
                    onPress: async () => {
                        try {
                            await deleteAccount();
                            router.replace('/auth/login');
                        } catch (error: any) {
                            useAlertStore.getState().showAlert("Error", error.message || "Failed to delete account. Please try again.");
                        }
                    }
                }
            ]
        );
    };

    const handleDeleteWeight = (id: number) => {
        setDeleteId(id);
    };

    const handleLogWeight = async () => {
        if (!newWeight) return;
        try {
            // If editing, use the original date to update that specific record
            const dateToLog = editingItem ? editingItem.date : new Date().toISOString();

            await addMeasurement({ weight: Number(newWeight) }, dateToLog);

            setNewWeight('');
            setEditingItem(null); // Reset edit mode
            setIsLogging(false);

            useAlertStore.getState().showAlert("Success", editingItem ? "Weight entry updated!" : "Weight logged successfully!");
        } catch (error) {
            useAlertStore.getState().showAlert("Error", "Failed to log weight. Please try again.");
        }
    };

    const confirmDelete = async () => {
        if (deleteId) {
            await deleteMeasurement(deleteId);
            setDeleteId(null);
        }
    };

    const latestWeight = measurements[0]?.weight || user?.weight || 0;
    const notebookItems = useNotesStore((s) => s.items);
    const totalWorkouts = useMemo(() => workoutHistory.length, [workoutHistory]);
    const totalDaysActive = useMemo(() => {
        const uniqueDates = new Set(workoutHistory.map(w => format(new Date(w.date), 'yyyy-MM-dd')));
        return uniqueDates.size;
    }, [workoutHistory]);
    const weightChange = measurements.length >= 2
        ? (measurements[0].weight - measurements[1].weight).toFixed(1)
        : 0;

    // --- P2: Weekly Summary Calculations ---
    const last7Days = useMemo(() => {
        const days = [];
        for (let i = 6; i >= 0; i--) {
            days.push(subDays(startOfDay(new Date()), i));
        }
        return days;
    }, []);

    const weeklyStats = useMemo(() => {
        const workouts = workoutHistory.filter(w => 
            isWithinInterval(new Date(w.date), { start: last7Days[0], end: new Date() })
        );
        
        // This is a simplification; in a real app, you'd fetch nutrition data for the whole week
        // For now, we'll just show the workout count and total duration
        const totalDuration = workouts.reduce((acc, curr) => acc + (curr.durationSeconds || 0), 0);
        
        return {
            workoutCount: workouts.length,
            hoursSpent: (totalDuration / 3600).toFixed(1),
            avgCals: user?.calorieGoal || 0, // Placeholder
        };
    }, [workoutHistory, last7Days, user]);

    const level = user?.level || 1;
    const xp = user?.xp || 0;
    const xpForNextLevel = level * 100;
    const levelProgress = Math.min(xp / xpForNextLevel, 1);
    const avatarUri = user?.picture || authUser?.picture;
    const initial = user?.name?.trim().charAt(0).toUpperCase();

    // Only what the sync store actually knows (it resets when the app restarts).
    const backupStatus = !authUser || authUser.isAnonymous
        ? 'Sign in with Google to enable'
        : isBackingUp
            ? 'Backing up...'
            : hasPendingChanges
                ? 'Changes waiting to back up'
                : lastBackupAt
                    ? `Last backup ${format(new Date(lastBackupAt), 'MMM d, h:mm a')}`
                    : 'No backup yet this session';

    const cardStyle = { backgroundColor: colors.background.card, borderColor: colors.border.primary };
    const divider = <View style={[styles.divider, { backgroundColor: colors.border.primary }]} />;

    return (
        // The top padding sits outside the scroll view so content never slides under the status bar.
        <View style={[styles.container, { backgroundColor: colors.background.primary, paddingTop: contentTop }]}>
        <ScrollView
            style={styles.container}
            showsVerticalScrollIndicator={false}
        >
            <View style={styles.page}>
                <Text style={[styles.screenTitle, { color: colors.text.primary }]}>Profile</Text>

                {/* Profile card: opens the level details */}
                <TouchableOpacity
                    activeOpacity={0.9}
                    onPress={() => setShowLevelInfo(true)}
                    style={[styles.card, styles.profileCard, cardStyle]}
                >
                    <View style={[styles.profileAccent, { backgroundColor: colors.tint.accentBg }]} />
                    <View style={styles.profileRow}>
                        <View style={styles.avatarWrap}>
                            <Svg width={AVATAR_SIZE} height={AVATAR_SIZE} style={StyleSheet.absoluteFill}>
                                <Circle
                                    cx={AVATAR_SIZE / 2}
                                    cy={AVATAR_SIZE / 2}
                                    r={RING_RADIUS}
                                    stroke={colors.border.primary}
                                    strokeWidth={RING_WIDTH}
                                    fill="none"
                                />
                                {levelProgress > 0 && (
                                    <Circle
                                        cx={AVATAR_SIZE / 2}
                                        cy={AVATAR_SIZE / 2}
                                        r={RING_RADIUS}
                                        stroke={colors.accent.primary}
                                        strokeWidth={RING_WIDTH}
                                        strokeLinecap="round"
                                        strokeDasharray={RING_LENGTH}
                                        strokeDashoffset={RING_LENGTH * (1 - levelProgress)}
                                        transform={`rotate(-90 ${AVATAR_SIZE / 2} ${AVATAR_SIZE / 2})`}
                                        fill="none"
                                    />
                                )}
                            </Svg>
                            {avatarUri ? (
                                <Image source={{ uri: avatarUri }} style={styles.avatar} />
                            ) : (
                                <View style={[styles.avatar, { backgroundColor: colors.background.elevated }]}>
                                    {initial ? (
                                        <Text style={[styles.avatarInitial, { color: colors.tint.accentText }]}>{initial}</Text>
                                    ) : (
                                        <Ionicons name="person" size={32} color={colors.text.tertiary} />
                                    )}
                                </View>
                            )}
                            <TouchableOpacity
                                style={[styles.editPhotoBtn, { backgroundColor: colors.background.elevated, borderColor: colors.background.card }]}
                                onPress={handleAvatarPress}
                                hitSlop={8}
                                accessibilityRole="button"
                                accessibilityLabel="Change profile photo"
                            >
                                <Ionicons name="camera" size={14} color={colors.text.primary} />
                            </TouchableOpacity>
                        </View>

                        <View style={{ flex: 1 }}>
                            <Text style={[styles.profileName, { color: colors.text.primary }]} numberOfLines={2}>
                                {user?.name || 'Athlete'}
                            </Text>
                            <Text style={[styles.levelText, { color: colors.text.tertiary }]}>
                                Level {level} · {xp} / {xpForNextLevel} XP
                            </Text>
                            <View style={[styles.levelTrack, { backgroundColor: colors.border.primary }]}>
                                <View style={[styles.levelFill, { backgroundColor: colors.accent.primary, width: `${levelProgress * 100}%` }]} />
                            </View>
                        </View>
                    </View>

                    <View style={styles.badgeRow}>
                        <View style={[styles.badge, { backgroundColor: colors.tint.accentBg }]}>
                            <Ionicons name="shield-checkmark" size={13} color={colors.tint.accentText} />
                            <Text style={[styles.badgeText, { color: colors.tint.accentText }]}>
                                {level < 5 ? 'Novice athlete' : level < 15 ? 'Warrior' : 'Elite titan'}
                            </Text>
                        </View>
                        <View style={[styles.badge, { backgroundColor: colors.background.elevated }]}>
                            <Text style={[styles.badgeText, { color: colors.text.secondary }]}>
                                {totalWorkouts} {totalWorkouts === 1 ? 'workout' : 'workouts'}
                            </Text>
                        </View>
                        <View style={[styles.badge, { backgroundColor: colors.background.elevated }]}>
                            <Text style={[styles.badgeText, { color: colors.text.secondary }]}>
                                {user?.streakShields || 0} {user?.streakShields === 1 ? 'shield' : 'shields'}
                            </Text>
                        </View>
                    </View>
                </TouchableOpacity>

                <LevelInfoModal
                    visible={showLevelInfo}
                    onClose={() => setShowLevelInfo(false)}
                    user={user}
                />

                {/* Body stats */}
                <View style={styles.sectionHeader}>
                    <Text style={[styles.sectionTitle, { color: colors.text.primary }]}>Body stats</Text>
                    <TouchableOpacity onPress={() => setShowHistory(true)} style={styles.sectionLink}>
                        <Text style={[styles.sectionLinkText, { color: colors.tint.accentText }]}>View history</Text>
                    </TouchableOpacity>
                </View>
                <View style={styles.statsRow}>
                    <View style={[styles.statTile, cardStyle]}>
                        <Text style={[styles.statValue, { color: colors.text.primary }]}>{latestWeight || '–'}</Text>
                        <Text style={[styles.statLabel, { color: colors.text.tertiary }]}>kg</Text>
                        {Number(weightChange) !== 0 && (
                            <Text style={[styles.trendText, { color: Number(weightChange) < 0 ? colors.tint.accentText : colors.tint.redText }]}>
                                {Number(weightChange) > 0 ? '+' : ''}{weightChange} kg
                            </Text>
                        )}
                    </View>
                    <View style={[styles.statTile, cardStyle]}>
                        <Text style={[styles.statValue, { color: colors.text.primary }]}>{user?.height || '–'}</Text>
                        <Text style={[styles.statLabel, { color: colors.text.tertiary }]}>cm</Text>
                    </View>
                    <View style={[styles.statTile, cardStyle]}>
                        <Text style={[styles.statValue, { color: colors.text.primary }]}>{user?.age || '–'}</Text>
                        <Text style={[styles.statLabel, { color: colors.text.tertiary }]}>years</Text>
                    </View>
                </View>

                {/* Goals: opens the calorie calculator */}
                <View style={[styles.card, styles.rowCard, cardStyle]}>
                    <SettingsRow
                        icon="calculator-outline"
                        iconBg={colors.tint.orangeBg}
                        iconColor={colors.tint.orangeText}
                        title="Goals and calories"
                        subtitle="Open the calorie calculator"
                        onPress={() => setShowCalculator(true)}
                        right={
                            <>
                                <Text style={[styles.rowValue, { color: colors.text.secondary }]}>{user?.calorieGoal || 0} kcal</Text>
                                <Ionicons name="chevron-forward" size={18} color={colors.text.tertiary} />
                            </>
                        }
                    />
                    {divider}
                    <View style={styles.macroRow}>
                        {[
                            { label: 'Protein', value: user?.targetProtein, color: colors.nutrition.protein },
                            { label: 'Carbs', value: user?.targetCarbs, color: colors.nutrition.carbs },
                            { label: 'Fats', value: user?.targetFats, color: colors.nutrition.fats },
                        ].map((macro) => (
                            <View key={macro.label} style={styles.macroItem}>
                                <Text style={[styles.macroValue, { color: colors.text.primary }]}>{macro.value || 0} g</Text>
                                <View style={styles.macroLabelRow}>
                                    <View style={[styles.macroDot, { backgroundColor: macro.color }]} />
                                    <Text style={[styles.statLabel, { color: colors.text.tertiary }]}>{macro.label}</Text>
                                </View>
                            </View>
                        ))}
                    </View>
                </View>

                {/* Appearance */}
                <View style={[styles.card, styles.rowCard, cardStyle]}>
                    <SettingsRow
                        icon="color-palette-outline"
                        iconBg={colors.tint.purpleBg}
                        iconColor={colors.tint.purpleText}
                        title="Appearance"
                    />
                    <View style={styles.appearanceBody}>
                        <View style={[styles.segment, { backgroundColor: colors.background.primary, borderColor: colors.border.primary }]}>
                            {([
                                { value: 'light', label: 'Light', icon: 'sunny' },
                                { value: 'dark', label: 'Dark', icon: 'moon' },
                            ] as const).map((option) => {
                                const active = colorScheme === option.value;
                                const tone = active ? colors.tint.accentText : colors.text.tertiary;
                                return (
                                    <TouchableOpacity
                                        key={option.value}
                                        onPress={() => setThemeMode(option.value)}
                                        style={[styles.segmentBtn, active && { backgroundColor: colors.background.elevated }]}
                                        accessibilityRole="button"
                                        accessibilityState={{ selected: active }}
                                    >
                                        <Ionicons name={option.icon} size={16} color={tone} />
                                        <Text style={[styles.segmentText, { color: tone }]}>{option.label}</Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </View>

                        <View style={styles.swatchGrid}>
                            {(Object.keys(accentColors) as ThemeType[]).map((type) => (
                                <TouchableOpacity
                                    key={type}
                                    onPress={() => setThemeType(type)}
                                    style={styles.swatchTouch}
                                    accessibilityRole="button"
                                    accessibilityLabel={`${type} accent`}
                                    accessibilityState={{ selected: themeType === type }}
                                >
                                    <View style={[styles.swatchRing, { borderColor: themeType === type ? colors.text.primary : 'transparent' }]}>
                                        {/* The shade the accent really has in the current mode */}
                                        <View style={[styles.swatch, { backgroundColor: getThemeColors(colorScheme, type).accent.primary }]} />
                                    </View>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </View>
                </View>

                {/* Reminders, data and account */}
                <View style={[styles.card, styles.rowCard, cardStyle]}>
                    <SettingsRow
                        icon="notifications-outline"
                        iconBg={colors.tint.blueBg}
                        iconColor={colors.tint.blueText}
                        title="Daily reminders"
                        subtitle={remindersEnabled
                            ? '7:30 AM · 12:15 PM · 3 PM · 6:30 PM · 9 PM'
                            : 'Turn on meal and workout reminders'}
                        right={
                            <Switch
                                value={remindersEnabled ?? true}
                                onValueChange={toggleReminders}
                                trackColor={{ false: colors.border.primary, true: colors.tint.accentBorder }}
                                thumbColor={remindersEnabled ? colors.accent.primary : colors.text.tertiary}
                                accessibilityLabel="Daily reminders"
                            />
                        }
                    />
                    {divider}
                    <SettingsRow
                        icon="speedometer-outline"
                        iconBg={colors.tint.orangeBg}
                        iconColor={colors.tint.orangeText}
                        title="Rate my sets"
                        subtitle={askEffort ? 'Asks how hard each set was, for better weights' : 'Weights only follow your reps'}
                        right={
                            <Switch
                                value={askEffort}
                                onValueChange={value => updateTraining({ askEffort: value })}
                                trackColor={{ false: colors.border.primary, true: colors.tint.accentBorder }}
                                thumbColor={askEffort ? colors.accent.primary : colors.text.tertiary}
                                accessibilityLabel="Rate my sets"
                            />
                        }
                    />
                    {divider}
                    <SettingsRow
                        icon="cloud-outline"
                        iconBg={colors.tint.accentBg}
                        iconColor={colors.tint.accentText}
                        title="Cloud backup"
                        subtitle={backupStatus}
                    />
                    {divider}
                    <SettingsRow
                        icon={isExporting ? 'sync' : 'download-outline'}
                        iconBg={colors.tint.purpleBg}
                        iconColor={colors.tint.purpleText}
                        title={isExporting ? 'Compiling...' : 'Export progress report'}
                        subtitle="Workouts, nutrition and measurements as a PDF"
                        onPress={handleExportData}
                        disabled={isExporting}
                        right={<Ionicons name="chevron-forward" size={18} color={colors.text.tertiary} />}
                    />
                    {divider}
                    <SettingsRow
                        icon="create-outline"
                        iconBg={colors.tint.orangeBg}
                        iconColor={colors.tint.orangeText}
                        title="Update profile"
                        onPress={() => router.push('/onboarding')}
                        right={<Ionicons name="chevron-forward" size={18} color={colors.text.tertiary} />}
                    />
                    {divider}
                    <SettingsRow
                        icon="document-text-outline"
                        iconBg={colors.tint.blueBg}
                        iconColor={colors.tint.blueText}
                        title="Privacy policy"
                        subtitle="How we handle your data"
                        onPress={() => Linking.openURL('https://sid-bigint.github.io/gymGuide360/privacy-policy.html')}
                        right={<Ionicons name="open-outline" size={18} color={colors.text.tertiary} />}
                    />
                </View>

                {/* Account actions */}
                <View style={styles.actionRow}>
                    <TouchableOpacity style={[styles.actionBtn, cardStyle]} onPress={handleLogout}>
                        <Text style={[styles.actionBtnText, { color: colors.text.primary }]}>Log out</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.actionBtn, { backgroundColor: colors.tint.redBg, borderColor: colors.tint.redBorder }]}
                        onPress={handleDeleteAccount}
                    >
                        <Text style={[styles.actionBtnText, { color: colors.tint.redText }]}>Delete account</Text>
                    </TouchableOpacity>
                </View>
            </View>

            {/* Weight History Modal */}
            <Modal
                visible={showHistory}
                animationType="slide"
                transparent={true}
                onRequestClose={() => {
                    setShowHistory(false);
                    setEditingItem(null);
                    setNewWeight('');
                }}
            >
                <KeyboardAvoider style={styles.modalOverlay}>
                    <View style={[styles.modalContent, { backgroundColor: colors.background.primary, paddingBottom: bottomSpace }]}>
                        <View style={[styles.modalHeader, { borderBottomColor: colors.border.primary }]}>
                            <TouchableOpacity
                                onPress={() => {
                                    setShowHistory(false);
                                    setEditingItem(null);
                                    setNewWeight('');
                                }}
                                style={[styles.closeBtn, { backgroundColor: colors.background.elevated }]}
                                accessibilityRole="button"
                                accessibilityLabel="Close"
                            >
                                <Ionicons name="close" size={22} color={colors.text.primary} />
                            </TouchableOpacity>
                            <Text style={[styles.modalTitle, { color: colors.text.primary }]}>Weight history</Text>
                            <View style={{ width: 44 }} />
                        </View>

                        <ScrollView style={styles.modalBody} keyboardShouldPersistTaps="handled">
                            {/* Input Form at Top */}
                            <View style={[styles.logContainer, cardStyle]}>
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.logLabel, { color: editingItem ? colors.tint.accentText : colors.text.secondary }]}>
                                        {editingItem
                                            ? `Update entry for ${format(new Date(editingItem.date), 'MMM dd')}`
                                            : "Log new weight (today)"}
                                    </Text>
                                    <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                                        <TextInput
                                            style={[styles.input, {
                                                backgroundColor: colors.background.elevated,
                                                color: colors.text.primary,
                                                borderColor: colors.border.primary,
                                            }]}
                                            placeholder="Enter weight..."
                                            placeholderTextColor={colors.text.tertiary}
                                            keyboardType="numeric"
                                            value={newWeight}
                                            onChangeText={setNewWeight}
                                        />
                                        <Text style={[styles.inputUnit, { color: colors.text.tertiary }]}>kg</Text>
                                    </View>
                                </View>
                                <TouchableOpacity
                                    style={[styles.saveButton, { backgroundColor: colors.accent.primary }]}
                                    onPress={handleLogWeight}
                                    accessibilityRole="button"
                                    accessibilityLabel={editingItem ? 'Save weight' : 'Add weight'}
                                >
                                    <Ionicons name={editingItem ? "save" : "add"} size={24} color={colors.text.inverse} />
                                </TouchableOpacity>
                            </View>

                            {/* List Header */}
                            <View style={styles.listHeader}>
                                <Text style={[styles.listTitle, { color: colors.text.primary }]}>Recent entries</Text>
                                {editingItem && (
                                    <TouchableOpacity onPress={() => { setEditingItem(null); setNewWeight(''); }} style={styles.sectionLink}>
                                        <Text style={[styles.cancelEdit, { color: colors.text.tertiary }]}>Cancel edit</Text>
                                    </TouchableOpacity>
                                )}
                            </View>

                            {measurements.length === 0 ? (
                                <View style={styles.emptyState}>
                                    <Ionicons name="barbell-outline" size={48} color={colors.text.disabled} />
                                    <Text style={[styles.emptyText, { color: colors.text.secondary }]}>No measurements yet</Text>
                                </View>
                            ) : (
                                <View style={styles.weightList}>
                                    {measurements.map((m, index) => (
                                        <TouchableOpacity
                                            key={m.id}
                                            style={[
                                                styles.weightRow,
                                                {
                                                    borderBottomColor: colors.border.primary,
                                                    backgroundColor: editingItem?.id === m.id ? colors.tint.accentBg : 'transparent',
                                                }
                                            ]}
                                            onPress={() => {
                                                setEditingItem(m);
                                                setNewWeight(m.weight.toString());
                                            }}
                                        >
                                            <View style={styles.weightLeft}>
                                                <View style={[styles.weightDot, { backgroundColor: index === 0 ? colors.accent.primary : colors.text.disabled }]} />
                                                <View>
                                                    <Text style={[styles.weightDate, { color: colors.text.primary }]}>
                                                        {format(new Date(m.date), 'MMM dd, yyyy')}
                                                    </Text>
                                                    <Text style={[styles.weightTime, { color: colors.text.tertiary }]}>
                                                        {format(new Date(m.date), 'h:mm a')}
                                                    </Text>
                                                </View>
                                            </View>
                                            <View style={styles.weightRight}>
                                                <Text style={[styles.weightValue, { color: colors.text.primary }]}>{m.weight}</Text>
                                                <Text style={[styles.weightUnit, { color: colors.text.tertiary }]}>kg</Text>
                                                <TouchableOpacity
                                                    onPress={(e) => {
                                                        e.stopPropagation(); // Prevent edit mode triggering
                                                        handleDeleteWeight(m.id);
                                                    }}
                                                    style={styles.deleteBtn}
                                                    accessibilityRole="button"
                                                    accessibilityLabel="Delete weight entry"
                                                >
                                                    <Ionicons name="trash-outline" size={20} color={colors.tint.redText} />
                                                </TouchableOpacity>
                                            </View>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                            )}
                        </ScrollView>
                    </View>
                </KeyboardAvoider>
            </Modal>

            {/* Delete Confirmation Modal */}
            <Modal
                visible={!!deleteId}
                animationType="fade"
                transparent={true}
                onRequestClose={() => setDeleteId(null)}
            >
                <View style={styles.modalOverlay}>
                    <View style={[styles.confirmModal, cardStyle]}>
                        <Text style={[styles.confirmTitle, { color: colors.text.primary }]}>Delete entry?</Text>
                        <Text style={[styles.confirmText, { color: colors.text.secondary }]}>
                            Are you sure you want to remove this weight entry? This action cannot be undone.
                        </Text>
                        <View style={styles.confirmButtons}>
                            <TouchableOpacity
                                style={[styles.confirmButton, { backgroundColor: colors.background.elevated, borderColor: colors.border.primary }]}
                                onPress={() => setDeleteId(null)}
                            >
                                <Text style={[styles.confirmButtonText, { color: colors.text.primary }]}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[styles.confirmButton, { backgroundColor: colors.tint.redBg, borderColor: colors.tint.redBorder }]}
                                onPress={confirmDelete}
                            >
                                <Text style={[styles.confirmButtonText, { color: colors.tint.redText }]}>Delete</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </View>
            </Modal>

            {/* Calorie Calculator Component */}
            <CalorieCalculator
                visible={showCalculator}
                onClose={() => setShowCalculator(false)}
                initialValues={{
                    weight: user?.weight,
                    height: user?.height,
                    age: user?.age,
                    gender: user?.gender,
                    activityLevel: user?.activityLevel,
                    goal: user?.goal,
                    bodyFatPercent: user?.bodyFatPercent,
                    sleepHours: user?.sleepHours,
                    mealsPerDay: user?.mealsPerDay,
                    goalIntensity: user?.goalIntensity,
                    workoutType: user?.workoutType,
                    workoutDuration: user?.workoutDuration,
                    workoutFrequency: user?.workoutFrequency
                }}
                onSave={async (results) => {
                    try {
                        if (user) {
                            // Update user profile with calculated values
                            await useUserStore.getState().updateProfile({
                                ...user,
                                weight: results.weight,
                                height: results.height,
                                age: results.age,
                                gender: results.gender,
                                activityLevel: results.activityLevel as any,
                                goal: results.goal,
                                calorieGoal: results.calories,
                                targetProtein: results.protein,
                                targetCarbs: results.carbs,
                                targetFats: results.fats,
                                bodyFatPercent: results.bodyFatPercent,
                                sleepHours: results.sleepHours,
                                mealsPerDay: results.mealsPerDay,
                                goalIntensity: results.goalIntensity,
                                workoutType: results.workoutType,
                                workoutDuration: results.workoutDuration,
                                workoutFrequency: results.workoutFrequency,
                            });

                            // Reload user data to show updated values
                            await useUserStore.getState().loadUser();

                            useAlertStore.getState().showAlert('Success', 'Profile updated successfully!');
                        }
                    } catch (error) {
                        console.error('Failed to update profile:', error);
                        useAlertStore.getState().showAlert('Error', 'Failed to update profile. Please try again.');
                    }
                }}
            />
        </ScrollView>
        </View>
    );
}

interface SettingsRowProps {
    icon: React.ComponentProps<typeof Ionicons>['name'];
    iconBg: string;
    iconColor: string;
    title: string;
    subtitle?: string;
    right?: React.ReactNode;
    onPress?: () => void;
    disabled?: boolean;
}

function SettingsRow({ icon, iconBg, iconColor, title, subtitle, right, onPress, disabled }: SettingsRowProps) {
    const { colors } = useTheme();
    const content = (
        <>
            <View style={[styles.rowIcon, { backgroundColor: iconBg }]}>
                <Ionicons name={icon} size={20} color={iconColor} />
            </View>
            <View style={{ flex: 1 }}>
                <Text style={[styles.rowTitle, { color: colors.text.primary }]}>{title}</Text>
                {!!subtitle && <Text style={[styles.rowSubtitle, { color: colors.text.tertiary }]}>{subtitle}</Text>}
            </View>
            {right}
        </>
    );

    if (!onPress) return <View style={styles.row}>{content}</View>;
    return (
        <TouchableOpacity style={styles.row} onPress={onPress} disabled={disabled} accessibilityRole="button">
            {content}
        </TouchableOpacity>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    page: { paddingHorizontal: spacing.xl, paddingTop: 12, paddingBottom: 40, gap: 14 },
    screenTitle: { fontFamily: fonts.heading, fontSize: 30, lineHeight: 36 },
    card: { borderWidth: 1, borderRadius: 26 },

    // Profile card
    profileCard: { padding: 18, overflow: 'hidden' },
    profileAccent: { position: 'absolute', right: -40, top: -50, width: 160, height: 160, borderRadius: 80 },
    profileRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
    avatarWrap: { width: AVATAR_SIZE, height: AVATAR_SIZE, alignItems: 'center', justifyContent: 'center' },
    avatar: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
    avatarInitial: { fontFamily: fonts.heading, fontSize: 26 },
    editPhotoBtn: {
        position: 'absolute',
        right: -4,
        bottom: -4,
        width: 30,
        height: 30,
        borderRadius: 15,
        borderWidth: 2,
        alignItems: 'center',
        justifyContent: 'center',
    },
    profileName: { fontFamily: fonts.heading, fontSize: 26, lineHeight: 32 },
    levelText: { fontSize: 13, marginTop: 2, marginBottom: 8 },
    levelTrack: { height: 6, borderRadius: 3, overflow: 'hidden' },
    levelFill: { height: 6, borderRadius: 3 },
    badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
    badge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 6, borderRadius: borderRadius.full },
    badgeText: { fontSize: 12, fontWeight: '600' },

    // Body stats
    sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: -8 },
    sectionTitle: { fontFamily: fonts.heading, fontSize: 18 },
    sectionLink: { minHeight: 44, justifyContent: 'center', paddingLeft: 12 },
    sectionLinkText: { fontSize: 14, fontWeight: '600' },
    statsRow: { flexDirection: 'row', gap: 10 },
    statTile: { flex: 1, borderWidth: 1, borderRadius: 22, padding: 12, alignItems: 'center' },
    statValue: { fontFamily: fonts.heading, fontSize: 22 },
    statLabel: { fontSize: 12 },
    trendText: { fontSize: 11, fontWeight: '700', marginTop: 2 },

    // Settings rows
    rowCard: { paddingVertical: 6 },
    row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 12 },
    rowIcon: { width: 40, height: 40, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    rowTitle: { fontSize: 15, fontWeight: '600' },
    rowSubtitle: { fontSize: 12, lineHeight: 17, marginTop: 2 },
    rowValue: { fontSize: 13, fontWeight: '600' },
    divider: { height: 1, marginHorizontal: 16 },
    macroRow: { flexDirection: 'row', paddingHorizontal: 16, paddingVertical: 12 },
    macroItem: { flex: 1, alignItems: 'center', gap: 2 },
    macroValue: { fontFamily: fonts.heading, fontSize: 18 },
    macroLabelRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
    macroDot: { width: 8, height: 8, borderRadius: 4 },

    // Appearance
    appearanceBody: { paddingHorizontal: 16, paddingTop: 4, paddingBottom: 10, gap: 12 },
    segment: { flexDirection: 'row', borderWidth: 1, borderRadius: 16, padding: 4 },
    segmentBtn: { flex: 1, height: 44, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
    segmentText: { fontSize: 14, fontWeight: '600' },
    swatchGrid: { flexDirection: 'row', flexWrap: 'wrap' },
    swatchTouch: { width: '16.66%', height: 48, alignItems: 'center', justifyContent: 'center' },
    swatchRing: { width: 40, height: 40, borderRadius: 20, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
    swatch: { width: 30, height: 30, borderRadius: 15 },

    // Account actions
    actionRow: { flexDirection: 'row', gap: 10 },
    actionBtn: { flex: 1, height: 50, borderRadius: borderRadius.full, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    actionBtnText: { fontSize: 15, fontWeight: '700' },

    // Weight history sheet
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
    modalContent: { borderTopLeftRadius: 28, borderTopRightRadius: 28, height: '85%' },
    modalHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1 },
    closeBtn: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    modalTitle: { flex: 1, textAlign: 'center', fontFamily: fonts.heading, fontSize: 20 },
    modalBody: { paddingTop: 20, paddingHorizontal: spacing.xl },
    logContainer: { flexDirection: 'row', padding: 16, borderWidth: 1, borderRadius: 24, marginBottom: 20, alignItems: 'flex-end', gap: 12 },
    logLabel: { fontSize: 13, fontWeight: '600', marginBottom: 8 },
    input: { flex: 1, height: 52, borderRadius: 16, borderWidth: 1, paddingLeft: 16, paddingRight: 44, fontSize: 16, fontWeight: '600' },
    inputUnit: { position: 'absolute', right: 16, fontSize: 14 },
    saveButton: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
    listHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, minHeight: 44 },
    listTitle: { fontFamily: fonts.heading, fontSize: 17 },
    cancelEdit: { fontSize: 13, fontWeight: '600' },
    weightList: { paddingBottom: 40 },
    weightRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 10, paddingHorizontal: 8, borderRadius: 14, borderBottomWidth: 1 },
    weightLeft: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    weightDot: { width: 8, height: 8, borderRadius: 4 },
    weightDate: { fontSize: 15, fontWeight: '600' },
    weightTime: { fontSize: 12, marginTop: 2 },
    weightRight: { flexDirection: 'row', alignItems: 'center' },
    weightValue: { fontFamily: fonts.heading, fontSize: 18 },
    weightUnit: { fontSize: 13, marginLeft: 4 },
    deleteBtn: { width: 44, height: 44, marginLeft: 4, alignItems: 'center', justifyContent: 'center' },

    // Delete confirmation
    confirmModal: { width: '85%', padding: 24, borderRadius: 26, borderWidth: 1, alignSelf: 'center', marginTop: 'auto', marginBottom: 'auto' },
    confirmTitle: { fontFamily: fonts.heading, fontSize: 20, textAlign: 'center', marginBottom: 12 },
    confirmText: { fontSize: 15, textAlign: 'center', lineHeight: 22, marginBottom: 24 },
    confirmButtons: { flexDirection: 'row', gap: 12 },
    confirmButton: { flex: 1, height: 50, borderRadius: borderRadius.full, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    confirmButtonText: { fontSize: 15, fontWeight: '700' },
    emptyState: { alignItems: 'center', justifyContent: 'center', padding: 40 },
    emptyText: { fontFamily: fonts.heading, fontSize: 17, marginTop: 16 },
});
