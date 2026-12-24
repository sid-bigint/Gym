import { KeyboardAvoider } from '../../src/components/KeyboardAvoider';
import { useBottomSpace } from '../../src/hooks/useBottomSpace';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    Alert,
    Animated,
    FlatList,
    Modal,
    Share,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { router } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import Svg, { Circle } from 'react-native-svg';
import { format, addDays, isSameDay } from 'date-fns';

import { useNutritionStore, NutritionLog, MealSession } from '../../src/store/useNutritionStore';
import { useUserStore } from '../../src/store/useUserStore';
import { useTheme } from '../../src/store/useTheme';
import { fonts } from '../../src/constants/theme';
import { useScreenPadding } from '../../src/store/useScreenPadding';
import { MealSessionCard } from '../../src/components/nutrition/MealSessionCard';
import { UndoToast } from '../../src/components/nutrition/UndoToast';
import { useUndoDelete } from '../../src/hooks/useUndoDelete';
import { ContextualTipBanner } from '../../src/components/ContextualTipBanner';

const AnimatedView = Animated.createAnimatedComponent(View);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// Calorie ring geometry
const RING_SIZE = 118;
const RING_STROKE = 12;
const RING_RADIUS = 50;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

const formatGrams = (value: number) => Math.round(value * 10) / 10;

type ListItem =
    | { type: 'session'; session: MealSession }
    | { type: 'ungrouped_item'; log: NutritionLog };

