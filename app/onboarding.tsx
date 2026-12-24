import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
    View, Text, TextInput, ScrollView, StyleSheet,
    Platform, TouchableOpacity, Dimensions, Animated, Keyboard
} from 'react-native';
import { KeyboardAvoider } from '../src/components/KeyboardAvoider';
import { useBottomSpace } from '../src/hooks/useBottomSpace';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import * as Notifications from 'expo-notifications';
import { useUserStore } from '../src/store/useUserStore';
import { useAuthStore } from '../src/store/useAuthStore';
import { useTheme } from '../src/store/useTheme';
import { borderRadius, fonts, getThemeColors } from '../src/constants/theme';
import { ActivityLevel, FitnessGoal, UserProfile } from '../src/types';

const { width } = Dimensions.get('window');
const PAGE_PADDING = 20;
const ITEM_WIDTH = 80; // One value in the scroll picker

// Helper function to calculate targets locally
function calculateUserTargets(profile: Partial<UserProfile>): Partial<UserProfile> {
    const { age = 25, gender = 'male', height = 175, weight = 70, activityLevel = 'moderate', goal = 'maintain' } = profile;

    // Mifflin-St Jeor BMR
    let bmr = (10 * weight) + (6.25 * height) - (5 * age);
    bmr = gender === 'male' ? bmr + 5 : bmr - 161;

    // Activity multipliers
    const multipliers: Record<ActivityLevel, number> = {
        sedentary: 1.2,
        light: 1.375,
        moderate: 1.55,
        active: 1.725,
        very_active: 1.9,
    };

    const tdee = Math.round(bmr * (multipliers[activityLevel] || 1.55));

    // Goal adjustments
    let calorieGoal = tdee;
    if (goal === 'cut') calorieGoal = Math.round(tdee * 0.85); // 15% deficit
    if (goal === 'bulk') calorieGoal = Math.round(tdee * 1.10); // 10% surplus

    // Macro calculation (0.9g protein per lb, 25% fat, rest carbs)
    const weightInLbs = weight * 2.20462;

    // Safety caps
    let targetProtein = Math.round(weightInLbs * 0.9);
    const maxProtein = Math.floor((calorieGoal * 0.4) / 4);
    targetProtein = Math.min(targetProtein, maxProtein);
    targetProtein = Math.max(targetProtein, 50);

    let targetFats = Math.round((calorieGoal * 0.25) / 9);
    targetFats = Math.max(targetFats, 30);
    
    let targetCarbs = Math.round((calorieGoal - (targetProtein * 4) - (targetFats * 9)) / 4);
    targetCarbs = Math.max(targetCarbs, 50);

    return {
        ...profile,
        calorieGoal,
        targetProtein,
        targetCarbs,
        targetFats,
    };
}

const ScrollPicker = ({ value, onChange, min, max, unit, step = 1 }: { value: string, onChange: (val: string) => void, min: number, max: number, unit?: string, step?: number }) => {
    const { colors } = useTheme();
    const s = useMemo(() => createStyles(colors), [colors]);
    const items: number[] = [];
    for(let i=min; i<=max; i+=step) {
        items.push(Number(i.toFixed(1)));
    }
    const padding = (width - PAGE_PADDING * 2 - ITEM_WIDTH) / 2;

    const numericValue = Number(value) || min;
    let initialIndex = 0;
    let minDiff = Infinity;
    items.forEach((item, idx) => {
        const diff = Math.abs(item - numericValue);
        if (diff < minDiff) {
            minDiff = diff;
            initialIndex = idx;
        }
    });
    
    return (
        <View style={s.picker}>
            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                snapToInterval={ITEM_WIDTH}
                decelerationRate="fast"
                contentContainerStyle={{ paddingHorizontal: padding }}
                contentOffset={{ x: initialIndex > 0 ? initialIndex * ITEM_WIDTH : 0, y: 0 }}
                onMomentumScrollEnd={(e) => {
                    const index = Math.round(e.nativeEvent.contentOffset.x / ITEM_WIDTH);
                    if (items[index] !== undefined) {
                        onChange(items[index].toString());
                    }
                }}
            >
                {items.map((val) => (
                    <View key={val} style={s.pickerItem}>
                        <Text style={[s.pickerText, Math.abs(numericValue - val) <= (step/2) && s.pickerTextActive]}>{val}</Text>
                    </View>
                ))}
            </ScrollView>
            <View style={s.pickerMarker} />
            {unit && <Text style={s.pickerUnit}>{unit}</Text>}
        </View>
    );
};

