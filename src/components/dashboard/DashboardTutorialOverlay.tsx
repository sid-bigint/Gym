/**
 * Dashboard-specific tutorial overlay.
 * Re-exports the shared TutorialOverlay with Dashboard-specific step configs.
 */
export { TutorialOverlay, type TourStepConfig } from './TutorialOverlay';

import { TourStepConfig } from './TutorialOverlay';

// Step numbers are tied to the TourHighlightWrapper checks in app/(tabs)/index.tsx
export const DASHBOARD_TOUR_STEPS: TourStepConfig[] = [
  {
    title: 'Your home screen',
    description: 'This is your fitness hub. See your name, daily streak, and profile at a glance.',
    icon: 'home',
  },
  {
    title: 'Nutrition and weight',
    description: 'Track your calories and macros, see your last lift, and log your weight. The Food tab has the full meal log.',
    icon: 'restaurant',
  },
  {
    title: 'Muscle recovery',
    description: 'Your interactive muscle map shows fatigue and recovery levels after each workout.',
    icon: 'body',
  },
  {
    title: 'Up next',
    description: 'Your next workout waits here. Start it with one tap, or choose a routine if you have not set one up yet.',
    icon: 'play-circle',
  },
  {
    title: 'Workout history',
    description: 'Your recent workouts show here. Open the Progress tab for all of them, or the Workouts tab to start a new session.',
    icon: 'barbell',
  },
];
