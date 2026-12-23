import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Modal, TouchableOpacity } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../store/useTheme';
import { spacing, borderRadius, fonts } from '../../constants/theme';

const TUTORIAL_KEY = '@has_seen_dashboard_tutorial';

interface TutorialStep {
  title: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  tone: 'accent' | 'orange' | 'blue' | 'purple';
}

const TUTORIAL_STEPS: TutorialStep[] = [
  {
    title: 'Welcome to your home screen',
    description: 'This is your central hub for fitness. Let\'s take a quick tour of what you can do here.',
    icon: 'home',
    tone: 'accent',
  },
  {
    title: 'Track your nutrition',
    description: 'Monitor your daily calories and macros (protein, carbs, fats) at a glance.',
    icon: 'restaurant',
    tone: 'orange',
  },
  {
    title: 'Muscle visualizer',
    description: 'See which muscles are recovered and which need rest with the interactive body map.',
    icon: 'body',
    tone: 'purple',
  },
  {
    title: 'Live workouts and history',
    description: 'Resume active sessions instantly and review your past lifting progress.',
    icon: 'barbell',
    tone: 'accent',
  },
  {
    title: 'Log your weight',
    description: 'Keep your body measurements up to date easily with the quick weight monitor.',
    icon: 'speedometer',
    tone: 'blue',
  },
];

export const DashboardTutorial = () => {
  const { colors } = useTheme();
  const [isVisible, setIsVisible] = useState(false);
  const [currentStep, setCurrentStep] = useState(0);

  useEffect(() => {
    checkTutorialStatus();
  }, []);

  const checkTutorialStatus = async () => {
    try {
      const hasSeen = await AsyncStorage.getItem(TUTORIAL_KEY);
      if (!hasSeen) {
        setIsVisible(true);
      }
    } catch (error) {
      console.error('Error checking tutorial status:', error);
    }
  };

  const handleNext = async () => {
    if (currentStep < TUTORIAL_STEPS.length - 1) {
      setCurrentStep(currentStep + 1);
    } else {
      await finishTutorial();
    }
  };

  const finishTutorial = async () => {
    try {
      await AsyncStorage.setItem(TUTORIAL_KEY, 'true');
      setIsVisible(false);
    } catch (error) {
      console.error('Error saving tutorial status:', error);
      setIsVisible(false);
    }
  };

  if (!isVisible) return null;

  const step = TUTORIAL_STEPS[currentStep];

  return (
    <Modal
      transparent
      visible={isVisible}
      animationType="fade"
      onRequestClose={finishTutorial}
    >
      <View style={styles.overlay}>
        <View style={[styles.card, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
          {/* Progress Indicator */}
          <View style={styles.progressContainer}>
            {TUTORIAL_STEPS.map((_, index) => (
              <View
                key={index}
                style={[
                  styles.progressDot,
                  { backgroundColor: index === currentStep ? colors.accent.primary : colors.border.primary },
                  index === currentStep && styles.progressDotActive
                ]}
              />
            ))}
          </View>

          {/* Icon Area */}
          <View style={[styles.iconContainer, { backgroundColor: colors.tint[`${step.tone}Bg` as const] }]}>
            <Ionicons name={step.icon} size={44} color={colors.tint[`${step.tone}Text` as const]} />
          </View>

          {/* Text Content */}
          <Text style={[styles.title, { color: colors.text.primary }]}>
            {step.title}
          </Text>
          <Text style={[styles.description, { color: colors.text.secondary }]}>
            {step.description}
          </Text>

          {/* Actions */}
          <View style={styles.actions}>
            <TouchableOpacity
              style={styles.skipButton}
              onPress={finishTutorial}
            >
              <Text style={[styles.skipText, { color: colors.text.tertiary }]}>Skip</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.nextButton, { backgroundColor: colors.accent.primary }]}
              onPress={handleNext}
            >
              <Text style={[styles.nextText, { color: colors.text.inverse }]}>
                {currentStep === TUTORIAL_STEPS.length - 1 ? 'Get started' : 'Next'}
              </Text>
              {currentStep < TUTORIAL_STEPS.length - 1 && (
                <Ionicons name="arrow-forward" size={18} color={colors.text.inverse} />
              )}
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 26,
    borderWidth: 1,
    padding: spacing.xl,
    alignItems: 'center',
  },
  progressContainer: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: spacing.xl,
  },
  progressDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  progressDotActive: {
    width: 24,
  },
  iconContainer: {
    width: 88,
    height: 88,
    borderRadius: 28,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.xl,
  },
  title: {
    fontFamily: fonts.heading,
    fontSize: 22,
    lineHeight: 28,
    textAlign: 'center',
    marginBottom: spacing.sm,
  },
  description: {
    fontSize: 15,
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: spacing.xxl,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    width: '100%',
  },
  skipButton: {
    minHeight: 48,
    paddingHorizontal: spacing.md,
    justifyContent: 'center',
  },
  skipText: {
    fontSize: 15,
    fontWeight: '600',
  },
  nextButton: {
    height: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: spacing.xxl,
    borderRadius: borderRadius.full,
  },
  nextText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
