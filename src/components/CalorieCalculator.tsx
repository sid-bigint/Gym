import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, Modal, Platform } from 'react-native';
import { useBottomSpace } from '../hooks/useBottomSpace';
import { KeyboardAvoider } from './KeyboardAvoider';
import { useTheme } from '../store/useTheme';
import { Ionicons } from '@expo/vector-icons';
import { fonts, spacing } from '../constants/theme';

interface CalorieCalculatorProps {
    visible: boolean;
    onClose: () => void;
    onSave?: (results: CalculatorResults) => void;
    initialValues?: {
        weight?: number;
        height?: number;
        age?: number;
        gender?: 'male' | 'female';
        activityLevel?: string;
        goal?: 'cut' | 'bulk' | 'maintain';
        bodyFatPercent?: number | null;
        sleepHours?: string | null;
        mealsPerDay?: number | null;
        goalIntensity?: string | null;
        workoutType?: string | null;
        workoutDuration?: number | null;
        workoutFrequency?: number | null;
    };
}

interface CalculatorResults {
    bmr: number;
    tdee: number;
    goal: 'cut' | 'bulk' | 'maintain';
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
    weight: number;
    height: number;
    age: number;
    gender: 'male' | 'female';
    activityLevel: string;
    bodyFatPercent: number | null;
    sleepHours: string | null;
    mealsPerDay: number | null;
    goalIntensity: string | null;
    workoutType: string | null;
    workoutDuration: number | null;
    workoutFrequency: number | null;
}

