import React, { useEffect, useState, useMemo, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, RefreshControl, Animated, Modal, TextInput } from 'react-native';
import { router } from 'expo-router';
import { useUserStore } from '../../src/store/useUserStore';
import { useNutritionStore } from '../../src/store/useNutritionStore';
import { useWorkoutStore } from '../../src/store/useWorkoutStore';
import { useProgressStore } from '../../src/store/useProgressStore';
import { useHealthConnectStore } from '../../src/store/useHealthConnectStore';
import { useNotesStore } from '../../src/store/useNotesStore';
import { useTheme } from '../../src/store/useTheme';
import { Ionicons } from '@expo/vector-icons';
import { fonts } from '../../src/constants/theme';
import Svg, { Circle } from 'react-native-svg';
import { format, startOfWeek, endOfWeek, eachDayOfInterval, isSameDay, startOfMonth, endOfMonth, isSameMonth, addMonths, subMonths, isAfter, startOfDay } from 'date-fns';
import { MuscleVisualizerCard } from '../../src/components/MuscleVisualizerCard';
import useMuscleStore from '../../src/store/useMuscleStore';
import MuscleRepository from '../../src/repositories/MuscleRepository';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useAlertStore } from '../../src/store/useAlertStore';
import { DashboardHeader } from '../../src/components/dashboard/DashboardHeader';
import { TutorialOverlay } from '../../src/components/dashboard/TutorialOverlay';
import { DASHBOARD_TOUR_STEPS } from '../../src/components/dashboard/DashboardTutorialOverlay';
import { TourHighlightWrapper } from '../../src/components/dashboard/TourHighlightWrapper';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { CalorieCalculator } from '../../src/components/CalorieCalculator';