export default function NutritionScreen() {
    const {
        logs, totals, mealSessions, ungroupedLogs,
        loadLogs, deleteLog, updateLog, addLog,
        deleteMealSession, renameMealSession,
        selectedDate, setDate, getRecentLogs, copyDay,
    } = useNutritionStore();
    const { user, loadUser } = useUserStore();
    const { colors } = useTheme();
    const bottomSpace = useBottomSpace(20);
    const { contentTop } = useScreenPadding();

    const [editingLog, setEditingLog] = useState<NutritionLog | null>(null);
    const [showUndo, setShowUndo] = useState(false);
    const [repeatFlash, setRepeatFlash] = useState<string | null>(null);
    const [showQuickAdd, setShowQuickAdd] = useState(false);
    const [recentHistory, setRecentHistory] = useState<any[]>([]);
    const [isFabExpanded, setIsFabExpanded] = useState(false);
    const fabAnim = useRef(new Animated.Value(0)).current;
    const { lastDeletedItem, storeDeletedItem, clearLastDeleted } = useUndoDelete<NutritionLog>();

    const [celebration, setCelebration] = useState<string | null>(null);
    const celebrationAnim = useRef(new Animated.Value(0)).current;
    const celebratedGoalsRef = useRef<Set<string>>(new Set());

    const calAnim  = useRef(new Animated.Value(0)).current;
    const protAnim = useRef(new Animated.Value(0)).current;
    const carbAnim = useRef(new Animated.Value(0)).current;
    const fatAnim  = useRef(new Animated.Value(0)).current;

    const [editForm, setEditForm] = useState({
        foodName: '', calories: '', protein: '', carbs: '', fats: '',
        mealType: 'snack' as NutritionLog['mealType'],
    });

    useEffect(() => {
        if (!user) loadUser();
    }, []);

    useFocusEffect(useCallback(() => {
        loadLogs();
        // Collapse FAB whenever the tab comes back into focus
        setIsFabExpanded(false);
        Animated.spring(fabAnim, { toValue: 0, useNativeDriver: true, friction: 5, tension: 40 }).start();
    }, [selectedDate]));

    useEffect(() => {
        const getVal = (curr: number, target: number) => target > 0 ? Math.min(curr / target, 1) : 0;
        Animated.parallel([
            Animated.spring(calAnim,  { toValue: getVal(totals.calories, user?.calorieGoal || 0), tension: 20, friction: 8, useNativeDriver: false }),
            Animated.spring(protAnim, { toValue: getVal(totals.protein,  user?.targetProtein  || 0),  tension: 20, friction: 8, useNativeDriver: false }),
            Animated.spring(carbAnim, { toValue: getVal(totals.carbs,    user?.targetCarbs    || 0),  tension: 20, friction: 8, useNativeDriver: false }),
            Animated.spring(fatAnim,  { toValue: getVal(totals.fats,     user?.targetFats     || 0),   tension: 20, friction: 8, useNativeDriver: false }),
        ]).start();
    }, [totals, user]);

    useEffect(() => {
        if (!user || totals.calories === 0) return;
        const goals = [
            { key: 'calories', current: totals.calories, target: user.calorieGoal || 2000, label: 'Calorie Goal' },
            { key: 'protein',  current: totals.protein,  target: user.targetProtein  || 150,  label: 'Protein Goal' },
        ];
        for (const g of goals) {
            if (g.current >= g.target && !celebratedGoalsRef.current.has(g.key)) {
                celebratedGoalsRef.current.add(g.key);
                setCelebration(`🎉 ${g.label} reached!`);
                Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                Animated.sequence([
                    Animated.spring(celebrationAnim, { toValue: 1, tension: 50, friction: 7, useNativeDriver: true }),
                    Animated.delay(2500),
                    Animated.timing(celebrationAnim, { toValue: 0, duration: 300, useNativeDriver: true }),
                ]).start(() => setCelebration(null));
                break;
            }
        }
    }, [totals]);

    const handleEdit = (log: NutritionLog) => {
        setEditingLog(log);
        setEditForm({
            foodName: log.foodName,
            calories: log.calories.toString(),
            protein:  log.protein.toString(),
            carbs:    log.carbs.toString(),
            fats:     log.fats.toString(),
            mealType: log.mealType,
        });
    };

    const handleSaveEdit = async () => {
        if (!editingLog) return;
        try {
            await updateLog({
                ...editingLog,
                foodName: editForm.foodName,
                calories: Number(editForm.calories),
                protein:  Number(editForm.protein),
                carbs:    Number(editForm.carbs),
                fats:     Number(editForm.fats),
                mealType: editForm.mealType,
            });
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            setEditingLog(null);
        } catch (error) {
            console.error("Failed to update log", error);
        }
    };

    const handleDeleteLog = async (log: NutritionLog) => {
        storeDeletedItem(log);
        await deleteLog(log.id);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
        setShowUndo(true);
    };

    const handleUndo = async () => {
        if (lastDeletedItem) {
            await addLog({
                foodName: lastDeletedItem.foodName,
                calories: lastDeletedItem.calories,
                protein:  lastDeletedItem.protein,
                carbs:    lastDeletedItem.carbs,
                fats:     lastDeletedItem.fats,
                mealType: lastDeletedItem.mealType,
            });
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            setShowUndo(false);
            clearLastDeleted();
        }
    };

    const handleExport = async () => {
        const dateStr = format(selectedDate, 'yyyy-MM-dd');
        const sessionSummary = mealSessions
            .map(s => `🍽 ${s.name} (${s.totals.calories} kcal)\n` + s.logs.map(l => `  · ${l.foodName} — ${l.calories} kcal`).join('\n'))
            .join('\n\n');
        const summary = `📅 ${dateStr} Summary\n🔥 ${totals.calories} / ${user?.calorieGoal || 2000} kcal\n🥩 P: ${totals.protein}g | 🍚 C: ${totals.carbs}g | 🧈 F: ${totals.fats}g\n\n${sessionSummary}`;
        try {
            await Share.share({ message: summary });
        } catch (e) {
            console.error("Export failed", e);
        }
    };

    const handleCopyDay = () => {
        const sourceDate = addDays(selectedDate, -1);
        const sourceName = isSameDay(sourceDate, new Date()) ? 'today' : isSameDay(sourceDate, addDays(new Date(), -1)) ? 'yesterday' : format(sourceDate, 'MMM do');
        Alert.alert(
            'Copy Meals',
            `Copy all meals from ${sourceName} to ${isSameDay(selectedDate, new Date()) ? 'today' : format(selectedDate, 'MMM do')}?`,
            [
                { text: 'Cancel', style: 'cancel' },
                {
                    text: 'Copy',
                    onPress: async () => {
                        await copyDay(sourceDate, selectedDate);
                        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                    },
                },
            ]
        );
    };

    const openQuickAdd = async () => {
        const history = await getRecentLogs(10);
        setRecentHistory(history);
        setShowQuickAdd(true);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    };

    const handleQuickLog = async (item: any) => {
        await addLog({
            foodName: item.foodName,
            calories: item.calories,
            protein:  item.protein,
            carbs:    item.carbs,
            fats:     item.fats,
            mealType: item.mealType,
        });
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        setRepeatFlash(item.foodName);
        setShowQuickAdd(false);
        setTimeout(() => setRepeatFlash(null), 1500);
    };

    const toggleFab = () => {
        const expanding = !isFabExpanded;
        if (expanding) {
            Animated.spring(fabAnim, { toValue: 1, useNativeDriver: true, friction: 6, tension: 50 }).start();
        } else {
            Animated.timing(fabAnim, { toValue: 0, duration: 160, useNativeDriver: true }).start();
        }
        setIsFabExpanded(expanding);
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    };

    // Goals shown on screen: 0 means the user has none, so nothing is invented for them
    const calGoal  = user?.calorieGoal   || 0;
    const protGoal = user?.targetProtein || 0;
    const carbGoal = user?.targetCarbs   || 0;
    const fatGoal  = user?.targetFats    || 0;
    const hasCalGoal = calGoal > 0;
    const remaining = Math.max(0, calGoal - totals.calories);
    const isOver    = hasCalGoal && totals.calories > calGoal;

    const listData: ListItem[] = [
        ...mealSessions.map(s => ({ type: 'session' as const, session: s })),
        ...ungroupedLogs.map(l => ({ type: 'ungrouped_item' as const, log: l })),
    ];

    const renderItem = ({ item }: { item: ListItem }) => {
        if (item.type === 'session') {
            return (
                <MealSessionCard
                    session={item.session}
                    onDeleteSession={(id) => deleteMealSession(id)}
                    onRenameSession={(id, name) => renameMealSession(id, name)}
                    onDeleteLog={(logId) => {
                        const log = item.session.logs.find(l => l.id === logId);
                        if (log) handleDeleteLog(log);
                    }}
                    onAddMore={(sessionId, mealType) =>
                        router.push(`/nutrition/add?sessionId=${sessionId}&mealType=${mealType}` as any)
                    }
                    onEditLog={handleEdit}
                />
            );
        }
        if (item.type === 'ungrouped_item') {
            const log = item.log;
            return (
                <TouchableOpacity
                    style={[styles.logItem, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}
                    onPress={() => handleEdit(log)}
                    onLongPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        handleDeleteLog(log);
                    }}
                >
                    <View style={[styles.logDot, { backgroundColor: colors.tint.accentBg }]}>
                        <Ionicons name="nutrition-outline" size={20} color={colors.tint.accentText} />
                    </View>
                    <View style={styles.logLeft}>
                        <Text style={[styles.logName, { color: colors.text.primary }]}>{log.foodName}</Text>
                        <Text style={[styles.logMacros, { color: colors.text.tertiary }]}>
                            P {log.protein}g · C {log.carbs}g · F {log.fats}g
                        </Text>
                    </View>
                    <View style={styles.logRight}>
                        <Text style={[styles.logCal, { color: colors.text.primary }]}>{log.calories}</Text>
                        <Text style={[styles.logCalUnit, { color: colors.text.tertiary }]}>kcal</Text>
                    </View>
                </TouchableOpacity>
            );
        }
        return null;
    };

    const hasAnyFood = logs.length > 0;

    const ListHeader = (
        <>
            {/* ── Date Navigator ── */}
            <View style={styles.dateRow}>
                <View style={[styles.dateNav, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                    <TouchableOpacity
                        style={styles.dateArrow}
                        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setDate(addDays(selectedDate, -1)); }}
                        accessibilityRole="button"
                        accessibilityLabel="Previous day"
                    >
                        <Ionicons name="chevron-back" size={18} color={colors.text.tertiary} />
                    </TouchableOpacity>
                    <Text style={[styles.dateText, { color: colors.text.primary }]} numberOfLines={1}>
                        {isSameDay(selectedDate, new Date())
                            ? 'Today'
                            : isSameDay(selectedDate, addDays(new Date(), -1))
                                ? 'Yesterday'
                                : format(selectedDate, 'MMM do, yyyy')}
                    </Text>
                    <TouchableOpacity
                        style={styles.dateArrow}
                        onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setDate(addDays(selectedDate, 1)); }}
                        accessibilityRole="button"
                        accessibilityLabel="Next day"
                    >
                        <Ionicons name="chevron-forward" size={18} color={colors.text.tertiary} />
                    </TouchableOpacity>
                </View>
                <TouchableOpacity
                    onPress={handleCopyDay}
                    style={[styles.copyBtn, { backgroundColor: colors.tint.accentBg }]}
                    accessibilityRole="button"
                    accessibilityLabel="Copy meals from the previous day"
                >
                    <Ionicons name="copy-outline" size={16} color={colors.tint.accentText} />
                    <Text style={[styles.copyBtnText, { color: colors.tint.accentText }]}>Copy prev</Text>
                </TouchableOpacity>
            </View>

            {/* ── Calorie ring ── */}
            <View style={[styles.calCard, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                <View style={[styles.calBlob, { backgroundColor: colors.tint.accentBg }]} />
                <View style={styles.ring}>
                    <Svg width={RING_SIZE} height={RING_SIZE} style={styles.ringSvg}>
                        <Circle
                            cx={RING_SIZE / 2}
                            cy={RING_SIZE / 2}
                            r={RING_RADIUS}
                            fill="none"
                            stroke={colors.border.primary}
                            strokeWidth={RING_STROKE}
                        />
                        {/* A rounded cap would still draw a dot at zero, so skip the arc then */}
                        {hasCalGoal && totals.calories > 0 && (
                            <AnimatedCircle
                                cx={RING_SIZE / 2}
                                cy={RING_SIZE / 2}
                                r={RING_RADIUS}
                                fill="none"
                                stroke={isOver ? colors.accent.error : colors.nutrition.calories}
                                strokeWidth={RING_STROKE}
                                strokeLinecap="round"
                                strokeDasharray={[RING_LENGTH, RING_LENGTH]}
                                strokeDashoffset={calAnim.interpolate({
                                    inputRange: [0, 1],
                                    outputRange: [RING_LENGTH, 0],
                                    extrapolate: 'clamp',
                                })}
                            />
                        )}
                    </Svg>
                    <View style={styles.ringCenter}>
                        <Text
                            style={[styles.calNumber, { color: colors.text.primary }]}
                            numberOfLines={1}
                            adjustsFontSizeToFit
                        >
                            {totals.calories.toLocaleString()}
                        </Text>
                        <Text style={[styles.calUnit, { color: colors.text.tertiary }]}>kcal eaten</Text>
                    </View>
                </View>
                <View style={styles.calInfo}>
                    <Text style={[styles.calGoalLabel, { color: colors.text.tertiary }]}>Daily goal</Text>
                    <Text style={[styles.calGoalValue, { color: colors.text.primary }]}>
                        {hasCalGoal ? calGoal.toLocaleString() : user ? 'Not set' : '–'}
                    </Text>
                    {hasCalGoal && (
                        <Text style={[styles.remainingText, { color: isOver ? colors.tint.redText : colors.tint.accentText }]}>
                            {isOver
                                ? `${(totals.calories - calGoal).toLocaleString()} kcal over`
                                : `${remaining.toLocaleString()} kcal left`}
                        </Text>
                    )}
                </View>
            </View>

            {/* ── Macro cards ── */}
            <View style={styles.macroRow}>
                <MacroCard label="Protein" current={totals.protein} goal={protGoal} anim={protAnim} color={colors.nutrition.protein} colors={colors} />
                <MacroCard label="Carbs" current={totals.carbs} goal={carbGoal} anim={carbAnim} color={colors.nutrition.carbs} colors={colors} />
                <MacroCard label="Fats" current={totals.fats} goal={fatGoal} anim={fatAnim} color={colors.nutrition.fats} colors={colors} />
            </View>

            {repeatFlash && (
                <View style={[styles.flashBanner, { backgroundColor: colors.tint.accentBg }]}>
                    <Ionicons name="checkmark-circle" size={18} color={colors.tint.accentText} />
                    <Text style={[styles.flashText, { color: colors.tint.accentText }]}>
                        {repeatFlash} added again!
                    </Text>
                </View>
            )}

            {hasAnyFood && (
                <View style={{ marginHorizontal: -20 }}>
                    <ContextualTipBanner
                        tipKey="nutrition_meal_sessions"
                        message="Long-press any meal card to rename or save it as a template"
                        icon="restaurant-outline"
                    />
                </View>
            )}

            {/* Section label */}
            {hasAnyFood && (
                <View style={styles.sectionRow}>
                    <Text style={[styles.sectionTitle, { color: colors.text.primary }]}>Meals</Text>
                    <Text style={[styles.sectionLabel, { color: colors.text.tertiary }]}>
                        {mealSessions.length > 0
                            ? `${mealSessions.length} meal${mealSessions.length > 1 ? 's' : ''} · ${logs.length} item${logs.length > 1 ? 's' : ''}`
                            : `${logs.length} item${logs.length > 1 ? 's' : ''} logged`}
                    </Text>
                </View>
            )}

            {ungroupedLogs.length > 0 && mealSessions.length > 0 && (
                <Text style={[styles.ungroupedLabel, { color: colors.text.tertiary }]}>
                    Individual items
                </Text>
            )}
        </>
    );

    return (
        <View style={[styles.container, { backgroundColor: colors.background.primary, paddingTop: contentTop }]}>
            {/* Header */}
            <View style={styles.header}>
                <Text style={[styles.title, { color: colors.text.primary }]}>Food</Text>
                <View style={styles.headerActions}>
                    <TouchableOpacity
                        onPress={handleExport}
                        style={[styles.headerBtn, { backgroundColor: colors.background.elevated }]}
                        accessibilityRole="button"
                        accessibilityLabel="Share day summary"
                    >
                        <Ionicons name="share-outline" size={20} color={colors.tint.accentText} />
                    </TouchableOpacity>
                    <TouchableOpacity
                        onPress={toggleFab}
                        style={[styles.headerBtn, { backgroundColor: colors.accent.primary }]}
                        activeOpacity={0.9}
                        accessibilityRole="button"
                        accessibilityLabel="Add food"
                        accessibilityState={{ expanded: isFabExpanded }}
                    >
                        <AnimatedView style={{ transform: [{ rotate: fabAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '45deg'] }) }] }}>
                            <Ionicons name="add" size={26} color={colors.text.inverse} />
                        </AnimatedView>
                    </TouchableOpacity>
                </View>
            </View>

            <FlatList
                data={listData}
                keyExtractor={(item) =>
                    item.type === 'session'
                        ? `session-${item.session.id}`
                        : `ungrouped-${item.log.id}`
                }
                renderItem={renderItem}
                contentContainerStyle={styles.listContent}
                showsVerticalScrollIndicator={false}
                initialNumToRender={6}
                maxToRenderPerBatch={6}
                windowSize={5}
                removeClippedSubviews={true}
                ListHeaderComponent={ListHeader}
                ListEmptyComponent={
                    <View style={styles.emptyState}>
                        <View style={[styles.emptyIcon, { backgroundColor: colors.tint.orangeBg }]}>
                            <Ionicons name="restaurant-outline" size={28} color={colors.tint.orangeText} />
                        </View>
                        <Text style={[styles.emptyTitle, { color: colors.text.primary }]}>Nothing logged yet</Text>
                        <Text style={[styles.emptySubtitle, { color: colors.text.tertiary }]}>
                            Log a meal and it will show up here
                        </Text>
                        <TouchableOpacity
                            style={[styles.emptyBtn, { backgroundColor: colors.accent.primary }]}
                            onPress={() => router.push('/nutrition/add')}
                        >
                            <Ionicons name="add" size={20} color={colors.text.inverse} />
                            <Text style={[styles.emptyBtnText, { color: colors.text.inverse }]}>Log a meal</Text>
                        </TouchableOpacity>
                    </View>
                }
            />

            {/* Add menu: drops down from the header "+" button */}
            <AnimatedView
                pointerEvents={isFabExpanded ? 'auto' : 'none'}
                accessibilityElementsHidden={!isFabExpanded}
                importantForAccessibility={isFabExpanded ? 'auto' : 'no-hide-descendants'}
                style={[styles.addMenu, {
                    top: contentTop + 60,
                    backgroundColor: colors.background.elevated,
                    borderColor: colors.border.primary,
                    opacity: fabAnim,
                    transform: [
                        { translateY: fabAnim.interpolate({ inputRange: [0, 1], outputRange: [-12, 0] }) },
                        { scale: fabAnim.interpolate({ inputRange: [0, 1], outputRange: [0.94, 1] }) },
                    ],
                }]}
            >
                <TouchableOpacity
                    style={styles.addMenuRow}
                    onPress={() => { toggleFab(); router.push('/nutrition/add'); }}
                    accessibilityRole="button"
                >
                    <Ionicons name="search" size={20} color={colors.tint.accentText} />
                    <Text style={[styles.addMenuLabel, { color: colors.text.primary }]}>Search & new</Text>
                </TouchableOpacity>
                <View style={[styles.addMenuDivider, { backgroundColor: colors.border.primary }]} />
                <TouchableOpacity
                    style={styles.addMenuRow}
                    onPress={() => { toggleFab(); router.push({ pathname: '/nutrition/add', params: { source: 'saved' } }); }}
                    accessibilityRole="button"
                >
                    <Ionicons name="restaurant-outline" size={20} color={colors.tint.accentText} />
                    <Text style={[styles.addMenuLabel, { color: colors.text.primary }]}>My meals</Text>
                </TouchableOpacity>
                <View style={[styles.addMenuDivider, { backgroundColor: colors.border.primary }]} />
                <TouchableOpacity
                    style={styles.addMenuRow}
                    onPress={() => { toggleFab(); openQuickAdd(); }}
                    accessibilityRole="button"
                >
                    <Ionicons name="time-outline" size={20} color={colors.tint.accentText} />
                    <Text style={[styles.addMenuLabel, { color: colors.text.primary }]}>Quick add</Text>
                </TouchableOpacity>
            </AnimatedView>

            <UndoToast
                visible={showUndo}
                message="Item deleted"
                onUndo={handleUndo}
                onDismiss={() => setShowUndo(false)}
            />

            {celebration && (
                <Animated.View style={[
                    styles.celebrationToast,
                    {
                        backgroundColor: colors.accent.primary,
                        opacity: celebrationAnim,
                        transform: [{ translateY: celebrationAnim.interpolate({ inputRange: [0, 1], outputRange: [-20, 0] }) }],
                    },
                ]}>
                    <Text style={[styles.celebrationText, { color: colors.text.inverse }]}>{celebration}</Text>
                </Animated.View>
            )}

            {/* Quick Add Modal */}
            <Modal visible={showQuickAdd} animationType="slide" transparent onRequestClose={() => setShowQuickAdd(false)}>
                <View style={styles.modalOverlay}>
                    <View style={[styles.modalContent, { backgroundColor: colors.background.primary, height: '60%' }]}>
                        <View style={[styles.modalHeader, { borderBottomColor: colors.border.secondary }]}>
                            <Text style={[styles.modalTitle, { color: colors.text.primary }]}>Quick add</Text>
                            <TouchableOpacity
                                onPress={() => setShowQuickAdd(false)}
                                style={[styles.closeBtn, { backgroundColor: colors.background.elevated }]}
                                accessibilityRole="button"
                                accessibilityLabel="Close"
                            >
                                <Ionicons name="close" size={20} color={colors.text.primary} />
                            </TouchableOpacity>
                        </View>
                        <FlatList
                            data={recentHistory}
                            keyExtractor={(item, index) => index.toString()}
                            contentContainerStyle={{ padding: 20 }}
                            renderItem={({ item }) => (
                                <TouchableOpacity
                                    style={[styles.quickItem, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}
                                    onPress={() => handleQuickLog(item)}
                                >
                                    <View style={{ flex: 1 }}>
                                        <Text style={[styles.quickName, { color: colors.text.primary }]}>{item.foodName}</Text>
                                        <Text style={[styles.quickMacros, { color: colors.text.tertiary }]}>{item.calories} kcal · P:{item.protein}g</Text>
                                    </View>
                                    <Ionicons name="add-circle" size={24} color={colors.accent.primary} />
                                </TouchableOpacity>
                            )}
                            ListHeaderComponent={
                                <TouchableOpacity
                                    style={[styles.searchNewBtn, { backgroundColor: colors.tint.accentBg }]}
                                    onPress={() => { setShowQuickAdd(false); router.push('/nutrition/add'); }}
                                >
                                    <Ionicons name="search" size={20} color={colors.tint.accentText} />
                                    <Text style={[styles.searchNewText, { color: colors.tint.accentText }]}>Search or add new food</Text>
                                </TouchableOpacity>
                            }
                            ListFooterComponent={<View style={{ height: 40 }} />}
                            ListEmptyComponent={
                                <Text style={{ textAlign: 'center', color: colors.text.tertiary, marginTop: 40 }}>
                                    No recent items found
                                </Text>
                            }
                        />
                    </View>
                </View>
            </Modal>

            {/* Edit Log Modal */}
            <Modal visible={!!editingLog} animationType="slide" transparent onRequestClose={() => setEditingLog(null)}>
                <KeyboardAvoider style={styles.modalOverlay}>
                    <View style={[styles.modalContent, { backgroundColor: colors.background.primary, paddingBottom: bottomSpace }]}>
                        <View style={[styles.modalHeader, { borderBottomColor: colors.border.secondary }]}>
                            <Text style={[styles.modalTitle, { color: colors.text.primary }]}>Edit item</Text>
                            <TouchableOpacity
                                onPress={() => setEditingLog(null)}
                                style={[styles.closeBtn, { backgroundColor: colors.background.elevated }]}
                                accessibilityRole="button"
                                accessibilityLabel="Close"
                            >
                                <Ionicons name="close" size={20} color={colors.text.primary} />
                            </TouchableOpacity>
                        </View>
                        <View style={styles.modalBody}>
                            <Text style={[styles.inputLabel, { color: colors.text.secondary }]}>Food name</Text>
                            <TextInput
                                style={[styles.input, { backgroundColor: colors.background.elevated, color: colors.text.primary, borderColor: colors.border.primary }]}
                                value={editForm.foodName}
                                onChangeText={(t) => setEditForm(prev => ({ ...prev, foodName: t }))}
                            />
                            <View style={styles.row}>
                                <View style={styles.col}>
                                    <Text style={[styles.inputLabel, { color: colors.text.secondary }]}>Calories</Text>
                                    <TextInput
                                        style={[styles.input, { backgroundColor: colors.background.elevated, color: colors.text.primary, borderColor: colors.border.primary }]}
                                        value={editForm.calories}
                                        keyboardType="numeric"
                                        onChangeText={(t) => setEditForm(prev => ({ ...prev, calories: t }))}
                                    />
                                </View>
                                <View style={styles.col}>
                                    <Text style={[styles.inputLabel, { color: colors.text.secondary }]}>Protein (g)</Text>
                                    <TextInput
                                        style={[styles.input, { backgroundColor: colors.background.elevated, color: colors.text.primary, borderColor: colors.border.primary }]}
                                        value={editForm.protein}
                                        keyboardType="numeric"
                                        onChangeText={(t) => setEditForm(prev => ({ ...prev, protein: t }))}
                                    />
                                </View>
                            </View>
                            <View style={styles.row}>
                                <View style={styles.col}>
                                    <Text style={[styles.inputLabel, { color: colors.text.secondary }]}>Carbs (g)</Text>
                                    <TextInput
                                        style={[styles.input, { backgroundColor: colors.background.elevated, color: colors.text.primary, borderColor: colors.border.primary }]}
                                        value={editForm.carbs}
                                        keyboardType="numeric"
                                        onChangeText={(t) => setEditForm(prev => ({ ...prev, carbs: t }))}
                                    />
                                </View>
                                <View style={styles.col}>
                                    <Text style={[styles.inputLabel, { color: colors.text.secondary }]}>Fats (g)</Text>
                                    <TextInput
                                        style={[styles.input, { backgroundColor: colors.background.elevated, color: colors.text.primary, borderColor: colors.border.primary }]}
                                        value={editForm.fats}
                                        keyboardType="numeric"
                                        onChangeText={(t) => setEditForm(prev => ({ ...prev, fats: t }))}
                                    />
                                </View>
                            </View>
                            <TouchableOpacity style={[styles.saveBtn, { backgroundColor: colors.accent.primary }]} onPress={handleSaveEdit}>
                                <Text style={[styles.saveBtnText, { color: colors.text.inverse }]}>Save changes</Text>
                            </TouchableOpacity>
                        </View>
                    </View>
                </KeyboardAvoider>
            </Modal>
        </View>
    );
}

