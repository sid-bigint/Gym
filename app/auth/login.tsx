import { BrandMark } from '../../src/components/BrandMark';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
    View, Text, StyleSheet, TouchableOpacity,
    ActivityIndicator, Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAuthStore } from '../../src/store/useAuthStore';
import { useUserStore } from '../../src/store/useUserStore';
import { useAlertStore } from '../../src/store/useAlertStore';
import { useTheme } from '../../src/store/useTheme';
import { borderRadius, fonts, getThemeColors } from '../../src/constants/theme';
import { configureGoogleSignIn, isGoogleAuthAvailable, signInWithGoogleNative } from '../../src/services/authService';
import { CloudSyncService } from '../../src/services/cloudSyncService';
import { askWhichDataToKeep } from '../../src/services/accountDataPrompt';

export default function LoginScreen() {
    const { colors } = useTheme();
    const s = useMemo(() => createStyles(colors), [colors]);
    const { user, isAuthenticated } = useAuthStore();
    const { updateProfile, tempProfileData, setTempProfileData } = useUserStore();
    const signInAsGuest = useAuthStore((s) => s.signInAsGuest);
    const [isGuestLoading, setIsGuestLoading] = useState(false);
    const [isGoogleLoading, setIsGoogleLoading] = useState(false);
    const [isGoogleReady, setIsGoogleReady] = useState(false);

    // Animations
    const logoScale = useRef(new Animated.Value(0.7)).current;
    const logoOpacity = useRef(new Animated.Value(0)).current;
    const cardY = useRef(new Animated.Value(30)).current;
    const cardOpacity = useRef(new Animated.Value(0)).current;
    const handledUser = useRef<string | null>(null);
    const guestArrowX = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        // Logo pop
        Animated.parallel([
            Animated.spring(logoScale, { toValue: 1, tension: 80, friction: 8, useNativeDriver: true }),
            Animated.timing(logoOpacity, { toValue: 1, duration: 400, useNativeDriver: true }),
        ]).start();

        // Card slide up
        Animated.parallel([
            Animated.timing(cardY, { toValue: 0, duration: 500, delay: 150, useNativeDriver: true }),
            Animated.timing(cardOpacity, { toValue: 1, duration: 500, delay: 150, useNativeDriver: true }),
        ]).start();
    }, []);

    useEffect(() => {
        // Once per login: the user object can be replaced while this is still running
        if (isAuthenticated && user && handledUser.current !== user.id) {
            handledUser.current = user.id;
            handlePostLoginNavigation();
        }
    }, [isAuthenticated, user]);

    useEffect(() => {
        try {
            if (!isGoogleAuthAvailable()) { setIsGoogleReady(false); return; }
            configureGoogleSignIn();
            setIsGoogleReady(true);
        } catch (e) {
            setIsGoogleReady(false);
        }
    }, []);

    const openApp = async () => {
        const profile = useUserStore.getState().user;
        if (!profile || !profile.name || profile.name === 'User') {
            router.replace('/onboarding');
            return;
        }
        if (user && !user.isAnonymous && user.picture) {
            await useUserStore.getState().updateProfile({ picture: user.picture });
        }
        router.replace('/(tabs)');
    };

    const handlePostLoginNavigation = async () => {
        const status = await CloudSyncService.prepareAccount();

        if (status === 'failed') {
            useAlertStore.getState().showAlert(
                'Could not check your backup',
                'Check your internet connection. If you continue, your online backup stays safe and is checked again later.',
                [
                    { text: 'Continue', style: 'cancel', onPress: openApp },
                    { text: 'Try again', onPress: handlePostLoginNavigation },
                ]
            );
            return;
        }

        if (status === 'restored') await useUserStore.getState().loadUser();

        if (tempProfileData) {
            await updateProfile({
                ...tempProfileData,
                name: tempProfileData.name?.trim() || 'Guest User',
                picture: user?.picture || null,
            });
            setTempProfileData(null);
        }

        if (status === 'ready') CloudSyncService.scheduleBackup('google-login');
        await openApp();
        if (status === 'ask') askWhichDataToKeep();
    };

    const handleGoogleSignIn = async () => {
        if (!isGoogleReady) {
            useAlertStore.getState().showAlert('Build Required', 'Google login requires the installed build, not Expo Go.');
            return;
        }
        setIsGoogleLoading(true);
        try { await signInWithGoogleNative(); }
        catch (e) {
            useAlertStore.getState().showAlert('Error', e instanceof Error ? e.message : 'Google Login Failed.');
        } finally { setIsGoogleLoading(false); }
    };

    const handleGuestLogin = async () => {
        setIsGuestLoading(true);
        try { await signInAsGuest(); }
        catch (e) { useAlertStore.getState().showAlert('Error', 'Could not sign in as guest.'); }
        finally { setIsGuestLoading(false); }
    };

    const animateGuestIn = () =>
        Animated.timing(guestArrowX, { toValue: 4, duration: 150, useNativeDriver: true }).start();
    const animateGuestOut = () =>
        Animated.timing(guestArrowX, { toValue: 0, duration: 150, useNativeDriver: true }).start();

    const isLoading = isGuestLoading || isGoogleLoading;

    return (
        <View style={s.container}>
            <View style={s.content}>
                {/* Logo */}
                <Animated.View style={[s.logoWrap, {
                    opacity: logoOpacity,
                    transform: [{ scale: logoScale }],
                }]}>
                    <View style={s.iconWrap}>
                        <BrandMark size={88} color={colors.accent.primary} />
                    </View>
                    <Text style={s.logoName}>Atheon</Text>
                    <Text style={s.logoTag}>Train smart · Stay consistent</Text>
                </Animated.View>

                {/* Card */}
                <Animated.View style={[s.card, {
                    opacity: cardOpacity,
                    transform: [{ translateY: cardY }],
                }]}>
                    <Text style={s.cardHeading}>Get started</Text>
                    <Text style={s.cardSub}>Workouts, food and progress in one place</Text>

                    {/* Feature pills */}
                    <View style={s.pills}>
                        {['Workout tracking', 'Smart plans', 'Analytics'].map((p) => (
                            <View key={p} style={s.pill}>
                                <Text style={s.pillText}>{p}</Text>
                            </View>
                        ))}
                    </View>

                    {/* Google button */}
                    <TouchableOpacity
                        style={[s.btn, s.btnGoogle]}
                        onPress={handleGoogleSignIn}
                        disabled={isLoading || !isGoogleReady}
                        activeOpacity={0.88}
                    >
                        {isGoogleLoading ? (
                            <ActivityIndicator color={colors.text.inverse} />
                        ) : (
                            <>
                                <Ionicons name="logo-google" size={18} color={colors.text.inverse} />
                                <Text style={s.googleText}>Continue with Google</Text>
                            </>
                        )}
                    </TouchableOpacity>

                    {/* Divider */}
                    <View style={s.divider}>
                        <View style={s.divLine} />
                        <Text style={s.orText}>or</Text>
                        <View style={s.divLine} />
                    </View>

                    {/* Guest button */}
                    <TouchableOpacity
                        style={[s.btn, s.btnGuest]}
                        onPress={handleGuestLogin}
                        onPressIn={animateGuestIn}
                        onPressOut={animateGuestOut}
                        disabled={isLoading}
                        activeOpacity={0.88}
                    >
                        {isGuestLoading ? (
                            <ActivityIndicator color={colors.tint.accentText} />
                        ) : (
                            <>
                                <Ionicons name="person-outline" size={16} color={colors.tint.accentText} />
                                <Text style={s.guestText}>Continue as guest</Text>
                                <Animated.View style={{ transform: [{ translateX: guestArrowX }] }}>
                                    <Ionicons name="arrow-forward" size={14} color={colors.tint.accentText} />
                                </Animated.View>
                            </>
                        )}
                    </TouchableOpacity>
                </Animated.View>

                {/* Footer */}
                <Text style={s.footer}>
                    By continuing you agree to our{' '}
                    <Text style={s.footerLink}>Terms</Text> &{' '}
                    <Text style={s.footerLink}>Privacy Policy</Text>
                </Text>
            </View>
        </View>
    );
}