export default function OnboardingScreen() {
    const bottomSpace = useBottomSpace(24);
    const { colors } = useTheme();
    const s = useMemo(() => createStyles(colors), [colors]);
    const updateProfile = useUserStore((s) => s.updateProfile);
    const setTempProfileData = useUserStore((s) => s.setTempProfileData);
    const { user: authUser } = useAuthStore();

    const [step, setStep] = useState(1);
    // Opened from Profile, the form starts from the saved details. A new install still has the name "User".
    const saved = useRef(useUserStore.getState().user).current;
    const profile = saved?.name && saved.name !== 'User' ? saved : null;
    const [formData, setFormData] = useState({
        name: profile?.name || authUser?.name || '',
        age: String(profile?.age ?? 25),
        gender: (profile?.gender ?? 'male') as UserProfile['gender'],
        height: String(profile?.height ?? 175), // cm
        weight: String(profile?.weight ?? 70), // kg
        activityLevel: (profile?.activityLevel ?? 'moderate') as ActivityLevel,
        goal: (profile?.goal ?? 'maintain') as FitnessGoal,
    });

    const [interests, setInterests] = useState<string[]>([]);
    const [units, setUnits] = useState({
        weight: 'kg' as 'kg' | 'lbs',
        height: 'cm' as 'cm' | 'ft',
    });
    const [scheduledDay, setScheduledDay] = useState('today');

    const scrollViewRef = useRef<ScrollView>(null);
    const [isKeyboardVisible, setKeyboardVisible] = useState(false);

    // Animations
    const fadeAnim = useRef(new Animated.Value(0)).current;
    const slideAnim = useRef(new Animated.Value(20)).current;
    const progressWidth = useRef(new Animated.Value(0)).current;
    
    // Logo Animations (Step 1 only)
    const logoScale = useRef(new Animated.Value(0.7)).current;
    const logoOpacity = useRef(new Animated.Value(0)).current;
    const ringScale = useRef(new Animated.Value(1)).current;

    useEffect(() => {
        // Initial entrance
        animateStepChange();

        // Ring pulse loop
        const ringPulse = Animated.loop(
            Animated.sequence([
                Animated.timing(ringScale, { toValue: 1.12, duration: 1200, useNativeDriver: true }),
                Animated.timing(ringScale, { toValue: 1, duration: 1200, useNativeDriver: true }),
            ])
        );
        ringPulse.start();

        const kbdShow = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboardVisible(true));
        const kbdHide = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboardVisible(false));

        return () => {
            ringPulse.stop();
            kbdShow.remove();
            kbdHide.remove();
        };
    }, []);

    // Trigger animation whenever step changes
    useEffect(() => {
        animateStepChange();
        // Reset scroll position on step change
        scrollViewRef.current?.scrollTo({ y: 0, animated: false });
    }, [step]);

    const animateStepChange = () => {
        // Reset values before starting
        fadeAnim.setValue(0);
        slideAnim.setValue(20);
        
        const animations = [
            Animated.timing(fadeAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
            Animated.timing(slideAnim, { toValue: 0, duration: 400, useNativeDriver: true }),
            Animated.spring(progressWidth, { 
                toValue: (step / 6) * 100, 
                tension: 25, 
                friction: 8, 
                useNativeDriver: false 
            })
        ];

        if (step === 1) {
            animations.push(
                Animated.spring(logoScale, { toValue: 1, tension: 80, friction: 8, useNativeDriver: true }),
                Animated.timing(logoOpacity, { toValue: 1, duration: 400, useNativeDriver: true })
            );
        }

        Animated.parallel(animations).start();
    };

    const updateForm = (key: string, value: any) => {
        setFormData(prev => ({ ...prev, [key]: value }));
    };

    const toggleInterest = (interest: string) => {
        setInterests(prev =>
            prev.includes(interest)
                ? prev.filter(i => i !== interest)
                : [...prev, interest]
        );
    };

    const toggleWeightUnit = () => {
        const currentW = Number(formData.weight);
        if (!currentW) {
            setUnits(prev => ({ ...prev, weight: prev.weight === 'kg' ? 'lbs' : 'kg' }));
            return;
        }
        if (units.weight === 'kg') {
            const lbs = (currentW * 2.20462).toFixed(1);
            updateForm('weight', lbs);
            setUnits(prev => ({ ...prev, weight: 'lbs' }));
        } else {
            const kg = (currentW / 2.20462).toFixed(1);
            updateForm('weight', kg.endsWith('.0') ? kg.slice(0, -2) : kg);
            setUnits(prev => ({ ...prev, weight: 'kg' }));
        }
    };

    const toggleHeightUnit = () => {
        const currentH = Number(formData.height);
        if (!currentH) {
            setUnits(prev => ({ ...prev, height: prev.height === 'cm' ? 'ft' : 'cm' }));
            return;
        }
        if (units.height === 'cm') {
            const ft = (currentH / 30.48).toFixed(2);
            updateForm('height', ft);
            setUnits(prev => ({ ...prev, height: 'ft' }));
        } else {
            const cm = (currentH * 30.48).toFixed(0);
            updateForm('height', cm);
            setUnits(prev => ({ ...prev, height: 'cm' }));
        }
    };

    const handleNext = () => {
        if (step < 6) {
            setStep(step + 1);
        } else {
            handleFinish();
        }
    };

    const handleBack = () => {
        if (step > 1) {
            setStep(step - 1);
        }
    };

    const handleFinish = async () => {
        try {
            let finalWeight = Number(formData.weight) || 70;
            let finalHeight = Number(formData.height) || 175;

            if (units.weight === 'lbs') finalWeight /= 2.20462;
            if (units.height === 'ft') finalHeight *= 30.48;

            const finalProfile = {
                ...formData,
                name: formData.name.trim(),
                age: Number(formData.age) || 25,
                height: Math.round(finalHeight),
                weight: Math.round(finalWeight * 10) / 10,
                picture: profile?.picture || authUser?.picture || null,
            };

            const profileWithTargets = calculateUserTargets(finalProfile);
            
            // Scheduling Notification
            if (scheduledDay !== 'later') {
                const { status } = await Notifications.getPermissionsAsync();
                let finalStatus = status;
                if (status !== 'granted') {
                    const { status: newStatus } = await Notifications.requestPermissionsAsync();
                    finalStatus = newStatus;
                }
                if (finalStatus === 'granted') {
                    const trigger = new Date();
                    if (scheduledDay === 'tomorrow') {
                        trigger.setDate(trigger.getDate() + 1);
                    }
                    trigger.setHours(17, 0, 0, 0); // 5 PM
                    if (scheduledDay === 'today' && new Date() > trigger) {
                        trigger.setHours(new Date().getHours() + 1); // If past 5PM, set for 1 hour from now
                    }

                    await Notifications.scheduleNotificationAsync({
                        content: {
                            title: "Time to crush it! 💪",
                            body: "Your first session is waiting. Let's build that streak.",
                        },
                        trigger: { 
                            type: Notifications.SchedulableTriggerInputTypes.DATE, 
                            date: trigger 
                        },
                    });
                }
            }

            // Since we are already authenticated (via Google or Guest), we update directly
            await updateProfile(profileWithTargets);
            
            router.replace('/(tabs)');
        } catch (error) {
            console.error("Failed to save profile:", error);
        }
    };

    const renderHeader = (title: string, sub: string) => (
        <View style={s.header}>
            <Text style={s.title}>{title}</Text>
            <Text style={s.subtitle}>{sub}</Text>
        </View>
    );

    const renderProgressBar = () => (
        <View style={s.progressContainer}>
            <View style={s.progressBarTrack}>
                <Animated.View style={[s.progressFill, { 
                    width: progressWidth.interpolate({
                        inputRange: [0, 100],
                        outputRange: ['0%', '100%']
                    }) 
                }]} />
            </View>
            <Text style={s.stepText}>Step {step} of 6</Text>
        </View>
    );

    // STEP 2: Intro
    const renderIntro = () => (
        <View style={s.stepContent}>

            {renderHeader("Welcome, athlete", "Let's personalize your training journey.")}

            <View style={s.formGroup}>
                <Text style={s.label}>What should we call you?</Text>
                <TextInput
                    style={s.input}
                    placeholder="Enter your name"
                    placeholderTextColor={colors.text.tertiary}
                    value={formData.name}
                    onChangeText={(t) => updateForm('name', t)}
                    autoFocus
                />
            </View>


            <View style={s.formGroup}>
                <Text style={s.label}>Gender</Text>
                <View style={s.row}>
                    {['male', 'female'].map((g) => (
                        <TouchableOpacity
                            key={g}
                            style={[s.optionCard, formData.gender === g && s.optionCardActive]}
                            onPress={() => updateForm('gender', g)}
                        >
                            <Ionicons 
                                name={g === 'male' ? 'male' : 'female'} 
                                size={24} 
                                color={formData.gender === g ? colors.tint.accentText : colors.text.tertiary} 
                            />
                            <Text style={[s.optionText, formData.gender === g && s.optionTextActive]}>
                                {g === 'male' ? 'Male' : 'Female'}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>
            </View>

        </View>
    );

    // STEP 3: Stats
    const renderStats = () => (
        <View style={s.stepContent}>
            {renderHeader("Vital stats", "These help us calculate your targets.")}

            <View style={s.formGroup}>
                <Text style={s.label}>Age</Text>
                <ScrollPicker 
                    value={formData.age} 
                    onChange={(t) => updateForm('age', t)} 
                    min={14} max={100} unit="YRS" 
                />
            </View>

            <View style={s.formGroup}>
                <View style={s.labelRow}>
                    <Text style={[s.label, { marginBottom: 0 }]}>Height</Text>
                    <TouchableOpacity onPress={toggleHeightUnit} style={s.unitToggle}>
                        <View style={[s.unitSegment, units.height === 'cm' && s.unitSegmentActive]}>
                            <Text style={[s.unitText, units.height === 'cm' && s.unitTextActive]}>cm</Text>
                        </View>
                        <View style={[s.unitSegment, units.height === 'ft' && s.unitSegmentActive]}>
                            <Text style={[s.unitText, units.height === 'ft' && s.unitTextActive]}>ft</Text>
                        </View>
                    </TouchableOpacity>
                </View>
                <ScrollPicker 
                    value={formData.height} 
                    onChange={(t) => updateForm('height', t)} 
                    min={units.height === 'cm' ? 120 : 4} 
                    max={units.height === 'cm' ? 220 : 7.5} 
                    step={units.height === 'cm' ? 1 : 0.1}
                    unit={units.height.toUpperCase()} 
                />
            </View>

            <View style={s.formGroup}>
                <View style={s.labelRow}>
                    <Text style={[s.label, { marginBottom: 0 }]}>Weight</Text>
                    <TouchableOpacity onPress={toggleWeightUnit} style={s.unitToggle}>
                        <View style={[s.unitSegment, units.weight === 'kg' && s.unitSegmentActive]}>
                            <Text style={[s.unitText, units.weight === 'kg' && s.unitTextActive]}>kg</Text>
                        </View>
                        <View style={[s.unitSegment, units.weight === 'lbs' && s.unitSegmentActive]}>
                            <Text style={[s.unitText, units.weight === 'lbs' && s.unitTextActive]}>lbs</Text>
                        </View>
                    </TouchableOpacity>
                </View>
                <ScrollPicker 
                    value={formData.weight} 
                    onChange={(t) => updateForm('weight', t)} 
                    min={units.weight === 'kg' ? 40 : 88} 
                    max={units.weight === 'kg' ? 200 : 440} 
                    step={1}
                    unit={units.weight.toUpperCase()} 
                />
            </View>
        </View>
    );

    // STEP 3: Lifestyle
    const renderLifestyle = () => {
        const items = [
            { id: 'sedentary', label: 'Sedentary', icon: 'bed-outline', desc: 'Little/no exercise' },
            { id: 'light', label: 'Lightly active', icon: 'walk-outline', desc: '1-3 days/week' },
            { id: 'moderate', label: 'Moderately active', icon: 'fitness-outline', desc: '3-5 days/week' },
            { id: 'active', label: 'Very active', icon: 'flame-outline', desc: '6-7 days/week' },
        ];

        return (
            <View style={s.stepContent}>
                {renderHeader("Daily lifestyle", "How active are you day-to-day?")}
                <View style={s.grid}>
                    {items.map((item) => (
                        <TouchableOpacity
                            key={item.id}
                            style={[s.bigCard, formData.activityLevel === item.id && s.bigCardActive]}
                            onPress={() => updateForm('activityLevel', item.id)}
                        >
                            <View style={[s.iconCircle, formData.activityLevel === item.id && s.iconCircleActive]}>
                                <Ionicons name={item.icon as any} size={28} color={formData.activityLevel === item.id ? colors.text.inverse : colors.tint.accentText} />
                            </View>
                            <Text style={[s.bigCardTitle, formData.activityLevel === item.id && s.bigCardTitleActive]}>{item.label}</Text>
                            <Text style={s.bigCardDesc}>{item.desc}</Text>
                        </TouchableOpacity>
                    ))}
                </View>
            </View>
        );
    };

    // STEP 5: Your Plan is Ready
    const renderPlanReady = () => {
        const targets = calculateUserTargets({
            ...formData,
            age: Number(formData.age) || 25,
            height: units.height === 'ft' ? (Number(formData.height) * 30.48) : Number(formData.height),
            weight: units.weight === 'lbs' ? (Number(formData.weight) / 2.20462) : Number(formData.weight),
        });
        
        return (
            <View style={s.stepContent}>
                {renderHeader("Your plan is ready", "Here is your personalized roadmap.")}
                
                <View style={s.planCard}>
                    <Text style={s.planLabel}>Daily target</Text>
                    <Text style={s.planCalories}>
                        {targets.calorieGoal} <Text style={s.planUnit}>kcal</Text>
                    </Text>
                    <View style={s.macroRow}>
                        <View style={s.macroTile}>
                            <Text style={[s.macroValue, { color: colors.nutrition.protein }]}>{targets.targetProtein}g</Text>
                            <Text style={s.macroLabel}>Protein</Text>
                        </View>
                        <View style={s.macroTile}>
                            <Text style={[s.macroValue, { color: colors.nutrition.carbs }]}>{targets.targetCarbs}g</Text>
                            <Text style={s.macroLabel}>Carbs</Text>
                        </View>
                        <View style={s.macroTile}>
                            <Text style={[s.macroValue, { color: colors.nutrition.fats }]}>{targets.targetFats}g</Text>
                            <Text style={s.macroLabel}>Fats</Text>
                        </View>
                    </View>
                </View>
            </View>
        );
    };

    // STEP 1: Goal
    const renderGoal = () => {
        const goals = [
            { id: 'cut', label: 'Lose weight', icon: 'flame', desc: 'Burn fat and get lean' },
            { id: 'maintain', label: 'Maintain', icon: 'pulse', desc: 'Stay fit and healthy' },
            { id: 'bulk', label: 'Build muscle', icon: 'trophy', desc: 'Gain size and strength' },
        ];

        return (
            <View style={s.stepContent}>
                {renderHeader("Primary goal", "What is your main focus?")}
                <View style={s.list}>
                    {goals.map((item) => (
                        <TouchableOpacity
                            key={item.id}
                            style={[s.goalRow, formData.goal === item.id && s.goalRowActive]}
                            onPress={() => updateForm('goal', item.id)}
                        >
                            <View style={[s.goalIconBox, formData.goal === item.id && s.goalIconBoxActive]}>
                                <Ionicons name={item.icon as any} size={24} color={formData.goal === item.id ? colors.text.inverse : colors.tint.accentText} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={s.goalTitle}>{item.label}</Text>
                                <Text style={s.goalDesc}>{item.desc}</Text>
                            </View>
                            {formData.goal === item.id && <Ionicons name="checkmark-circle" size={24} color={colors.accent.primary} />}
                        </TouchableOpacity>
                    ))}
                </View>
            </View>
        );
    };

    // STEP 6: Schedule Session
    const renderScheduleSession = () => {
        return (
            <View style={s.stepContent}>
                {renderHeader("Commit to your first session", "When will you crush your first workout?")}
                <View style={s.list}>
                    {[
                        { id: 'today', label: 'Today', icon: 'today' },
                        { id: 'tomorrow', label: 'Tomorrow', icon: 'calendar' },
                        { id: 'later', label: 'I\'ll decide later', icon: 'time' },
                    ].map((item) => (
                        <TouchableOpacity
                            key={item.id}
                            style={[s.goalRow, scheduledDay === item.id && s.goalRowActive]}
                            onPress={() => setScheduledDay(item.id)}
                        >
                            <View style={[s.goalIconBox, scheduledDay === item.id && s.goalIconBoxActive]}>
                                <Ionicons name={item.icon as any} size={24} color={scheduledDay === item.id ? colors.text.inverse : colors.tint.accentText} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={s.goalTitle}>{item.label}</Text>
                            </View>
                            {scheduledDay === item.id && <Ionicons name="checkmark-circle" size={24} color={colors.accent.primary} />}
                        </TouchableOpacity>
                    ))}
                </View>
            </View>
        );
    };

    return (
        <View style={s.container}>
            <KeyboardAvoider style={{ flex: 1 }}>
                <View style={s.safeArea}>
                    {renderProgressBar()}

                    <ScrollView 
                        ref={scrollViewRef}
                        contentContainerStyle={s.scrollContent}
                        showsVerticalScrollIndicator={false}
                        keyboardShouldPersistTaps="handled"
                    >
                        <Animated.View style={{ 
                            opacity: fadeAnim, 
                            transform: [{ translateY: slideAnim }] 
                        }}>
                            {step === 1 && renderGoal()}
                            {step === 2 && renderIntro()}
                            {step === 3 && renderStats()}
                            {step === 4 && renderLifestyle()}
                            {step === 5 && renderPlanReady()}
                            {step === 6 && renderScheduleSession()}
                        </Animated.View>
                    </ScrollView>

                    {/* Footer Nav */}
                    {!isKeyboardVisible && (
                        <View style={[s.footer, { paddingBottom: bottomSpace }]}>
                            {step > 1 && (
                                <TouchableOpacity style={s.btnBack} onPress={handleBack} accessibilityRole="button" accessibilityLabel="Back">
                                    <Ionicons name="arrow-back" size={24} color={colors.text.primary} />
                                </TouchableOpacity>
                            )}
                            <TouchableOpacity 
                                style={[s.btnNext, (!formData.name.trim() && step === 2) && { opacity: 0.5 }]} 
                                onPress={handleNext}
                                disabled={!formData.name.trim() && step === 2}
                            >
                                <Text style={s.btnNextText}>{step === 6 ? "Finish" : "Next"}</Text>
                                <Ionicons name={step === 6 ? "checkmark-done" : "arrow-forward"} size={20} color={colors.text.inverse} />
                            </TouchableOpacity>
                        </View>
                    )}
                </View>
            </KeyboardAvoider>
        </View>
    );
}

const createStyles = (colors: ReturnType<typeof getThemeColors>) => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background.primary },
    safeArea: { flex: 1, paddingTop: 60 },

    progressContainer: { paddingHorizontal: PAGE_PADDING, marginBottom: 28, flexDirection: 'row', alignItems: 'center', gap: 14 },
    progressBarTrack: { flex: 1, height: 6, backgroundColor: colors.border.primary, borderRadius: 3, overflow: 'hidden' },
    progressFill: { height: '100%', borderRadius: 3, backgroundColor: colors.accent.primary },
    stepText: { color: colors.text.tertiary, fontSize: 13, fontWeight: '600' },

    scrollContent: { paddingHorizontal: PAGE_PADDING, paddingBottom: 120 },
    stepContent: { width: '100%' },
    header: { marginBottom: 28 },
    title: { fontFamily: fonts.heading, fontSize: 30, lineHeight: 36, color: colors.text.primary, marginBottom: 6 },
    subtitle: { fontSize: 15, color: colors.text.tertiary, lineHeight: 22 },

    formGroup: { marginBottom: 24 },
    label: { fontFamily: fonts.heading, fontSize: 17, color: colors.text.primary, marginBottom: 12 },
    labelRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    input: {
        backgroundColor: colors.background.card, borderRadius: 18, padding: 18,
        color: colors.text.primary, fontSize: 16, borderWidth: 1, borderColor: colors.border.primary,
    },
    row: { flexDirection: 'row', gap: 12 },

    optionCard: {
        flex: 1, backgroundColor: colors.background.card, padding: 18, borderRadius: 22,
        alignItems: 'center', borderWidth: 1, borderColor: colors.border.primary, gap: 10,
    },
    optionCardActive: { borderColor: colors.accent.primary, backgroundColor: colors.tint.accentBg },
    optionText: { color: colors.text.tertiary, fontSize: 15, fontWeight: '600' },
    optionTextActive: { color: colors.text.primary },

    unitToggle: {
        flexDirection: 'row', padding: 4, borderRadius: 16,
        backgroundColor: colors.background.card, borderWidth: 1, borderColor: colors.border.primary,
    },
    unitSegment: { minWidth: 46, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    unitSegmentActive: { backgroundColor: colors.background.elevated },
    unitText: { fontSize: 13, fontWeight: '600', color: colors.text.tertiary },
    unitTextActive: { color: colors.tint.accentText },

    picker: {
        height: 100, justifyContent: 'center', alignItems: 'center',
        backgroundColor: colors.background.card, borderRadius: 22, borderWidth: 1, borderColor: colors.border.primary,
    },
    pickerItem: { width: ITEM_WIDTH, alignItems: 'center', justifyContent: 'center' },
    pickerText: { fontFamily: fonts.heading, fontSize: 20, color: colors.text.tertiary },
    pickerTextActive: { fontSize: 34, color: colors.tint.accentText },
    pickerMarker: {
        position: 'absolute', pointerEvents: 'none', width: ITEM_WIDTH, height: 60,
        borderTopWidth: 2, borderBottomWidth: 2, borderColor: colors.accent.primary,
    },
    pickerUnit: { position: 'absolute', top: 8, right: 14, color: colors.text.tertiary, fontSize: 11, fontWeight: '700' },

    grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
    bigCard: {
        width: (width - PAGE_PADDING * 2 - 12) / 2, backgroundColor: colors.background.card, padding: 18,
        borderRadius: 24, alignItems: 'center', borderWidth: 1, borderColor: colors.border.primary,
    },
    bigCardActive: { borderColor: colors.accent.primary, backgroundColor: colors.tint.accentBg },
    iconCircle: {
        width: 52, height: 52, borderRadius: 16, backgroundColor: colors.tint.accentBg,
        alignItems: 'center', justifyContent: 'center', marginBottom: 12,
    },
    iconCircleActive: { backgroundColor: colors.accent.primary },
    bigCardTitle: { fontSize: 15, fontWeight: '700', color: colors.text.primary, marginBottom: 4, textAlign: 'center' },
    bigCardTitleActive: { color: colors.tint.accentText },
    bigCardDesc: { fontSize: 12, color: colors.text.tertiary, textAlign: 'center' },

    planCard: { padding: 18, borderRadius: 26, backgroundColor: colors.background.card, borderWidth: 1, borderColor: colors.border.primary },
    planLabel: { fontSize: 14, color: colors.text.tertiary },
    planCalories: { fontFamily: fonts.heading, fontSize: 40, lineHeight: 48, color: colors.text.primary, marginBottom: 16 },
    planUnit: { fontSize: 16, color: colors.text.tertiary },
    macroRow: { flexDirection: 'row', gap: 10 },
    macroTile: { flex: 1, padding: 12, borderRadius: 18, alignItems: 'center', backgroundColor: colors.background.elevated },
    macroValue: { fontFamily: fonts.heading, fontSize: 20 },
    macroLabel: { fontSize: 12, color: colors.text.tertiary },

    list: { gap: 12 },
    goalRow: {
        flexDirection: 'row', alignItems: 'center', padding: 16,
        backgroundColor: colors.background.card, borderRadius: 24,
        borderWidth: 1, borderColor: colors.border.primary, gap: 14,
    },
    goalRowActive: { borderColor: colors.accent.primary, backgroundColor: colors.tint.accentBg },
    goalIconBox: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.tint.accentBg },
    goalIconBoxActive: { backgroundColor: colors.accent.primary },
    goalTitle: { fontFamily: fonts.heading, fontSize: 17, color: colors.text.primary },
    goalDesc: { fontSize: 13, color: colors.text.tertiary, marginTop: 2 },

    footer: {
        position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: PAGE_PADDING, paddingTop: 12,
        paddingBottom: Platform.OS === 'ios' ? 40 : 24, flexDirection: 'row',
        alignItems: 'center', gap: 12, backgroundColor: colors.background.primary,
    },
    btnBack: {
        width: 54, height: 54, alignItems: 'center', justifyContent: 'center',
        borderRadius: 27, backgroundColor: colors.background.elevated,
    },
    btnNext: {
        flex: 1, flexDirection: 'row', height: 54, backgroundColor: colors.accent.primary,
        borderRadius: borderRadius.full, alignItems: 'center', justifyContent: 'center', gap: 10,
    },
    btnNextText: { color: colors.text.inverse, fontSize: 16, fontWeight: '700' },
});
