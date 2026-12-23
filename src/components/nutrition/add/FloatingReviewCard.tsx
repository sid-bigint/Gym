import React, { useEffect, useRef, useState } from 'react';
import {
    Animated,
    Keyboard,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../../store/useTheme';
import { fonts } from '../../../constants/theme';
import * as Haptics from 'expo-haptics';

interface FloatingReviewCardProps {
    items: any[];
    defaultSessionName?: string;
    onFinish: (sessionName: string) => void;
    onSaveTemplate: () => void;
    onRemoveItem: (index: number) => void;
    /** Reports the compact card's height so the screen can pad its lists. */
    onCompactHeight?: (height: number) => void;
}

export const FloatingReviewCard: React.FC<FloatingReviewCardProps> = ({
    items,
    defaultSessionName = '',
    onFinish,
    onSaveTemplate,
    onRemoveItem,
    onCompactHeight,
}) => {
    const { colors } = useTheme();
    const [expanded, setExpanded] = useState(false);
    const [mealName, setMealName] = useState(defaultSessionName);
    const bottomAnim = useRef(new Animated.Value(32)).current;

    // Animate the compact card above the keyboard when it appears
    useEffect(() => {
        const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
        const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

        const onShow = (e: any) => {
            if (expanded) return;
            Animated.spring(bottomAnim, {
                toValue: e.endCoordinates.height + 12,
                useNativeDriver: false,
                friction: 9,
                tension: 60,
            }).start();
        };
        const onHide = () => {
            Animated.spring(bottomAnim, {
                toValue: 32,
                useNativeDriver: false,
                friction: 9,
                tension: 60,
            }).start();
        };

        const showSub = Keyboard.addListener(showEvent, onShow);
        const hideSub = Keyboard.addListener(hideEvent, onHide);
        return () => { showSub.remove(); hideSub.remove(); };
    }, [expanded]);

    const totals = items.reduce(
        (acc, item) => ({
            calories: acc.calories + item.calories,
            protein: acc.protein + item.protein,
            carbs: acc.carbs + item.carbs,
            fats: acc.fats + item.fats,
        }),
        { calories: 0, protein: 0, carbs: 0, fats: 0 }
    );

    // Added decimals leave noise like 20.400000000000002
    (Object.keys(totals) as (keyof typeof totals)[]).forEach(k => { totals[k] = Math.round(totals[k] * 10) / 10; });

    const toggleExpanded = () => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        setExpanded(v => !v);
    };

    const handleFinish = () => {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        onFinish(mealName.trim());
    };

    if (items.length === 0) return null;

    const macroLine = (
        <Text style={styles.macroText}>
            <Text style={{ color: colors.nutrition.protein }}>P {totals.protein}g</Text>
            <Text style={{ color: colors.nutrition.carbs }}>{'   '}C {totals.carbs}g</Text>
            <Text style={{ color: colors.nutrition.fats }}>{'   '}F {totals.fats}g</Text>
        </Text>
    );

    const logButton = (
        <TouchableOpacity style={[styles.doneBtn, { backgroundColor: colors.accent.primary }]} onPress={handleFinish}>
            <Text style={[styles.doneBtnText, { color: colors.text.inverse }]} numberOfLines={1}>
                {mealName.trim() ? `Log "${mealName.trim()}"` : 'Log items'}
            </Text>
            <Ionicons name="checkmark" size={20} color={colors.text.inverse} />
        </TouchableOpacity>
    );

    // ── Expanded sheet ──────────────────────────────────────────────
    if (expanded) {
        return (
            <View style={styles.expandedWrapper}>
                <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={toggleExpanded} />
                <View style={[styles.container, styles.expandedContainer, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                    <View style={styles.expandedHeader}>
                        <Text style={[styles.expandedTitle, { color: colors.text.primary }]}>Review meal</Text>
                        <TouchableOpacity
                            onPress={toggleExpanded}
                            style={[styles.iconBtn, { backgroundColor: colors.background.elevated }]}
                            accessibilityLabel="Collapse review"
                        >
                            <Ionicons name="chevron-down" size={22} color={colors.text.secondary} />
                        </TouchableOpacity>
                    </View>

                    <View style={[styles.nameField, { backgroundColor: colors.background.elevated, borderColor: colors.border.primary }]}>
                        <Ionicons name="restaurant-outline" size={18} color={colors.tint.accentText} />
                        <TextInput
                            value={mealName}
                            onChangeText={setMealName}
                            placeholder="Meal name (e.g. Lunch)"
                            placeholderTextColor={colors.text.tertiary}
                            style={[styles.nameInput, { color: colors.text.primary }]}
                            returnKeyType="done"
                        />
                    </View>

                    <ScrollView style={styles.itemList} showsVerticalScrollIndicator={false}>
                        {items.map((item, idx) => (
                            <View key={idx} style={[styles.itemRow, { borderBottomColor: colors.border.primary }]}>
                                <View style={{ flex: 1 }}>
                                    <Text style={[styles.itemName, { color: colors.text.primary }]}>{item.foodName}</Text>
                                    <Text style={[styles.itemSub, { color: colors.text.tertiary }]}>
                                        {item.amountLabel ?? `${item.quantity}${item.unit}`} · {item.calories} kcal
                                    </Text>
                                </View>
                                <TouchableOpacity
                                    onPress={() => onRemoveItem(idx)}
                                    style={[styles.iconBtn, { backgroundColor: colors.tint.redBg }]}
                                    accessibilityLabel={`Remove ${item.foodName}`}
                                >
                                    <Ionicons name="trash-outline" size={18} color={colors.tint.redText} />
                                </TouchableOpacity>
                            </View>
                        ))}

                        <View style={styles.summaryBox}>
                            <Text style={[styles.totalLabel, { color: colors.text.tertiary }]}>Total energy</Text>
                            <Text style={[styles.totalVal, { color: colors.text.primary }]}>
                                {totals.calories} kcal
                            </Text>
                            {macroLine}
                        </View>

                        <TouchableOpacity
                            style={[styles.templateBtn, { backgroundColor: colors.tint.accentBg }]}
                            onPress={onSaveTemplate}
                        >
                            <Ionicons name="star-outline" size={18} color={colors.tint.accentText} />
                            <Text style={[styles.templateText, { color: colors.tint.accentText }]}>Save as template</Text>
                        </TouchableOpacity>
                    </ScrollView>

                    {logButton}
                </View>
            </View>
        );
    }

    // ── Compact card (floats above keyboard) ────────────────────────
    return (
        <Animated.View
            style={[styles.wrapper, { bottom: bottomAnim }]}
            onLayout={e => onCompactHeight?.(e.nativeEvent.layout.height)}
        >
            <View style={[styles.container, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                <View style={styles.compactRow}>
                    <View style={[styles.badge, { backgroundColor: colors.tint.accentBg }]}>
                        <Text style={[styles.badgeText, { color: colors.tint.accentText }]}>{items.length}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.compactText, { color: colors.text.primary }]}>
                            {totals.calories} kcal
                        </Text>
                        {macroLine}
                    </View>
                    <TouchableOpacity
                        style={[styles.viewBtn, { backgroundColor: colors.background.elevated }]}
                        onPress={toggleExpanded}
                    >
                        <Text style={[styles.viewBtnText, { color: colors.tint.accentText }]}>Review</Text>
                    </TouchableOpacity>
                </View>

                {/* Inline meal name input */}
                <View style={[styles.compactNameRow, { backgroundColor: colors.background.elevated, borderColor: colors.border.primary }]}>
                    <Ionicons name="restaurant-outline" size={16} color={colors.tint.accentText} />
                    <TextInput
                        value={mealName}
                        onChangeText={setMealName}
                        placeholder="Name this meal…"
                        placeholderTextColor={colors.text.tertiary}
                        style={[styles.compactNameInput, { color: colors.text.primary }]}
                        returnKeyType="done"
                    />
                </View>

                {logButton}
            </View>
        </Animated.View>
    );
};

const styles = StyleSheet.create({
    wrapper: {
        position: 'absolute',
        left: 16,
        right: 16,
        zIndex: 100,
    },
    expandedWrapper: {
        position: 'absolute',
        bottom: 0, left: 0, right: 0, top: 0,
        justifyContent: 'flex-end',
        zIndex: 100,
    },
    backdrop: {
        ...StyleSheet.absoluteFillObject,
        backgroundColor: 'rgba(0,0,0,0.6)',
    },
    container: {
        borderRadius: 26,
        borderWidth: 1,
        padding: 14,
    },
    expandedContainer: {
        borderRadius: 0,
        borderTopLeftRadius: 28,
        borderTopRightRadius: 28,
        padding: 20,
        paddingBottom: 32,
        maxHeight: '85%',
    },
    expandedHeader: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 14,
    },
    expandedTitle: {
        fontFamily: fonts.heading,
        fontSize: 20,
        lineHeight: 26,
    },
    iconBtn: {
        width: 44,
        height: 44,
        borderRadius: 22,
        alignItems: 'center',
        justifyContent: 'center',
    },
    nameField: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        height: 50,
        borderRadius: 16,
        borderWidth: 1,
        paddingHorizontal: 14,
        marginBottom: 8,
    },
    nameInput: {
        flex: 1,
        height: '100%',
        paddingVertical: 0,
        fontSize: 15,
        fontWeight: '600',
    },
    compactNameRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        height: 44,
        borderRadius: 16,
        borderWidth: 1,
        paddingHorizontal: 14,
        marginVertical: 10,
    },
    compactNameInput: {
        flex: 1,
        height: '100%',
        paddingVertical: 0,
        fontSize: 14,
        fontWeight: '600',
    },
    compactRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    badge: {
        minWidth: 44,
        height: 44,
        paddingHorizontal: 8,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    badgeText: { fontFamily: fonts.heading, fontSize: 18 },
    compactText: { fontFamily: fonts.heading, fontSize: 18, lineHeight: 24 },
    viewBtn: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderRadius: 22 },
    viewBtnText: { fontSize: 14, fontWeight: '700' },
    itemList: { maxHeight: 360, marginBottom: 14 },
    itemRow: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingVertical: 10,
        borderBottomWidth: 1,
        gap: 10,
    },
    itemName: { fontSize: 15, fontWeight: '600' },
    itemSub: { fontSize: 12, marginTop: 2 },
    summaryBox: { marginVertical: 16, alignItems: 'center' },
    totalLabel: { fontSize: 13 },
    totalVal: { fontFamily: fonts.heading, fontSize: 28, lineHeight: 34 },
    macroText: { fontSize: 12, fontWeight: '600' },
    templateBtn: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 8,
        height: 48,
        borderRadius: 24,
    },
    templateText: { fontSize: 14, fontWeight: '700' },
    doneBtn: {
        height: 50,
        borderRadius: 25,
        paddingHorizontal: 18,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 10,
    },
    doneBtnText: { flexShrink: 1, fontSize: 16, fontWeight: '700' },
});
