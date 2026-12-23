import React, { useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../store/useTheme';
import { borderRadius, fonts } from '../../constants/theme';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export interface TourStepConfig {
  title: string;
  description: string;
  icon: keyof typeof Ionicons.glyphMap;
  placement?: 'top' | 'bottom' | 'center';
  interactive?: boolean;
  actionLabel?: string;
}

interface TutorialOverlayProps {
  isVisible: boolean;
  step: number;
  steps: TourStepConfig[];
  onStepChange: (step: number) => void;
  onFinish: () => void;
}

/**
 * Reusable tutorial overlay card.
 * Renders a card with step info, progress dots, and Next/Skip buttons.
 * Supports interactive mode where the user must perform an action to proceed.
 */
export const TutorialOverlay: React.FC<TutorialOverlayProps> = ({
  isVisible,
  step,
  steps,
  onStepChange,
  onFinish,
}) => {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(40)).current;

  // Animate in/out
  useEffect(() => {
    if (isVisible) {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.spring(slideAnim, {
          toValue: 0,
          tension: 50,
          friction: 9,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: 40,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [isVisible]);

  // Subtle bounce on step change
  useEffect(() => {
    if (isVisible) {
      slideAnim.setValue(15);
      Animated.spring(slideAnim, {
        toValue: 0,
        tension: 60,
        friction: 8,
        useNativeDriver: true,
      }).start();
    }
  }, [step]);

  const handleNext = () => {
    if (step < steps.length) {
      onStepChange(step + 1);
    } else {
      onFinish();
    }
  };

  const handleBack = () => {
    if (step > 1) {
      onStepChange(step - 1);
    }
  };

  if (!isVisible || step < 1 || step > steps.length) return null;

  const current = steps[step - 1];
  const isInteractive = !!current.interactive;

  // Determine card position
  const getCardPosition = () => {
    if (current.placement === 'top') {
      return { top: insets.top + 16 };
    }
    if (current.placement === 'center') {
      return { top: '35%' as any };
    }
    // default: bottom
    return { bottom: insets.bottom + 16 };
  };

  return (
    <View style={styles.overlay} pointerEvents="box-none">
      {/* Dimmed backdrop */}
      <Animated.View
        style={[
          styles.backdrop,
          {
            opacity: fadeAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [0, isInteractive ? 0.3 : 0.6],
            }),
          },
        ]}
        pointerEvents="none"
      />

      {/* Card */}
      <Animated.View
        style={[
          styles.cardWrapper,
          getCardPosition(),
          {
            opacity: fadeAnim,
            transform: [
              {
                translateY: current.placement === 'top'
                  ? slideAnim.interpolate({ inputRange: [0, 40], outputRange: [0, -40] })
                  : slideAnim,
              },
            ],
          },
        ]}
      >
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.background.card,
              borderColor: colors.border.primary,
            },
          ]}
        >
          {/* Icon + Title Row */}
          <View style={styles.headerRow}>
            <View style={[styles.iconCircle, { backgroundColor: colors.tint.accentBg }]}>
              <Ionicons name={current.icon} size={20} color={colors.tint.accentText} />
            </View>
            <View style={styles.headerText}>
              <Text style={[styles.title, { color: colors.text.primary }]} numberOfLines={1}>
                {current.title}
              </Text>
              <Text style={[styles.stepCounter, { color: colors.text.tertiary }]}>
                {step}/{steps.length}
              </Text>
            </View>
          </View>

          {/* Description */}
          <Text style={[styles.desc, { color: colors.text.secondary }]}>
            {current.description}
          </Text>

          {/* Progress Bar */}
          <View style={[styles.progressTrack, { backgroundColor: colors.border.primary }]}>
            <View
              style={[
                styles.progressFill,
                {
                  backgroundColor: colors.accent.primary,
                  width: `${(step / steps.length) * 100}%`,
                },
              ]}
            />
          </View>

          {/* Actions */}
          <View style={styles.actions}>
            <TouchableOpacity onPress={onFinish} style={styles.skipBtn} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Text style={[styles.skipText, { color: colors.text.tertiary }]}>Skip</Text>
            </TouchableOpacity>

            {isInteractive ? (
              <View style={[styles.hintBadge, { backgroundColor: colors.tint.accentBg }]}>
                <Ionicons name="hand-left" size={16} color={colors.tint.accentText} />
                <Text style={[styles.hintText, { color: colors.tint.accentText }]}>
                  {current.actionLabel || 'Tap to continue'}
                </Text>
              </View>
            ) : (
              <View style={styles.navButtons}>
                {step > 1 && (
                  <TouchableOpacity
                    onPress={handleBack}
                    style={[styles.backBtn, { backgroundColor: colors.background.elevated }]}
                  >
                    <Ionicons name="chevron-back" size={20} color={colors.text.secondary} />
                  </TouchableOpacity>
                )}
                <TouchableOpacity
                  onPress={handleNext}
                  activeOpacity={0.85}
                  style={[styles.nextBtn, { backgroundColor: colors.accent.primary }]}
                >
                  <Text style={[styles.nextText, { color: colors.text.inverse }]}>
                    {step === steps.length ? "Done" : 'Next'}
                  </Text>
                  {step < steps.length && (
                    <Ionicons name="chevron-forward" size={16} color={colors.text.inverse} />
                  )}
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Animated.View>
    </View>
  );
};

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 9999,
    elevation: 9999,
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: '#000',
  },
  cardWrapper: {
    position: 'absolute',
    left: 16,
    right: 16,
  },
  card: {
    borderRadius: 24,
    padding: 16,
    borderWidth: 1,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  iconCircle: {
    width: 40,
    height: 40,
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerText: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
  },
  title: {
    fontFamily: fonts.heading,
    fontSize: 18,
    lineHeight: 24,
    flex: 1,
  },
  stepCounter: {
    fontSize: 12,
    fontWeight: '600',
    marginLeft: 8,
  },
  desc: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 14,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    marginBottom: 12,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  actions: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 12,
  },
  skipBtn: {
    minHeight: 44,
    paddingHorizontal: 4,
    justifyContent: 'center',
  },
  skipText: {
    fontSize: 14,
    fontWeight: '600',
  },
  navButtons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  nextBtn: {
    height: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 20,
    borderRadius: borderRadius.full,
  },
  nextText: {
    fontSize: 14,
    fontWeight: '700',
  },
  hintBadge: {
    flexShrink: 1,
    minHeight: 36,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 14,
    borderRadius: borderRadius.full,
  },
  hintText: {
    flexShrink: 1,
    fontSize: 13,
    fontWeight: '600',
  },
});