export default function Dashboard() {
  const { user, loadUser } = useUserStore();
  const { totals, loadLogs: loadNutrition } = useNutritionStore();
  const { activeWorkout, history, streak, loadRoutines: loadWorkouts, loadHistory, loadStreak, exercises, routines, startWorkout } = useWorkoutStore();
  const { measurements, loadMeasurements, addMeasurement } = useProgressStore();
  const notebookItems = useNotesStore((s) => s.items);
  const { user: authUser } = useAuthStore();
  const muscleStore = useMuscleStore();
  const { getMuscleGroupsForExercise } = require('@/services/muscleCalculationService');
  
  const liveMuscleData = React.useMemo(() => {
    // Start with persisted data from the store
    const merged = new Map(muscleStore.muscleData);

    // Apply weekly baseline colors (faded) for muscles worked recently but not today
    muscleStore.weeklyData.forEach((volumes: number[], muscle: any) => {
        const weeklyVolume = volumes.reduce((a, b) => a + b, 0);
        if (weeklyVolume > 0 && !merged.has(muscle)) {
            const intensity = Math.min(10, weeklyVolume / 100);
            merged.set(muscle, {
                group: muscle, volume: 0, setCount: 0, repCount: 0, 
                intensity, 
                soreness: 0, recoveryStatus: 'FRESH', 
                lastTrainedDate: new Date().toISOString(), restDaysSince: 0, 
                color: muscleStore.getMuscleColor(muscle, intensity, 0)
            });
        }
    });

    // Add LIVE data from the current active workout session (immediate feedback)
    if (activeWorkout?.activeSets && activeWorkout.activeSets.length > 0) {
        const completedSets = activeWorkout.activeSets.filter((s: any) => s.completed && Number(s.reps) > 0);
        
        completedSets.forEach((setData: any) => {
            const ex = exercises.find((e: any) => e.id === setData.exerciseId);
            const muscles = getMuscleGroupsForExercise(setData.exerciseName || ex?.name || '', ex?.muscleGroup || '');
            const volume = (Number(setData.weight) || 0) * (Number(setData.reps) || 0);
            
            muscles.forEach((muscle: any) => {
                const existing = merged.get(muscle) || {
                    group: muscle, volume: 0, setCount: 0, repCount: 0, intensity: 0, soreness: 0,
                    recoveryStatus: 'FRESH', lastTrainedDate: new Date().toISOString(),
                    restDaysSince: 0, color: '#64748b'
                };
                
                const newVolume = existing.volume + volume;
                merged.set(muscle, {
                    ...existing,
                    volume: newVolume,
                    setCount: existing.setCount + 1,
                    repCount: existing.repCount + (Number(setData.reps) || 0),
                    intensity: Math.min(10, Math.max(existing.intensity, newVolume / 50)),
                    color: muscleStore.getMuscleColor(muscle, Math.min(10, newVolume / 50), existing.soreness)
                });
            });
        });
    }
    return merged;
  }, [muscleStore.muscleData, muscleStore.weeklyData, activeWorkout, exercises]);

  const {
    todaySteps,
    isAvailable: isHealthConnectAvailable,
    hasStepPermission,
    isLoading: isHealthConnectLoading,
    bootstrap: bootstrapHealthConnect,
    connectAndSync,
    openHealthConnectApp,
  } = useHealthConnectStore();
  const { colors } = useTheme();

  const scrollViewRef = useRef<ScrollView>(null);
  const sectionY = useRef<Record<number, number>>({});
  const [isTourVisible, setIsTourVisible] = useState(false);
  const [tourStep, setTourStep] = useState(1);

  useEffect(() => {
    const checkTutorial = async () => {
      try {
        const hasSeen = await AsyncStorage.getItem('@has_seen_dashboard_tour_v5');
        if (!hasSeen) {
          setTimeout(() => {
            setIsTourVisible(true);
            setTourStep(1);
          }, 1200);
        }
      } catch (e) {
        console.error(e);
      }
    };
    checkTutorial();
  }, []);

  const handleStepChange = (nextStep: number) => {
    setTourStep(nextStep);
    
    // Steps 2-5 live inside the ScrollView; use their measured positions so
    // conditional cards above them (active workout, calorie prompt) don't throw it off.
    const targetY = Math.max(0, (sectionY.current[nextStep] ?? 0) - 16);

    scrollViewRef.current?.scrollTo({ y: targetY, animated: true });
  };

  const finishTour = async () => {
    setIsTourVisible(false);
    await AsyncStorage.setItem('@has_seen_dashboard_tour_v5', 'true');
  };


  const [refreshing, setRefreshing] = useState(false);
  const [muscleLoading, setMuscleLoading] = useState(false);
  const [showWeightLog, setShowWeightLog] = useState(false);
  const [showCalculator, setShowCalculator] = useState(false);
  const [hasUsedCalculator, setHasUsedCalculator] = useState(false);
  const [showCalcSuccessMessage, setShowCalcSuccessMessage] = useState(false);
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [weightInput, setWeightInput] = useState('');
  const [elapsedTime, setElapsedTime] = useState('0:00');

  useEffect(() => {
    const checkCalc = async () => {
      try {
        const calcUsed = await AsyncStorage.getItem('@has_used_calculator');
        if (calcUsed === 'true') {
          setHasUsedCalculator(true);
        }
      } catch (e) {}
    };
    checkCalc();
  }, [user]);

  const pulseAnim = useRef(new Animated.Value(1)).current;

  // Timer logic for active workout
  useEffect(() => {
    if (!activeWorkout) return;

    const updateTimer = () => {
      const elapsed = Math.floor((Date.now() - activeWorkout.startTime) / 1000);
      const mins = Math.floor(elapsed / 60);
      const secs = elapsed % 60;
      setElapsedTime(`${mins}:${secs < 10 ? '0' : ''}${secs}`);
    };

    updateTimer();
    const interval = setInterval(updateTimer, 1000);

    return () => clearInterval(interval);
  }, [activeWorkout]);

  // Pulse animation for live badge
  useEffect(() => {
    if (activeWorkout) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 0.4,
            duration: 800,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 800,
            useNativeDriver: true,
          }),
        ])
      ).start();
    }
  }, [activeWorkout]);

  // Pre-fill weight if it exists when date changes
  useEffect(() => {
    const existing = measurements.find(m => isSameDay(new Date(m.date), selectedDate));
    if (existing) {
      setWeightInput(existing.weight.toString());
    } else {
      setWeightInput('');
    }
  }, [selectedDate, measurements]);

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    bootstrapHealthConnect();
  }, []);

  const loadData = async () => {
    await loadUser();
    await Promise.all([loadNutrition(), loadWorkouts(), loadHistory(10), loadMeasurements(), loadStreak()]);
    // Load muscle data for dashboard widget
    if (user?.id) {
      try {
        setMuscleLoading(true);
        const userIdStr = String(user.id);
        const todayStats = await MuscleRepository.getTodaysMuscleStats(userIdStr);
        const weeklyStats = await MuscleRepository.getWeeklyMuscleStats(userIdStr);
        
        // Ensure we don't clear the store with empty data if there was already something there
        if (todayStats.size > 0 || muscleStore.muscleData.size === 0) {
            muscleStore.setMuscleData(todayStats);
        }
        if (weeklyStats.size > 0 || muscleStore.weeklyData.size === 0) {
            muscleStore.setWeeklyData(weeklyStats);
        }
      } catch (err) {
        console.error("Dashboard failed to load muscle data", err);
      } finally {
        setMuscleLoading(false);
      }
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const lastWorkout = history && history.length > 0 ? history[0] : null;

  // Hero card: pinned routine first, otherwise the first one in the list.
  const upNext = useMemo(() => {
    if (!routines || routines.length === 0) return null;
    return routines.find(r => r.isPinned) || routines[0];
  }, [routines]);

  // Monday-first strip for the "This week" card.
  const weekStrip = useMemo(() => {
    const today = new Date();
    const days = eachDayOfInterval({ start: startOfWeek(today, { weekStartsOn: 1 }), end: endOfWeek(today, { weekStartsOn: 1 }) });
    // activeDays holds local 'yyyy-MM-dd' keys, so compare keys (new Date(key) would parse as UTC).
    const active = new Set(streak.activeDays);
    const todayKey = format(today, 'yyyy-MM-dd');
    return days.map(d => {
      const key = format(d, 'yyyy-MM-dd');
      return {
        key,
        label: format(d, 'EEEEE'),
        isToday: key === todayKey,
        isUpcoming: key > todayKey,
        done: active.has(key),
      };
    });
  }, [streak.activeDays]);
  const daysTrained = weekStrip.filter(d => d.done).length;

  const greeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 18) return 'Good afternoon';
    return 'Good evening';
  };

  const calorieProgress = useMemo(() => {
    if (!user?.calorieGoal) return 0;
    return Math.min(totals.calories / user.calorieGoal, 1);
  }, [totals.calories, user?.calorieGoal]);

  // Generate week progress
  const weekDays = useMemo(() => {
    const start = startOfWeek(new Date(), { weekStartsOn: 1 });
    const end = endOfWeek(new Date(), { weekStartsOn: 1 });
    return eachDayOfInterval({ start, end });
  }, []);

  const activeDaySet = useMemo(() => new Set(streak.activeDays), [streak.activeDays]);

  const getWorkoutOnDay = (day: Date) => {
    return activeDaySet.has(format(day, 'yyyy-MM-dd'));
  };

  const latestWeight = useMemo(() => {
    return measurements[0]?.weight || user?.weight || '--';
  }, [measurements, user?.weight]);



  // Same rules as the Routines tab: never replace a running workout.
  const handleStartUpNext = async () => {
    if (!upNext) {
      router.push('/(tabs)/routines');
      return;
    }
    if (activeWorkout) {
      useAlertStore.getState().showAlert(
        'Workout in Progress',
        'You already have an active workout.',
        [
          { text: 'OK', style: 'cancel' },
          { text: 'Go to Active', onPress: () => router.push('/workout/active') },
        ]
      );
      return;
    }
    try {
      await startWorkout(upNext.id);
      router.push('/workout/active');
    } catch (e) {
      useAlertStore.getState().showAlert('Error', 'Failed to start workout');
    }
  };

  const handleSaveWeight = async () => {
    if (!weightInput) return;
    if (isAfter(startOfDay(selectedDate), startOfDay(new Date()))) {
      alert("You cannot log weight for future dates.");
      return;
    }
    await addMeasurement({ weight: parseFloat(weightInput) }, selectedDate.toISOString());
    setWeightInput('');
    setShowWeightLog(false);
    await loadUser(); // Update user weight in profile if needed
  };

  const renderCalendar = () => {
    const start = startOfMonth(selectedDate);
    const end = endOfMonth(selectedDate);
    const days = eachDayOfInterval({
      start: startOfWeek(start, { weekStartsOn: 0 }),
      end: endOfWeek(end, { weekStartsOn: 0 })
    });

    return (
      <View style={ds.calendarGrid}>
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((d, idx) => (
          <Text key={idx} style={[ds.calendarDayLabel, { color: colors.text.tertiary }]}>{d}</Text>
        ))}
        {days.map((day, idx) => {
          const isSelected = isSameDay(day, selectedDate);
          const isCurrentMonth = isSameMonth(day, selectedDate);
          const isFuture = isAfter(startOfDay(day), startOfDay(new Date()));
          const measurement = measurements.find(m => isSameDay(new Date(m.date), day));

          return (
            <TouchableOpacity
              key={idx}
              disabled={isFuture}
              style={[
                ds.calendarDay,
                isSelected && { backgroundColor: colors.accent.primary },
                isFuture && { opacity: 0.3 }
              ]}
              onPress={() => setSelectedDate(day)}
            >
              <Text style={[
                ds.calendarDayText,
                { color: isCurrentMonth ? colors.text.primary : colors.text.tertiary },
                isSelected && { color: colors.text.inverse },
              ]}>
                {format(day, 'd')}
              </Text>
              {measurement && (
                <View style={[ds.calendarWeightTag, { backgroundColor: isSelected ? 'transparent' : colors.tint.accentBg }]}>
                  <Text
                    numberOfLines={1}
                    style={[
                      ds.calendarWeightText,
                      { color: isSelected ? colors.text.inverse : colors.tint.accentText }
                    ]}
                  >
                    W {measurement.weight}
                  </Text>
                </View>
              )}
            </TouchableOpacity>
          );
        })}
      </View>
    );
  };

  return (
      <View style={[ds.container, { backgroundColor: colors.background.primary }]}>
      <TourHighlightWrapper isActive={isTourVisible && tourStep === 1} borderRadius={40}>
        <DashboardHeader user={user} streak={streak} greeting={greeting()} />
      </TourHighlightWrapper>

      <ScrollView
        ref={scrollViewRef}
        style={ds.scrollView}
        contentContainerStyle={ds.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.accent.primary} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Active Session Callout */}
        {activeWorkout && (
          <TouchableOpacity
            style={[ds.activeCard, { backgroundColor: colors.tint.accentBg, borderColor: colors.tint.accentBorder }]}
            onPress={() => router.push('/workout/active')}
            activeOpacity={0.85}
          >
            <View style={[ds.iconTile, { backgroundColor: colors.accent.primary }]}>
              <Ionicons name="barbell" size={22} color={colors.tint.onAccent} />
            </View>
            <View style={{ flex: 1 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Text style={[ds.activeTime, { color: colors.tint.accentText }]}>{elapsedTime}</Text>
                <View style={[ds.liveBadge, { backgroundColor: colors.accent.primary }]}>
                  <Animated.View style={[ds.liveDot, { backgroundColor: colors.tint.onAccent, opacity: pulseAnim || 1 }]} />
                  <Text style={[ds.liveText, { color: colors.tint.onAccent }]}>LIVE</Text>
                </View>
              </View>
              <Text style={[ds.cardTitle, { color: colors.text.primary }]} numberOfLines={1}>{activeWorkout.routineName}</Text>
              <Text style={[ds.cardSub, { color: colors.text.tertiary }]}>Tap to resume workout</Text>
            </View>
            <Ionicons name="play-circle" size={36} color={colors.accent.primary} />
          </TouchableOpacity>
        )}

        {/* Calorie calculator prompt (until goals are set) */}
        {!hasUsedCalculator && (
          <TouchableOpacity
            style={[ds.row, { backgroundColor: colors.background.card, borderColor: colors.tint.accentBorder }]}
            onPress={() => setShowCalculator(true)}
          >
            <View style={[ds.iconTile, { backgroundColor: colors.tint.accentBg }]}>
              <Ionicons name="calculator-outline" size={20} color={colors.tint.accentText} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={[ds.rowTitle, { color: colors.text.primary }]}>Set your daily calories</Text>
              <Text style={[ds.cardSub, { color: colors.text.tertiary }]}>Takes a minute and sets goals across the app</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.text.tertiary} />
          </TouchableOpacity>
        )}

        {hasUsedCalculator && showCalcSuccessMessage && (
          <View style={[ds.row, { backgroundColor: colors.tint.accentBg, borderColor: colors.tint.accentBorder }]}>
            <Ionicons name="checkmark-circle" size={22} color={colors.tint.accentText} />
            <Text style={{ color: colors.text.primary, fontSize: 13, flex: 1, fontWeight: '500' }}>
              Goals set. You can change them any time in Profile.
            </Text>
          </View>
        )}

        {/* Up next hero */}
        <View onLayout={e => { sectionY.current[4] = e.nativeEvent.layout.y; }}>
        <TourHighlightWrapper isActive={isTourVisible && tourStep === 4} borderRadius={30}>
          <View style={[ds.hero, { backgroundColor: colors.accent.primary }]}>
            <View style={[ds.heroCircle, { width: 220, height: 220, right: -60, top: -50, backgroundColor: '#FFFFFF' }]} />
            <View style={[ds.heroCircle, { width: 144, height: 144, right: -22, top: -12, backgroundColor: colors.tint.onAccent }]} />
            <View style={[ds.heroCircle, { width: 72, height: 72, right: 14, top: 24, backgroundColor: colors.tint.onAccent }]} />
            <Ionicons name="barbell-outline" size={64} color={colors.tint.onAccent} style={{ position: 'absolute', right: 18, top: 28 }} />
            <View style={[ds.heroTag, { backgroundColor: colors.tint.onAccent }]}>
              <Text style={[ds.heroTagText, { color: colors.accent.primary }]}>{upNext ? 'UP NEXT' : 'GET STARTED'}</Text>
            </View>
            <Text style={[ds.heroTitle, { color: colors.tint.onAccent }]} numberOfLines={2}>
              {upNext ? upNext.name : 'Your first workout'}
            </Text>
            <Text style={[ds.heroSub, { color: colors.tint.heroSub }]} numberOfLines={1}>
              {upNext
                ? upNext.exercises.map(e => e.exercise?.name).filter(Boolean).slice(0, 3).join(' · ') || 'No exercises yet'
                : 'Pick a routine or a ready-made program'}
            </Text>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 18 }}>
              <TouchableOpacity
                style={[ds.heroBtn, { backgroundColor: colors.tint.onAccent }]}
                onPress={handleStartUpNext}
              >
                <Ionicons name={upNext ? 'play' : 'add'} size={16} color={colors.accent.primary} />
                <Text style={[ds.heroBtnText, { color: colors.accent.primary }]}>{upNext ? 'Start workout' : 'Choose a routine'}</Text>
              </TouchableOpacity>
              {upNext && (
                <TouchableOpacity
                  style={ds.heroMetaBtn}
                  onPress={() => router.push('/(tabs)/routines')}
                  accessibilityLabel="Choose another routine"
                >
                  <Text style={[ds.heroMeta, { color: colors.tint.heroSub }]}>
                    {upNext.exercises.length} exercise{upNext.exercises.length === 1 ? '' : 's'}
                  </Text>
                  <Ionicons name="chevron-forward" size={14} color={colors.tint.heroSub} />
                </TouchableOpacity>
              )}
            </View>
          </View>
        </TourHighlightWrapper>
        </View>

        {/* This week */}
        <View style={[ds.card, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
          <View style={ds.cardHeader}>
            <Text style={[ds.rowTitle, { color: colors.text.primary }]}>This week</Text>
            <Text style={[ds.cardSub, { color: colors.text.tertiary }]}>
              {daysTrained} day{daysTrained === 1 ? '' : 's'} trained · Best streak {streak.longest}
            </Text>
          </View>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            {weekStrip.map(d => (
              <View key={d.key} style={{ alignItems: 'center', gap: 6 }}>
                <Text style={{ fontSize: 12, fontWeight: d.isToday ? '700' : '500', color: d.isToday ? colors.tint.accentText : colors.text.tertiary }}>
                  {d.label}
                </Text>
                <View
                  style={[
                    ds.dayDot,
                    d.done
                      ? { backgroundColor: colors.accent.primary }
                      : d.isUpcoming
                        ? { backgroundColor: colors.background.elevated }
                        : { borderWidth: 1.5, borderStyle: 'dashed', borderColor: colors.text.tertiary },
                  ]}
                >
                  {d.done && <Ionicons name="checkmark" size={18} color={colors.tint.onAccent} />}
                </View>
              </View>
            ))}
          </View>
        </View>

        {/* Nutrition + quick stats */}
        <View onLayout={e => { sectionY.current[2] = e.nativeEvent.layout.y; }}>
        <TourHighlightWrapper isActive={isTourVisible && tourStep === 2} borderRadius={24}>
          <View style={{ gap: 12 }}>
            <TouchableOpacity
              style={[ds.card, ds.nutritionCard, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}
              onPress={() => router.push('/(tabs)/nutrition')}
              activeOpacity={0.85}
            >
              <View style={{ width: 92, height: 92 }}>
                <Svg width={92} height={92} viewBox="0 0 92 92">
                  <Circle cx={46} cy={46} r={38} stroke={colors.border.primary} strokeWidth={10} fill="none" />
                  <Circle
                    cx={46} cy={46} r={38}
                    stroke={colors.accent.primary} strokeWidth={10} fill="none" strokeLinecap="round"
                    strokeDasharray={`${2 * Math.PI * 38}`}
                    strokeDashoffset={2 * Math.PI * 38 * (1 - Math.max(calorieProgress, 0.02))}
                    transform="rotate(-90 46 46)"
                  />
                </Svg>
                <View style={ds.ringCenter}>
                  <Text style={[ds.ringValue, { color: colors.text.primary }]}>{Math.round(totals.calories)}</Text>
                  <Text style={{ fontSize: 11, color: colors.text.tertiary }}>of {(user?.calorieGoal || 2000).toLocaleString()}</Text>
                </View>
              </View>
              <View style={{ flex: 1, gap: 9 }}>
                <View style={ds.cardHeaderTight}>
                  <Text style={[ds.rowTitle, { color: colors.text.primary }]}>Nutrition</Text>
                  <TouchableOpacity onPress={() => router.push('/nutrition/add')} hitSlop={{ top: 14, bottom: 10, left: 14, right: 14 }}>
                    <Text style={{ fontSize: 12, fontWeight: '600', color: colors.tint.accentText }}>+ Log meal</Text>
                  </TouchableOpacity>
                </View>
                {[
                  { label: 'Protein', value: totals.protein, goal: user?.targetProtein, color: colors.nutrition.protein },
                  { label: 'Carbs', value: totals.carbs, goal: user?.targetCarbs, color: colors.nutrition.carbs },
                  { label: 'Fats', value: totals.fats, goal: user?.targetFats, color: colors.nutrition.fats },
                ].map(m => (
                  <View key={m.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: m.color }} />
                    <Text style={{ flex: 1, fontSize: 13, color: colors.text.tertiary }}>{m.label}</Text>
                    <Text style={{ fontSize: 13, fontWeight: '600', color: colors.text.primary }}>
                      {Math.round(m.value)}{m.goal ? ` / ${Math.round(m.goal)}g` : 'g'}
                    </Text>
                  </View>
                ))}
              </View>
            </TouchableOpacity>

            <View style={{ flexDirection: 'row', gap: 12 }}>
              <TouchableOpacity
                style={[ds.card, ds.tile, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}
                onPress={() => router.push('/(tabs)/history')}
              >
                <View style={[ds.iconTile, { backgroundColor: colors.tint.accentBg }]}>
                  <Ionicons name="trending-up" size={20} color={colors.tint.accentText} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[ds.cardSub, { color: colors.text.tertiary }]}>Last lift</Text>
                  <Text style={[ds.tileValue, { color: colors.text.primary }]} numberOfLines={1}>{lastWorkout?.routineName || 'None yet'}</Text>
                </View>
              </TouchableOpacity>
              <TouchableOpacity
                style={[ds.card, ds.tile, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}
                onPress={() => setShowWeightLog(true)}
              >
                <View style={[ds.iconTile, { backgroundColor: colors.tint.blueBg }]}>
                  <Ionicons name="scale-outline" size={20} color={colors.tint.blueText} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[ds.cardSub, { color: colors.text.tertiary }]}>Weight</Text>
                  <Text style={[ds.tileValue, { color: colors.text.primary }]}>{latestWeight} kg</Text>
                </View>
              </TouchableOpacity>
            </View>
          </View>
        </TourHighlightWrapper>
        </View>

        {/* Body map */}
        <View onLayout={e => { sectionY.current[3] = e.nativeEvent.layout.y; }}>
        <TourHighlightWrapper isActive={isTourVisible && tourStep === 3} borderRadius={24}>
          <MuscleVisualizerCard
            muscleData={muscleStore.muscleData}
            loading={muscleLoading}
            onPress={() => router.push('/muscles' as any)}
            todaysExercises={muscleStore.todaysExercises}
          />
        </TourHighlightWrapper>
        </View>

        {/* Recent Activity Feed */}
        <View onLayout={e => { sectionY.current[5] = e.nativeEvent.layout.y; }}>
        <TourHighlightWrapper isActive={isTourVisible && tourStep === 5} borderRadius={24}>
          <View style={[ds.card, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
            <View style={ds.feedHeader}>
              <Text style={[ds.sectionTitle, { color: colors.text.primary }]}>Progress feed</Text>
              <TouchableOpacity onPress={() => router.push('/(tabs)/history')} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
                <Text style={{ color: colors.tint.accentText, fontSize: 13, fontWeight: '600' }}>See all</Text>
              </TouchableOpacity>
            </View>

            {history.slice(0, 7).map((log, idx) => (
              <TouchableOpacity
                key={log.id}
                style={[ds.feedRow, idx > 0 && { borderTopWidth: 1, borderTopColor: colors.border.primary }]}
                onPress={() => router.push({ pathname: '/workout/summary', params: { id: log.id } })}
              >
                <View style={[ds.iconTile, { backgroundColor: colors.tint.accentBg }]}>
                  <Ionicons name="barbell" size={20} color={colors.tint.accentText} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[ds.rowTitle, { color: colors.text.primary }]} numberOfLines={1}>
                    {log.routineName || 'Quick Workout'}
                  </Text>
                  <Text style={[ds.cardSub, { color: colors.text.tertiary }]}>
                    {format(new Date(log.date), 'EEEE • h:mm a')}
                  </Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[ds.feedValue, { color: colors.text.primary }]}>
                    {Math.round(log.volume || 0).toLocaleString()} kg
                  </Text>
                  <Text style={[ds.cardSub, { color: colors.text.tertiary }]}>{log.duration}m</Text>
                </View>
              </TouchableOpacity>
            ))}

            {history.length === 0 && (
              <View style={ds.feedEmpty}>
                <View style={[ds.iconTile, { backgroundColor: colors.background.elevated }]}>
                  <Ionicons name="calendar-outline" size={20} color={colors.text.tertiary} />
                </View>
                <Text style={{ color: colors.text.tertiary, fontSize: 13 }}>No recent activity found</Text>
              </View>
            )}
          </View>
        </TourHighlightWrapper>
        </View>


      </ScrollView>

      {/* Weight Log Modal */}
      <Modal
        visible={showWeightLog}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setShowWeightLog(false)}
      >
        <View style={ds.modalOverlay}>
          <View style={[ds.sheet, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
            <View style={ds.sheetHeader}>
              <Text style={[ds.sheetTitle, { color: colors.text.primary }]}>Log weight</Text>
              <TouchableOpacity
                onPress={() => setShowWeightLog(false)}
                style={[ds.roundBtn, { backgroundColor: colors.background.elevated }]}
                accessibilityLabel="Close"
              >
                <Ionicons name="close" size={22} color={colors.text.secondary} />
              </TouchableOpacity>
            </View>

            <ScrollView showsVerticalScrollIndicator={false}>
              <View style={ds.calendarHeader}>
                <Text style={[ds.sectionTitle, { color: colors.text.primary }]}>
                  {format(selectedDate, 'MMMM yyyy')}
                </Text>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity
                    onPress={() => setSelectedDate(subMonths(selectedDate, 1))}
                    style={[ds.roundBtn, { backgroundColor: colors.background.elevated }]}
                    accessibilityLabel="Previous month"
                  >
                    <Ionicons name="chevron-back" size={20} color={colors.text.primary} />
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setSelectedDate(addMonths(selectedDate, 1))}
                    style={[ds.roundBtn, { backgroundColor: colors.background.elevated }]}
                    accessibilityLabel="Next month"
                  >
                    <Ionicons name="chevron-forward" size={20} color={colors.text.primary} />
                  </TouchableOpacity>
                </View>
              </View>
              {renderCalendar()}

              <Text style={[ds.inputLabel, { color: colors.text.tertiary }]}>
                Weight for {format(selectedDate, 'MMM d, yyyy')}
              </Text>
              <View style={[ds.inputBox, { backgroundColor: colors.background.elevated, borderColor: colors.border.primary }]}>
                <TextInput
                  style={[ds.weightInput, { color: colors.text.primary }]}
                  placeholder="00.0"
                  placeholderTextColor={colors.text.disabled}
                  keyboardType="numeric"
                  value={weightInput}
                  onChangeText={setWeightInput}
                  autoFocus
                />
                <Text style={{ color: colors.text.tertiary, fontSize: 18, fontWeight: '600' }}>kg</Text>
              </View>

              <TouchableOpacity style={[ds.saveBtn, { backgroundColor: colors.accent.primary }]} onPress={handleSaveWeight}>
                <Text style={{ color: colors.text.inverse, fontSize: 16, fontWeight: '700' }}>Save measurement</Text>
              </TouchableOpacity>
              <View style={{ height: 40 }} />
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* High-Fidelity Custom Tutorial Overlay */}
      <TutorialOverlay
        isVisible={isTourVisible}
        step={tourStep}
        steps={DASHBOARD_TOUR_STEPS}
        onStepChange={handleStepChange}
        onFinish={finishTour}
      />

      {/* Calorie Calculator Modal */}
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
                      });
                      await useUserStore.getState().loadUser();
                  }
                  setShowCalculator(false);
                  setHasUsedCalculator(true);
                  setShowCalcSuccessMessage(true);
                  await AsyncStorage.setItem('@has_used_calculator', 'true');
                  setTimeout(() => setShowCalcSuccessMessage(false), 5 * 60 * 1000);
              } catch (error) {
                  console.error('Failed to update profile:', error);
              }
          }}
      />

      </View>
  );
}