export function CalorieCalculator({ visible, onClose, onSave, initialValues }: CalorieCalculatorProps) {
    const { colors } = useTheme();
    const bottomSpace = useBottomSpace(20);
    const scrollRef = React.useRef<ScrollView>(null);

    // Wizard State
    const [step, setStep] = useState(1);
    const totalSteps = 6;

    // Unit selection
    const [weightUnit, setWeightUnit] = useState<'kg' | 'lbs'>('kg');
    const [heightUnit, setHeightUnit] = useState<'ft' | 'cm'>('cm');

    // Stats State
    const [age, setAge] = useState('25');
    const [gender, setGender] = useState<'male' | 'female'>('male');
    const [heightFt, setHeightFt] = useState('5');
    const [heightIn, setHeightIn] = useState('10');
    const [heightCm, setHeightCm] = useState('178');
    const [weightLbs, setWeightLbs] = useState('165');
    const [weightKg, setWeightKg] = useState('75');
    
    // New Fields
    const [bodyFat, setBodyFat] = useState('');
    const [sleepHours, setSleepHours] = useState('7-8');
    const [mealsPerDay, setMealsPerDay] = useState('3');
    
    const [activityLevel, setActivityLevel] = useState('moderate');
    const [workoutType, setWorkoutType] = useState('none');
    const [workoutDuration, setWorkoutDuration] = useState('45');
    const [workoutFrequency, setWorkoutFrequency] = useState('3');

    const [goal, setGoal] = useState<'cut' | 'bulk' | 'maintain'>('maintain');
    const [goalIntensity, setGoalIntensity] = useState('moderate');

    useEffect(() => {
        if (visible && initialValues) {
            setStep(1); // Reset to first step when opened
            setShowResults(false);
            
            if (initialValues.age) setAge(initialValues.age.toString());
            if (initialValues.gender) setGender(initialValues.gender);

            if (initialValues.height) {
                setHeightCm(initialValues.height.toString());
                const totalInches = initialValues.height / 2.54;
                const inches = Math.round(totalInches);
                setHeightFt(Math.floor(inches / 12).toString());
                setHeightIn((inches % 12).toString());
            }

            if (initialValues.weight) {
                setWeightKg(initialValues.weight.toString());
                setWeightLbs(Math.round(initialValues.weight * 2.20462).toString());
            }

            if (initialValues.activityLevel) setActivityLevel(initialValues.activityLevel);
            if (initialValues.goal) setGoal(initialValues.goal);
            
            if (initialValues.bodyFatPercent) setBodyFat(initialValues.bodyFatPercent.toString());
            if (initialValues.sleepHours) setSleepHours(initialValues.sleepHours);
            if (initialValues.mealsPerDay) setMealsPerDay(initialValues.mealsPerDay.toString());
            if (initialValues.goalIntensity) setGoalIntensity(initialValues.goalIntensity);
            if (initialValues.workoutType) setWorkoutType(initialValues.workoutType);
            if (initialValues.workoutDuration) setWorkoutDuration(initialValues.workoutDuration.toString());
            if (initialValues.workoutFrequency) setWorkoutFrequency(initialValues.workoutFrequency.toString());
        }
    }, [visible]);

    // Results
    /** Carries over what was typed, so both unit sets always describe the same person. */
    const switchUnits = (to: 'ft' | 'cm') => {
        if (to === heightUnit) return;
        if (to === 'ft') {
            const inches = Math.round((Number(heightCm) || 0) / 2.54);
            if (inches) {
                setHeightFt(String(Math.floor(inches / 12)));
                setHeightIn(String(inches % 12));
            }
            if (Number(weightKg)) setWeightLbs(String(Math.round(Number(weightKg) * 2.20462)));
        } else {
            const inches = (Number(heightFt) || 0) * 12 + (Number(heightIn) || 0);
            if (inches) setHeightCm(String(Math.round(inches * 2.54)));
            if (Number(weightLbs)) setWeightKg(String(Math.round((Number(weightLbs) / 2.20462) * 10) / 10));
        }
        setHeightUnit(to);
        setWeightUnit(to === 'ft' ? 'lbs' : 'kg');
    };

    const [bmr, setBmr] = useState(0);
    const [tdee, setTdee] = useState(0);
    const [calorieGoal, setCalorieGoal] = useState(0);
    const [formulaUsed, setFormulaUsed] = useState('');
    const [showResults, setShowResults] = useState(false);

    useEffect(() => {
        if (step === 6) {
            handleCalculate();
        }
    }, [step]);

    const activityLevels = [
        { id: 'sedentary', label: 'Desk Job (Little to no exercise)', multiplier: 1.2, icon: 'laptop-outline' },
        { id: 'light', label: 'Lightly Active (Standing/Walking job)', multiplier: 1.375, icon: 'walk-outline' },
        { id: 'moderate', label: 'Moderately Active (Physical job)', multiplier: 1.55, icon: 'bicycle-outline' },
        { id: 'active', label: 'Extremely Active (Heavy physical labor)', multiplier: 1.725, icon: 'barbell-outline' },
    ];

    const calculateBMR = () => {
        const weightInKg = weightUnit === 'lbs' ? (Number(weightLbs) || 165) * 0.453592 : (Number(weightKg) || 75);
        
        if (bodyFat && !isNaN(Number(bodyFat)) && Number(bodyFat) > 0) {
            const lbm = weightInKg * (1 - (Number(bodyFat) / 100));
            setFormulaUsed('Katch-McArdle (LBM)');
            return Math.round(370 + (21.6 * lbm));
        }
        
        setFormulaUsed('Mifflin-St Jeor');
        const ageNum = Number(age) || 25;
        const heightInCm = heightUnit === 'ft'
            ? ((Number(heightFt) || 5) * 12 + (Number(heightIn) || 10)) * 2.54
            : (Number(heightCm) || 178);

        let bmrValue = (10 * weightInKg) + (6.25 * heightInCm) - (5 * ageNum);
        return Math.round(gender === 'male' ? bmrValue + 5 : bmrValue - 161);
    };

    const calculateTDEE = (bmrValue: number) => {
        const activity = activityLevels.find(a => a.id === activityLevel);
        let tdeeValue = bmrValue * (activity?.multiplier || 1.55);
        
        if (sleepHours === '<5') tdeeValue *= 0.95;
        else if (sleepHours === '5-6') tdeeValue *= 0.975;
        
        if (workoutType !== 'none') {
            const duration = Number(workoutDuration) || 45;
            const freq = Number(workoutFrequency) || 3;
            
            let calsPerMin = 0;
            switch(workoutType) {
                case 'weightlifting': calsPerMin = 5; break;
                case 'cardio': calsPerMin = 8; break;
                case 'hiit': calsPerMin = 10; break;
                case 'yoga': calsPerMin = 3; break;
                case 'sports': calsPerMin = 7; break;
            }
            
            const weeklyCals = (calsPerMin * duration) * freq;
            const dailyBonus = weeklyCals / 7;
            tdeeValue += dailyBonus;
        }

        return Math.round(tdeeValue);
    };

    const calculateCalorieGoal = (tdeeValue: number) => {
        if (goal === 'maintain') return tdeeValue;
        
        let modifier = 0;
        if (goal === 'cut') {
            if (goalIntensity === 'conservative') modifier = 0.90;
            else if (goalIntensity === 'moderate') modifier = 0.85;
            else if (goalIntensity === 'aggressive') modifier = 0.80;
            else modifier = 0.75;
        } else if (goal === 'bulk') {
            if (goalIntensity === 'conservative') modifier = 1.05;
            else if (goalIntensity === 'moderate') modifier = 1.10;
            else if (goalIntensity === 'aggressive') modifier = 1.15;
            else modifier = 1.20;
        }
        
        return Math.round(tdeeValue * modifier);
    };

    const calculateMacros = (calories: number) => {
        const weightInLbs = weightUnit === 'lbs' ? Number(weightLbs) : Number(weightKg) * 2.20462;

        let proteinGrams = Math.round(weightInLbs * 0.9);
        const maxProteinGrams = Math.floor((calories * 0.4) / 4);
        proteinGrams = Math.min(proteinGrams, maxProteinGrams);
        proteinGrams = Math.max(proteinGrams, 50);

        let fatGrams = Math.round((calories * 0.25) / 9);
        fatGrams = Math.max(fatGrams, 30);

        const proteinCals = proteinGrams * 4;
        const fatCals = fatGrams * 9;
        let carbGrams = Math.round((calories - proteinCals - fatCals) / 4);
        carbGrams = Math.max(carbGrams, 50);

        return { protein: proteinGrams, carbs: carbGrams, fats: fatGrams };
    };

    const handleCalculate = () => {
        const bmrValue = calculateBMR();
        const tdeeValue = calculateTDEE(bmrValue);
        const cals = calculateCalorieGoal(tdeeValue);

        setBmr(bmrValue);
        setTdee(tdeeValue);
        setCalorieGoal(cals);
        setShowResults(true);
    };

    const handleSaveResults = () => {
        if (onSave && showResults) {
            const m = calculateMacros(calorieGoal);
            const weightInKg = weightUnit === 'lbs' ? (Number(weightLbs) || 0) * 0.453592 : (Number(weightKg) || 0);
            const heightInCm = heightUnit === 'ft'
                ? ((Number(heightFt) || 0) * 12 + (Number(heightIn) || 0)) * 2.54
                : (Number(heightCm) || 0);

            onSave({
                bmr,
                tdee,
                goal,
                calories: calorieGoal,
                protein: m.protein,
                carbs: m.carbs,
                fats: m.fats,
                weight: Math.round(weightInKg * 10) / 10,
                height: Math.round(heightInCm),
                age: Number(age) || 0,
                gender,
                activityLevel,
                bodyFatPercent: bodyFat ? Number(bodyFat) : null,
                sleepHours,
                mealsPerDay: Number(mealsPerDay),
                goalIntensity,
                workoutType,
                workoutDuration: Number(workoutDuration),
                workoutFrequency: Number(workoutFrequency)
            });
        }
        onClose();
    };

    const macros = showResults ? calculateMacros(calorieGoal) : null;
    const mealsNum = Number(mealsPerDay) || 3;

    // Shared look for every step
    const cardColors = { backgroundColor: colors.background.card, borderColor: colors.border.primary };
    const selectedFill = { backgroundColor: colors.accent.primary, borderColor: colors.accent.primary };
    const inputColors = { ...cardColors, color: colors.text.primary };
    const placeholderColor = colors.text.tertiary;

    const goalTints = {
        cut: { bg: colors.tint.orangeBg, fg: colors.tint.orangeText },
        maintain: { bg: colors.tint.blueBg, fg: colors.tint.blueText },
        bulk: { bg: colors.tint.accentBg, fg: colors.tint.accentText },
    };

    const renderProgressBar = () => (
        <View style={styles.progressContainer}>
            <View style={[styles.progressBar, { backgroundColor: colors.border.primary }]}>
                <View style={[styles.progressFill, { width: `${(step / totalSteps) * 100}%`, backgroundColor: colors.accent.primary }]} />
            </View>
            <Text style={[styles.stepText, { color: colors.text.tertiary }]}>Step {step} of {totalSteps}</Text>
        </View>
    );

    const renderStep1 = () => (
        <View style={styles.stepContent}>
            <Text style={[styles.stepTitle, { color: colors.text.primary }]}>Let's get the basics</Text>
            <Text style={[styles.stepSubtitle, { color: colors.text.tertiary }]}>These stats form the core of your Basal Metabolic Rate (BMR).</Text>

            <Text style={[styles.label, { color: colors.text.secondary }]}>Age & gender</Text>
            <View style={styles.row}>
                <TextInput
                    style={[styles.input, inputColors, { flex: 1 }]}
                    placeholder="Age"
                    placeholderTextColor={placeholderColor}
                    keyboardType="numeric"
                    value={age}
                    onChangeText={setAge}
                />
                <View style={[styles.segments, cardColors, { flex: 2 }]}>
                    <TouchableOpacity
                        style={[styles.segment, gender === 'male' && { backgroundColor: colors.background.elevated }]}
                        onPress={() => setGender('male')}
                        accessibilityState={{ selected: gender === 'male' }}
                    >
                        <Text style={[styles.segmentText, { color: gender === 'male' ? colors.tint.accentText : colors.text.tertiary }]}>Male</Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={[styles.segment, gender === 'female' && { backgroundColor: colors.background.elevated }]}
                        onPress={() => setGender('female')}
                        accessibilityState={{ selected: gender === 'female' }}
                    >
                        <Text style={[styles.segmentText, { color: gender === 'female' ? colors.tint.accentText : colors.text.tertiary }]}>Female</Text>
                    </TouchableOpacity>
                </View>
            </View>

            <View style={styles.unitHeader}>
                <Text style={[styles.label, { color: colors.text.secondary, marginTop: 0, marginBottom: 0 }]}>Height & weight</Text>
                <View style={[styles.segments, cardColors]}>
                    <TouchableOpacity style={[styles.unitToggle, heightUnit === 'ft' && { backgroundColor: colors.background.elevated }]} onPress={() => switchUnits('ft')} accessibilityState={{ selected: heightUnit === 'ft' }}>
                        <Text style={[styles.segmentText, { color: heightUnit === 'ft' ? colors.tint.accentText : colors.text.tertiary }]}>ft/lbs</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.unitToggle, heightUnit === 'cm' && { backgroundColor: colors.background.elevated }]} onPress={() => switchUnits('cm')} accessibilityState={{ selected: heightUnit === 'cm' }}>
                        <Text style={[styles.segmentText, { color: heightUnit === 'cm' ? colors.tint.accentText : colors.text.tertiary }]}>cm/kg</Text>
                    </TouchableOpacity>
                </View>
            </View>

            <View style={styles.row}>
                {heightUnit === 'ft' ? (
                    <View style={{ flex: 1, flexDirection: 'row', gap: spacing.sm }}>
                        <TextInput style={[styles.input, inputColors, { flex: 1 }]} placeholder="Ft" placeholderTextColor={placeholderColor} keyboardType="numeric" value={heightFt} onChangeText={setHeightFt} />
                        <TextInput style={[styles.input, inputColors, { flex: 1 }]} placeholder="In" placeholderTextColor={placeholderColor} keyboardType="numeric" value={heightIn} onChangeText={setHeightIn} />
                    </View>
                ) : (
                    <TextInput style={[styles.input, inputColors, { flex: 1 }]} placeholder="Height (cm)" placeholderTextColor={placeholderColor} keyboardType="numeric" value={heightCm} onChangeText={setHeightCm} />
                )}
                {heightUnit === 'ft' ? (
                    <TextInput style={[styles.input, inputColors, { flex: 1 }]} placeholder="Weight (lbs)" placeholderTextColor={placeholderColor} keyboardType="numeric" value={weightLbs} onChangeText={(t) => {setWeightLbs(t); setWeightUnit('lbs');}} />
                ) : (
                    <TextInput style={[styles.input, inputColors, { flex: 1 }]} placeholder="Weight (kg)" placeholderTextColor={placeholderColor} keyboardType="numeric" value={weightKg} onChangeText={(t) => {setWeightKg(t); setWeightUnit('kg');}} />
                )}
            </View>
        </View>
    );

    const renderStep2 = () => (
        <View style={styles.stepContent}>
            <Text style={[styles.stepTitle, { color: colors.text.primary }]}>Body composition</Text>
            <Text style={[styles.stepSubtitle, { color: colors.text.tertiary }]}>Knowing your body fat percentage activates the clinical Katch-McArdle formula.</Text>

            <Text style={[styles.label, { color: colors.text.secondary }]}>Body fat % (optional)</Text>
            <TextInput
                style={[styles.input, styles.bigInput, inputColors]}
                placeholder="e.g. 15"
                placeholderTextColor={placeholderColor}
                keyboardType="numeric"
                value={bodyFat}
                onChangeText={setBodyFat}
            />

            <View style={[styles.infoCard, cardColors]}>
                <View style={styles.infoHeader}>
                    <View style={[styles.iconTile, { backgroundColor: colors.tint.blueBg }]}>
                        <Ionicons name="information-circle-outline" size={22} color={colors.tint.blueText} />
                    </View>
                    <Text style={[styles.cardTitle, { flex: 1, color: colors.text.primary }]}>Why does this matter?</Text>
                </View>
                <Text style={{ color: colors.text.secondary, fontSize: 14, lineHeight: 20 }}>
                    Standard formulas guess your muscle mass based on height and weight. If you're very muscular (or overweight), providing body fat % gives a much more accurate estimate of your resting calorie burn.
                </Text>
            </View>
        </View>
    );

    const renderStep3 = () => (
        <View style={styles.stepContent}>
            <Text style={[styles.stepTitle, { color: colors.text.primary }]}>Daily habits</Text>
            <Text style={[styles.stepSubtitle, { color: colors.text.tertiary }]}>Your lifestyle and recovery outside of the gym.</Text>

            <Text style={[styles.label, { color: colors.text.secondary }]}>Day job / base activity</Text>
            <View style={{ gap: 10 }}>
                {activityLevels.map((activity) => {
                    const selected = activityLevel === activity.id;
                    return (
                        <TouchableOpacity
                            key={activity.id}
                            style={[
                                styles.optionCard,
                                cardColors,
                                selected && { backgroundColor: colors.tint.accentBg, borderColor: colors.accent.primary }
                            ]}
                            onPress={() => setActivityLevel(activity.id)}
                            accessibilityState={{ selected }}
                        >
                            <View style={[styles.iconTile, { backgroundColor: selected ? colors.tint.accentBorder : colors.background.elevated }]}>
                                <Ionicons name={activity.icon as any} size={22} color={selected ? colors.tint.accentText : colors.text.tertiary} />
                            </View>
                            <Text style={{ flex: 1, fontSize: 15, fontWeight: '600', color: selected ? colors.tint.accentText : colors.text.primary }}>{activity.label}</Text>
                        </TouchableOpacity>
                    );
                })}
            </View>

            <Text style={[styles.label, { color: colors.text.secondary }]}>Sleep (hours)</Text>
            <View style={[styles.segments, cardColors]}>
                {['<5', '5-6', '7-8', '9+'].map((sleep) => (
                    <TouchableOpacity key={sleep} onPress={() => setSleepHours(sleep)} style={[styles.segment, sleepHours === sleep && { backgroundColor: colors.background.elevated }]} accessibilityState={{ selected: sleepHours === sleep }}>
                        <Text style={[styles.segmentText, { color: sleepHours === sleep ? colors.tint.accentText : colors.text.tertiary }]}>{sleep}</Text>
                    </TouchableOpacity>
                ))}
            </View>

            <Text style={[styles.label, { color: colors.text.secondary }]}>Meals / day</Text>
            <TextInput style={[styles.input, styles.bigInput, inputColors]} keyboardType="numeric" value={mealsPerDay} onChangeText={setMealsPerDay} />
        </View>
    );

    const renderStep4 = () => (
        <View style={styles.stepContent}>
            <Text style={[styles.stepTitle, { color: colors.text.primary }]}>Training plan</Text>
            <Text style={[styles.stepSubtitle, { color: colors.text.tertiary }]}>Let's factor in your workouts to calculate your Total Daily Energy Expenditure (TDEE).</Text>

            <Text style={[styles.label, { color: colors.text.secondary }]}>Primary workout type</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
                {['none', 'weightlifting', 'cardio', 'hiit', 'yoga', 'sports'].map((type) => (
                    <TouchableOpacity
                        key={type}
                        style={[styles.chip, cardColors, workoutType === type && selectedFill]}
                        onPress={() => setWorkoutType(type)}
                        accessibilityState={{ selected: workoutType === type }}
                    >
                        <Text style={[styles.chipText, { color: workoutType === type ? colors.text.inverse : colors.text.secondary }]}>{type}</Text>
                    </TouchableOpacity>
                ))}
            </View>

            {workoutType !== 'none' && (
                <View style={[styles.row, { marginTop: spacing.sm }]}>
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.label, { color: colors.text.secondary }]}>Mins / session</Text>
                        <TextInput style={[styles.input, styles.bigInput, inputColors]} keyboardType="numeric" value={workoutDuration} onChangeText={setWorkoutDuration} />
                    </View>
                    <View style={{ flex: 1 }}>
                        <Text style={[styles.label, { color: colors.text.secondary }]}>Days / week</Text>
                        <TextInput style={[styles.input, styles.bigInput, inputColors]} keyboardType="numeric" value={workoutFrequency} onChangeText={setWorkoutFrequency} />
                    </View>
                </View>
            )}

            {workoutType === 'none' && (
                <View style={[styles.infoCard, cardColors, { alignItems: 'center' }]}>
                    <View style={[styles.iconTile, { backgroundColor: colors.background.elevated, marginBottom: spacing.md }]}>
                        <Ionicons name="body-outline" size={22} color={colors.text.tertiary} />
                    </View>
                    <Text style={{ color: colors.text.secondary, fontSize: 14, lineHeight: 20, textAlign: 'center' }}>No workouts tracked. We'll use your base activity level to calculate calories.</Text>
                </View>
            )}
        </View>
    );

    const renderStep5 = () => (
        <View style={styles.stepContent}>
            <Text style={[styles.stepTitle, { color: colors.text.primary }]}>Your objective</Text>
            <Text style={[styles.stepSubtitle, { color: colors.text.tertiary }]}>What are we aiming for?</Text>

            <View style={{ gap: spacing.md }}>
                {(['cut', 'maintain', 'bulk'] as const).map((g) => {
                    const icons = { cut: 'trending-down', maintain: 'remove', bulk: 'trending-up' };
                    const desc = { cut: 'Lose body fat', maintain: 'Stay at current weight', bulk: 'Build muscle mass' };
                    const { bg, fg } = goalTints[g];
                    const selected = goal === g;
                    return (
                        <TouchableOpacity
                            key={g}
                            style={[styles.optionCard, cardColors, selected && { backgroundColor: bg, borderColor: fg }]}
                            onPress={() => setGoal(g)}
                            accessibilityState={{ selected }}
                        >
                            <View style={[styles.iconTile, { backgroundColor: selected ? colors.background.card : bg }]}>
                                <Ionicons name={icons[g] as any} size={22} color={fg} />
                            </View>
                            <View style={{ flex: 1 }}>
                                <Text style={[styles.cardTitle, { color: colors.text.primary, textTransform: 'capitalize' }]}>{g}</Text>
                                <Text style={{ color: selected ? colors.text.secondary : colors.text.tertiary, fontSize: 13, marginTop: 2 }}>{desc[g]}</Text>
                            </View>
                            {selected && <Ionicons name="checkmark-circle" size={24} color={fg} />}
                        </TouchableOpacity>
                    );
                })}
            </View>

            {goal !== 'maintain' && (
                <View style={{ marginTop: spacing.sm }}>
                    <Text style={[styles.label, { color: colors.text.secondary }]}>Pace / intensity</Text>
                    <View style={{ flexDirection: 'row', gap: spacing.sm }}>
                        {[
                            { id: 'conservative', lbl: goal==='cut'?'-10%':'+5%' },
                            { id: 'moderate', lbl: goal==='cut'?'-15%':'+10%' },
                            { id: 'aggressive', lbl: goal==='cut'?'-20%':'+15%' },
                            { id: 'extreme', lbl: goal==='cut'?'-25%':'+20%' }
                        ].map((int) => {
                            const { bg, fg } = goalTints[goal];
                            const selected = goalIntensity === int.id;
                            return (
                                <TouchableOpacity
                                    key={int.id}
                                    style={[styles.intensity, cardColors, selected && { backgroundColor: bg, borderColor: fg }]}
                                    onPress={() => setGoalIntensity(int.id)}
                                    accessibilityState={{ selected }}
                                >
                                    <Text style={[styles.intensityValue, { color: selected ? fg : colors.text.primary }]}>{int.lbl}</Text>
                                    <Text style={[styles.intensityLabel, { color: selected ? fg : colors.text.tertiary }]} numberOfLines={1} adjustsFontSizeToFit>{int.id}</Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </View>
            )}
        </View>
    );

    const renderStep6 = () => (
        <View style={styles.stepContent}>
            <Text style={[styles.stepTitle, { color: colors.text.primary }]}>Your results</Text>
            <Text style={[styles.stepSubtitle, { color: colors.text.tertiary }]}>Formula: {formulaUsed}</Text>

            <View style={[styles.targetCard, { backgroundColor: colors.accent.primary }]}>
                <Text style={[styles.targetLabel, { color: colors.text.inverse }]}>Target calories ({goal})</Text>
                <Text style={[styles.targetValue, { color: colors.text.inverse }]}>{calorieGoal}</Text>
                <Text style={[styles.targetUnit, { color: colors.text.inverse }]}>cals / day</Text>
            </View>

            <View style={styles.resultRow}>
                <View style={[styles.resultCard, cardColors]}>
                    <Text style={[styles.resultLabel, { color: colors.text.tertiary }]}>BMR</Text>
                    <Text style={[styles.resultValue, { color: colors.text.primary }]}>{bmr}</Text>
                    <Text style={[styles.resultUnit, { color: colors.text.tertiary }]}>cals/day</Text>
                </View>
                <View style={[styles.resultCard, cardColors]}>
                    <Text style={[styles.resultLabel, { color: colors.text.tertiary }]}>TDEE</Text>
                    <Text style={[styles.resultValue, { color: colors.text.primary }]}>{tdee}</Text>
                    <Text style={[styles.resultUnit, { color: colors.text.tertiary }]}>cals/day</Text>
                </View>
            </View>

            {macros && (
                <>
                    <Text style={[styles.macrosTitle, { color: colors.text.primary }]}>Daily macros</Text>
                    <View style={styles.macroRow}>
                        <View style={[styles.macroCard, cardColors]}>
                            <Text style={[styles.macroLabel, { color: colors.nutrition.protein }]}>Protein</Text>
                            <Text style={[styles.macroValue, { color: colors.text.primary }]}>{macros.protein}g</Text>
                        </View>
                        <View style={[styles.macroCard, cardColors]}>
                            <Text style={[styles.macroLabel, { color: colors.nutrition.carbs }]}>Carbs</Text>
                            <Text style={[styles.macroValue, { color: colors.text.primary }]}>{macros.carbs}g</Text>
                        </View>
                        <View style={[styles.macroCard, cardColors]}>
                            <Text style={[styles.macroLabel, { color: colors.nutrition.fats }]}>Fats</Text>
                            <Text style={[styles.macroValue, { color: colors.text.primary }]}>{macros.fats}g</Text>
                        </View>
                    </View>

                    {mealsNum > 1 && (
                        <View style={[styles.infoCard, cardColors, { marginTop: spacing.md }]}>
                            <Text style={{ color: colors.text.primary, fontSize: 15, fontWeight: '600', marginBottom: spacing.sm }}>Per meal average ({mealsNum} meals)</Text>
                            <View style={styles.perMealRow}>
                                <Text style={[styles.perMealText, { color: colors.text.secondary }]}>Cals: {Math.round(calorieGoal/mealsNum)}</Text>
                                <Text style={[styles.perMealText, { color: colors.nutrition.protein }]}>P: {Math.round(macros.protein/mealsNum)}g</Text>
                                <Text style={[styles.perMealText, { color: colors.nutrition.carbs }]}>C: {Math.round(macros.carbs/mealsNum)}g</Text>
                                <Text style={[styles.perMealText, { color: colors.nutrition.fats }]}>F: {Math.round(macros.fats/mealsNum)}g</Text>
                            </View>
                        </View>
                    )}
                </>
            )}
        </View>
    );

    return (
        <Modal visible={visible} animationType="slide" transparent={true} onRequestClose={onClose}>
            <KeyboardAvoider style={styles.modalOverlay}>
                <View style={[styles.modalContent, { backgroundColor: colors.background.primary }]}>
                    <View style={styles.header}>
                        <Text style={[styles.title, { color: colors.text.primary }]}>Calorie calculator</Text>
                        <TouchableOpacity onPress={onClose} style={[styles.closeBtn, cardColors]} accessibilityLabel="Close">
                            <Ionicons name="close" size={20} color={colors.text.primary} />
                        </TouchableOpacity>
                    </View>

                    {renderProgressBar()}

                    <ScrollView ref={scrollRef} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                        {step === 1 && renderStep1()}
                        {step === 2 && renderStep2()}
                        {step === 3 && renderStep3()}
                        {step === 4 && renderStep4()}
                        {step === 5 && renderStep5()}
                        {step === 6 && renderStep6()}
                        <View style={{ height: 20 }} />
                    </ScrollView>

                    <View style={[styles.footer, { paddingBottom: bottomSpace, borderTopColor: colors.border.primary, backgroundColor: colors.background.secondary }]}>
                        {step > 1 && step < 6 && (
                            <TouchableOpacity style={[styles.navButton, { backgroundColor: colors.background.elevated, width: 54, paddingHorizontal: 0 }]} onPress={() => setStep(step - 1)} accessibilityLabel="Previous step">
                                <Ionicons name="arrow-back" size={22} color={colors.text.primary} />
                            </TouchableOpacity>
                        )}

                        {step < 5 ? (
                            <TouchableOpacity style={[styles.navButton, { backgroundColor: colors.accent.primary, flex: 1 }]} onPress={() => setStep(step + 1)}>
                                <Text style={[styles.navButtonText, { color: colors.text.inverse }]}>Next</Text>
                            </TouchableOpacity>
                        ) : step === 5 ? (
                            <TouchableOpacity style={[styles.navButton, { backgroundColor: colors.accent.primary, flex: 1 }]} onPress={() => setStep(6)}>
                                <Ionicons name="calculator" size={20} color={colors.text.inverse} />
                                <Text style={[styles.navButtonText, { color: colors.text.inverse }]}>Calculate</Text>
                            </TouchableOpacity>
                        ) : (
                            <>
                                <TouchableOpacity style={[styles.navButton, { backgroundColor: colors.background.elevated, flex: 1 }]} onPress={() => setStep(1)}>
                                    <Text style={[styles.navButtonText, { color: colors.text.primary }]}>Recalculate</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={[styles.navButton, { backgroundColor: colors.accent.primary, flex: 1.3 }]} onPress={handleSaveResults}>
                                    <Ionicons name="checkmark-circle" size={20} color={colors.text.inverse} />
                                    <Text style={[styles.navButtonText, { color: colors.text.inverse }]}>Save profile</Text>
                                </TouchableOpacity>
                            </>
                        )}
                    </View>
                </View>
            </KeyboardAvoider>
        </Modal>
    );
}

const styles = StyleSheet.create({
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
    modalContent: { borderTopLeftRadius: 28, borderTopRightRadius: 28, height: '90%', overflow: 'hidden' },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 20, paddingBottom: 8 },
    title: { flex: 1, fontFamily: fonts.heading, fontSize: 20, lineHeight: 26 },
    closeBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
    progressContainer: { paddingHorizontal: 20, paddingVertical: spacing.sm, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    progressBar: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
    progressFill: { height: '100%', borderRadius: 3 },
    stepText: { fontSize: 12, fontWeight: '600' },
    stepContent: { paddingHorizontal: 20, paddingTop: 16 },
    stepTitle: { fontFamily: fonts.heading, fontSize: 28, lineHeight: 34, marginBottom: 4 },
    stepSubtitle: { fontSize: 14, marginBottom: spacing.md, lineHeight: 20 },
    label: { fontSize: 14, fontWeight: '600', marginBottom: spacing.sm, marginTop: spacing.lg },
    input: { minHeight: 54, paddingHorizontal: spacing.lg, paddingVertical: spacing.sm, borderRadius: 16, borderWidth: 1, fontSize: 16 },
    bigInput: { minHeight: 64, fontFamily: fonts.heading, fontSize: 24, textAlign: 'center' },
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
    unitHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: spacing.xl, marginBottom: spacing.md },
    segments: { flexDirection: 'row', borderRadius: 16, borderWidth: 1, padding: 4 },
    segment: { flex: 1, minHeight: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    segmentText: { fontSize: 14, fontWeight: '600' },
    unitToggle: { minHeight: 44, minWidth: 64, paddingHorizontal: spacing.md, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
    chip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 18, borderRadius: 999, borderWidth: 1 },
    chipText: { fontSize: 14, fontWeight: '600', textTransform: 'capitalize' },
    optionCard: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: 14, borderRadius: 22, borderWidth: 1 },
    iconTile: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    cardTitle: { fontFamily: fonts.heading, fontSize: 18, lineHeight: 24 },
    infoCard: { marginTop: spacing.xl, padding: spacing.lg, borderRadius: 22, borderWidth: 1 },
    infoHeader: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginBottom: spacing.md },
    intensity: { flex: 1, minHeight: 60, justifyContent: 'center', paddingHorizontal: 4, borderRadius: 16, borderWidth: 1 },
    intensityValue: { fontFamily: fonts.heading, fontSize: 17, textAlign: 'center' },
    intensityLabel: { fontSize: 11, textAlign: 'center', textTransform: 'capitalize', marginTop: 2 },
    footer: { paddingHorizontal: 20, paddingTop: 14, paddingBottom: Platform.OS === 'ios' ? 40 : spacing.xl, borderTopWidth: 1, flexDirection: 'row', gap: spacing.md },
    navButton: { flexDirection: 'row', height: 54, paddingHorizontal: spacing.md, borderRadius: 27, alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
    navButtonText: { fontSize: 16, fontWeight: '700' },
    targetCard: { padding: 18, borderRadius: 26, alignItems: 'center', marginBottom: spacing.md },
    targetLabel: { fontSize: 14, fontWeight: '600' },
    targetValue: { fontFamily: fonts.heading, fontSize: 44, lineHeight: 52 },
    targetUnit: { fontSize: 13 },
    resultRow: { flexDirection: 'row', gap: spacing.md, marginBottom: spacing.xl },
    resultCard: { flex: 1, padding: 14, borderRadius: 22, borderWidth: 1 },
    resultLabel: { fontSize: 13, fontWeight: '600' },
    resultValue: { fontFamily: fonts.heading, fontSize: 24, lineHeight: 30, marginTop: 2 },
    resultUnit: { fontSize: 12 },
    macrosTitle: { fontFamily: fonts.heading, fontSize: 18, lineHeight: 24, marginBottom: spacing.md },
    macroRow: { flexDirection: 'row', gap: 10 },
    macroCard: { flex: 1, padding: 12, borderRadius: 22, borderWidth: 1 },
    macroLabel: { fontSize: 12, fontWeight: '600' },
    macroValue: { fontFamily: fonts.heading, fontSize: 20, lineHeight: 26, marginTop: 2 },
    perMealRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: spacing.sm },
    perMealText: { fontSize: 14, fontWeight: '600' },
});