// ── Sub-component: macro card ──
function MacroCard({
    label, current, goal, anim, color, colors,
}: {
    label: string; current: number; goal: number;
    anim: Animated.Value; color: string; colors: any;
}) {
    const pct = goal > 0 ? Math.round(Math.min((current / goal) * 100, 100)) : 0;
    return (
        <View style={[macroStyles.card, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
            <View style={macroStyles.labelRow}>
                <Text style={[macroStyles.label, { color }]}>{label}</Text>
                {goal > 0 && (
                    <Text style={[macroStyles.pct, { color: pct >= 100 ? color : colors.text.tertiary }]}>{pct}%</Text>
                )}
            </View>
            <Text
                style={[macroStyles.current, { color: colors.text.primary }]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.6}
            >
                {formatGrams(current)}
                <Text style={[macroStyles.goal, { color: colors.text.tertiary }]}>
                    {goal > 0 ? ` / ${goal}g` : 'g'}
                </Text>
            </Text>
            <View style={[macroStyles.track, { backgroundColor: colors.border.primary }]}>
                <AnimatedView style={[macroStyles.fill, {
                    width: anim.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'], extrapolate: 'clamp' }),
                    backgroundColor: color,
                }]} />
            </View>
        </View>
    );
}

const macroStyles = StyleSheet.create({
    card: { flex: 1, borderWidth: 1, borderRadius: 22, padding: 12 },
    labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
    label: { fontSize: 12, fontWeight: '600' },
    pct: { fontSize: 11, fontWeight: '600' },
    current: { fontFamily: fonts.heading, fontSize: 20, lineHeight: 24, marginTop: 2, marginBottom: 8 },
    goal: { fontFamily: fonts.headingMedium, fontSize: 12 },
    track: { height: 6, borderRadius: 3, overflow: 'hidden' },
    fill: { height: '100%', borderRadius: 3 },
});

const styles = StyleSheet.create({
    container: { flex: 1 },

    header: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        paddingHorizontal: 20, marginTop: 8, marginBottom: 14,
    },
    title: { fontFamily: fonts.heading, fontSize: 30, lineHeight: 36 },
    headerActions: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    headerBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },

    // Bottom padding leaves room for the undo toast below the last item
    listContent: { paddingHorizontal: 20, paddingBottom: 96 },

    // Date
    dateRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
    dateNav: { flex: 1, flexDirection: 'row', alignItems: 'center', borderRadius: 999, borderWidth: 1 },
    dateArrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
    dateText: { flex: 1, fontSize: 14, fontWeight: '600', textAlign: 'center' },
    copyBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 46, paddingHorizontal: 14, borderRadius: 999 },
    copyBtnText: { fontSize: 13, fontWeight: '700' },

    // Calorie card
    calCard: {
        flexDirection: 'row', alignItems: 'center', gap: 18,
        borderRadius: 26, borderWidth: 1, padding: 18, marginBottom: 14, overflow: 'hidden',
    },
    calBlob: { position: 'absolute', top: -50, right: -50, width: 160, height: 160, borderRadius: 80 },
    ring: { width: RING_SIZE, height: RING_SIZE },
    ringSvg: { transform: [{ rotate: '-90deg' }] },
    ringCenter: {
        ...StyleSheet.absoluteFillObject,
        alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18,
    },
    calNumber: { fontFamily: fonts.heading, fontSize: 28, lineHeight: 32 },
    calUnit: { fontSize: 12 },
    calInfo: { flex: 1 },
    calGoalLabel: { fontSize: 13 },
    calGoalValue: { fontFamily: fonts.heading, fontSize: 26, lineHeight: 32 },
    remainingText: { fontSize: 14, fontWeight: '600', marginTop: 4 },

    macroRow: { flexDirection: 'row', gap: 10, marginBottom: 14 },

    flashBanner: {
        flexDirection: 'row', alignItems: 'center', gap: 8,
        paddingVertical: 12, paddingHorizontal: 16, borderRadius: 16, marginBottom: 12,
    },
    flashText: { flex: 1, fontSize: 13, fontWeight: '600' },

    sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4, marginBottom: 12 },
    sectionTitle: { fontFamily: fonts.heading, fontSize: 18 },
    sectionLabel: { fontSize: 13, fontWeight: '500' },
    ungroupedLabel: { fontSize: 13, fontWeight: '600', marginBottom: 8 },

    // Ungrouped log item
    logItem: {
        flexDirection: 'row', alignItems: 'center', padding: 14,
        borderRadius: 22, marginBottom: 12, borderWidth: 1, gap: 12,
    },
    logDot: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
    logLeft: { flex: 1 },
    logName: { fontSize: 15, fontWeight: '600' },
    logMacros: { fontSize: 12, marginTop: 3 },
    logRight: { alignItems: 'flex-end' },
    logCal: { fontFamily: fonts.heading, fontSize: 18 },
    logCalUnit: { fontSize: 11 },

    // Empty state
    emptyState: { alignItems: 'center', paddingVertical: 28, gap: 8 },
    emptyIcon: { width: 64, height: 64, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
    emptyTitle: { fontFamily: fonts.heading, fontSize: 18 },
    emptySubtitle: { fontSize: 14, textAlign: 'center', paddingHorizontal: 24, lineHeight: 20 },
    emptyBtn: {
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6,
        height: 50, paddingHorizontal: 24, borderRadius: 999, marginTop: 10,
    },
    emptyBtnText: { fontSize: 15, fontWeight: '700' },

    // Add menu
    addMenu: { position: 'absolute', right: 20, width: 200, borderRadius: 22, borderWidth: 1, overflow: 'hidden' },
    addMenuRow: { flexDirection: 'row', alignItems: 'center', gap: 12, height: 52, paddingHorizontal: 16 },
    addMenuLabel: { fontSize: 15, fontWeight: '600' },
    addMenuDivider: { height: 1 },

    celebrationToast: {
        position: 'absolute', top: 100, alignSelf: 'center',
        paddingVertical: 12, paddingHorizontal: 24, borderRadius: 999,
    },
    celebrationText: { fontSize: 16, fontWeight: '700' },

    // Modals
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
    modalContent: { borderTopLeftRadius: 28, borderTopRightRadius: 28, maxHeight: '80%' },
    modalHeader: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        paddingHorizontal: 20, paddingVertical: 16, borderBottomWidth: 1,
    },
    modalTitle: { fontFamily: fonts.heading, fontSize: 20 },
    closeBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
    modalBody: { padding: 20 },
    inputLabel: { fontSize: 13, marginBottom: 6, fontWeight: '600' },
    input: { height: 50, borderRadius: 16, borderWidth: 1, paddingHorizontal: 16, marginBottom: 14, fontSize: 16 },
    row: { flexDirection: 'row', gap: 12 },
    col: { flex: 1 },
    saveBtn: { height: 52, borderRadius: 999, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
    saveBtnText: { fontSize: 16, fontWeight: '700' },

    quickItem: { flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 20, marginBottom: 10, borderWidth: 1 },
    quickName: { fontSize: 15, fontWeight: '600' },
    quickMacros: { fontSize: 12, marginTop: 2 },
    searchNewBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, height: 50, borderRadius: 999, marginBottom: 20 },
    searchNewText: { fontSize: 15, fontWeight: '700' },
});