const createStyles = (colors: ReturnType<typeof getThemeColors>) => StyleSheet.create({
    container: { flex: 1, backgroundColor: colors.background.primary },
    content: { flex: 1, justifyContent: 'center', paddingHorizontal: 20 },

    // Logo
    logoWrap: { alignItems: 'center', marginBottom: 36 },
    iconWrap: { marginBottom: 20 },
    logoName: { fontFamily: fonts.heading, fontSize: 38, lineHeight: 44, letterSpacing: 0.5, color: colors.text.primary },
    logoTag: { fontSize: 14, color: colors.text.tertiary, marginTop: 4 },

    // Card
    card: {
        backgroundColor: colors.background.card,
        borderRadius: 26, padding: 18,
        borderWidth: 1, borderColor: colors.border.primary,
    },
    cardHeading: { fontFamily: fonts.heading, fontSize: 20, color: colors.text.primary, marginBottom: 4 },
    cardSub: { fontSize: 14, color: colors.text.tertiary, marginBottom: 16 },

    pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 20 },
    pill: {
        backgroundColor: colors.tint.accentBg, borderRadius: borderRadius.full,
        paddingHorizontal: 12, paddingVertical: 6,
    },
    pillText: { fontSize: 12, color: colors.tint.accentText, fontWeight: '600' },

    btn: {
        height: 52, borderRadius: borderRadius.full,
        flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10,
    },
    btnGoogle: { backgroundColor: colors.accent.primary },
    googleText: { color: colors.text.inverse, fontSize: 16, fontWeight: '700' },

    divider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 14 },
    divLine: { flex: 1, height: 1, backgroundColor: colors.border.primary },
    orText: { fontSize: 12, color: colors.text.tertiary },

    btnGuest: { backgroundColor: colors.tint.accentBg },
    guestText: { color: colors.tint.accentText, fontSize: 16, fontWeight: '700' },

    footer: { textAlign: 'center', marginTop: 20, fontSize: 12, color: colors.text.tertiary, lineHeight: 18 },
    footerLink: { color: colors.text.secondary },
});