const ds = StyleSheet.create({
  container: { flex: 1 },
  scrollView: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 32, gap: 14 },
  card: { borderWidth: 1, borderRadius: 24, padding: 16 },
  cardHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 12 },
  cardHeaderTight: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  cardTitle: { fontSize: 16, fontWeight: '700', marginTop: 2 },
  cardSub: { fontSize: 12, marginTop: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 20, padding: 14 },
  rowTitle: { fontSize: 15, fontWeight: '600' },
  iconTile: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  activeCard: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderRadius: 24, padding: 14 },
  activeTime: { fontFamily: fonts.heading, fontSize: 22, fontVariant: ['tabular-nums'] },
  liveBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 7, paddingVertical: 2, borderRadius: 999 },
  liveDot: { width: 6, height: 6, borderRadius: 3 },
  liveText: { fontSize: 10, fontWeight: '800' },
  hero: { borderRadius: 30, padding: 20, overflow: 'hidden' },
  heroCircle: { position: 'absolute', borderRadius: 999, opacity: 0.12 },
  heroTag: { alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 999 },
  heroTagText: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8 },
  heroTitle: { fontFamily: fonts.heading, fontSize: 30, lineHeight: 36, marginTop: 12, marginRight: 80 },
  heroSub: { fontSize: 14, fontWeight: '500', marginTop: 2, marginRight: 80 },
  heroBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 48, paddingHorizontal: 22, borderRadius: 24 },
  heroBtnText: { fontSize: 16, fontWeight: '600' },
  heroMetaBtn: { flexDirection: 'row', alignItems: 'center', gap: 2, height: 48 },
  heroMeta: { fontSize: 13, fontWeight: '600' },
  dayDot: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  nutritionCard: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  ringCenter: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  ringValue: { fontFamily: fonts.heading, fontSize: 24, lineHeight: 26 },
  tile: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 22 },
  tileValue: { fontSize: 16, fontWeight: '700' },
  sectionTitle: { fontFamily: fonts.heading, fontSize: 18, lineHeight: 24 },
  feedHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 },
  feedRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  feedValue: { fontSize: 14, fontWeight: '700' },
  feedEmpty: { alignItems: 'center', gap: 10, paddingVertical: 24 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
  sheet: { height: '80%', borderTopLeftRadius: 28, borderTopRightRadius: 28, borderWidth: 1, borderBottomWidth: 0, paddingHorizontal: 20, paddingTop: 20 },
  sheetHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  sheetTitle: { fontFamily: fonts.heading, fontSize: 24, lineHeight: 30 },
  roundBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  calendarHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  calendarGrid: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: 20 },
  calendarDayLabel: { width: '14.28%', textAlign: 'center', fontSize: 12, fontWeight: '600', marginBottom: 8 },
  calendarDay: { width: '14.28%', height: 50, alignItems: 'center', justifyContent: 'center', borderRadius: 14, marginBottom: 4 },
  calendarDayText: { fontSize: 14, fontWeight: '600' },
  calendarWeightTag: { paddingHorizontal: 4, paddingVertical: 1, borderRadius: 6, marginTop: 2 },
  calendarWeightText: { fontSize: 9, fontWeight: '700' },
  inputLabel: { fontSize: 13, fontWeight: '600', marginBottom: 8 },
  inputBox: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 18, paddingHorizontal: 16, marginBottom: 16 },
  weightInput: { flex: 1, fontFamily: fonts.heading, fontSize: 34, paddingVertical: 10 },
  saveBtn: { height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
});
