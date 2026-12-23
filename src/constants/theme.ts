import { Platform, StatusBar } from 'react-native';

// Theme system with light and dark modes
export type ThemeMode = 'light' | 'dark' | 'system';
export type ThemeType = 'neon' | 'purple' | 'blue' | 'green' | 'red' | 'pink' | 'yellow' | 'black' | 'orange' | 'teal' | 'cyan' | 'rose';

export const accentColors = {
    // The Atheon brand look: near-black on light, near-white on dark
    black: { primary: '#16191D', secondary: '#F5F7FA', tertiary: '#C9D1DC' },
    neon: { primary: '#3DDC84', secondary: '#6BF0A6', tertiary: '#A8F5C9' },
    blue: { primary: '#3B82F6', secondary: '#60A5FA', tertiary: '#93C5FD' },
    green: { primary: '#10B981', secondary: '#34D399', tertiary: '#6EE7B7' },
    red: { primary: '#EF4444', secondary: '#F87171', tertiary: '#FCA5A5' },
    pink: { primary: '#EC4899', secondary: '#F472B6', tertiary: '#F9A8D4' },
    yellow: { primary: '#F59E0B', secondary: '#FBBF24', tertiary: '#FDE68A' },
    purple: { primary: '#8B5CF6', secondary: '#A78BFA', tertiary: '#C4B5FD' },
    orange: { primary: '#F97316', secondary: '#FB923C', tertiary: '#FDBA74' },
    teal: { primary: '#14B8A6', secondary: '#2DD4BF', tertiary: '#5EEAD4' },
    cyan: { primary: '#06B6D4', secondary: '#22D3EE', tertiary: '#67E8F9' },
    rose: { primary: '#F43F5E', secondary: '#FB7185', tertiary: '#FDA4AF' },
};

const channels = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));

/** Blends two hex colours; amount 0 keeps the first, 1 gives the second. */
const mix = (from: string, to: string, amount: number) => {
    const target = channels(to);
    return '#' + channels(from)
        .map((c, i) => Math.round(c + (target[i] - c) * amount).toString(16).padStart(2, '0'))
        .join('');
};

/** Text colour that reads best on a filled accent surface: white, or a very dark shade of the accent. */
const textOn = (accent: string) => {
    const [r, g, b] = channels(accent).map(c => {
        const v = c / 255;
        return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
    });
    const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return luminance > 0.22 ? mix(accent, '#000000', 0.88) : '#FFFFFF';
};

/** Soft surfaces and text that follow the chosen accent. */
const accentTints = (accent: string, surface: string, isLight: boolean) => {
    const onAccent = textOn(accent);
    return {
        accentBg: mix(accent, surface, isLight ? 0.87 : 0.84),
        accentText: isLight ? mix(accent, '#000000', 0.2) : accent,
        accentBorder: mix(accent, surface, 0.62),
        onAccent,
        heroSub: mix(onAccent, accent, 0.18),
    };
};

export const getThemeColors = (mode: 'light' | 'dark', type: ThemeType = 'black') => {
    const base = accentColors[type] ?? accentColors.black;
    // Neon green is too light for text on white, so light mode uses a deeper green.
    const accent = mode === 'light' && type === 'neon'
        ? { primary: '#12A150', secondary: '#3DDC84', tertiary: '#A8F5C9' }
        : base;

    if (mode === 'light') {
        return {
            background: {
                primary: '#FFFFFF',
                secondary: '#F5F5F7',
                card: '#FFFFFF',
                elevated: '#F9F9FB',
            },
            accent: {
                ...accent,
                success: '#10B981',
                warning: '#F59E0B',
                error: '#EF4444',
            },
            text: {
                primary: '#1F2937',
                secondary: '#4B5563',
                tertiary: '#6B7280',
                disabled: '#9CA3AF',
                inverse: textOn(accent.primary),
            },
            border: {
                primary: '#E5E7EB',
                secondary: '#F3F4F6',
                accent: accent.primary,
            },
            status: {
                active: accent.primary,
                inactive: '#9CA3AF',
                completed: '#10B981',
                info: '#3B82F6',
                error: '#EF4444',
            },
            nutrition: {
                protein: '#CF3458',
                carbs: '#9A6700',
                fats: '#1F5FD0',
                calories: accent.primary,
            },
            // Tinted surfaces for icon tiles, chips and badges (soft background + readable text).
            tint: {
                ...accentTints(accent.primary, '#FFFFFF', true),
                orangeBg: '#FFF1DE', orangeText: '#B35A00',
                blueBg: '#E3EEFF', blueText: '#1F5FD0',
                // Leans to magenta so it stays apart from the purple accent
                purpleBg: '#FDE7F6', purpleText: '#B0268C',
                redBg: '#FFE8E5', redText: '#B42318', redBorder: '#F4B9B2',
            },
            tabBar: '#FFFFFF',
        };
    }

    // Dark mode: near-black surfaces with a bright accent (the "Atheon dark" design).
    const isNeon = type === 'neon';
    const darkAccent = isNeon ? accent.primary : accent.secondary; // lighter version reads better on dark
    return {
        background: {
            primary: '#0B0D10',
            secondary: '#0F1216',
            card: '#14181D',
            elevated: '#1C2229',
        },
        accent: {
            primary: darkAccent,
            secondary: isNeon ? accent.secondary : accent.tertiary,
            tertiary: '#FFFFFF',
            success: '#3DDC84',
            warning: '#FFA94D',
            error: '#FF6B6B',
        },
        text: {
            primary: '#F5F7FA',
            secondary: '#C9D1DC',
            tertiary: '#9AA4B2',
            disabled: '#4A5563',
            inverse: textOn(darkAccent),
        },
        border: {
            primary: '#232A33',
            secondary: '#1C2229',
            accent: darkAccent,
        },
        status: {
            active: darkAccent,
            inactive: '#4A5563',
            completed: '#3DDC84',
            info: '#6EA8FF',
            error: '#FF6B6B',
        },
        nutrition: {
            protein: '#FF7A90',
            carbs: '#F5C542',
            fats: '#6EA8FF',
            calories: darkAccent,
        },
        tint: {
            ...accentTints(darkAccent, '#14181D', false),
            orangeBg: '#2A1A0C', orangeText: '#FFA94D',
            blueBg: '#14233F', blueText: '#6EA8FF',
            purpleBg: '#2E1528', purpleText: '#F08CD8',
            redBg: '#2A1210', redText: '#FF8A80', redBorder: '#5A1F1B',
        },
        tabBar: '#0F1216',
    };
};

// Header top padding for full-screen modals: on Android they start behind the status bar.
export const modalTopPadding = Platform.OS === 'android' ? (StatusBar.currentHeight ?? 24) + 12 : 20;

// Heading font loaded in app/_layout.tsx (falls back to the system font until loaded).
export const fonts = {
    heading: 'SpaceGrotesk_700Bold',
    headingMedium: 'SpaceGrotesk_500Medium',
};

// Default static themes (keeping for compatibility)
export const lightTheme = getThemeColors('light', 'black');
export const darkTheme = getThemeColors('dark', 'black');

export const spacing = {
    xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32,
};

export const borderRadius = {
    sm: 8, md: 12, lg: 16, xl: 20, full: 9999,
};

export const shadows = {
    sm: { shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 2 },
    md: { shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 8, elevation: 4 },
    lg: { shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.2, shadowRadius: 12, elevation: 8 },
};

export const colors = darkTheme;
