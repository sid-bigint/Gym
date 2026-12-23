import React, { useState, useRef, useEffect } from 'react';
import { View, Text, Modal, ScrollView, TouchableOpacity, StyleSheet, Dimensions, FlatList } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../store/useTheme';
import { fonts, spacing, borderRadius, modalTopPadding } from '../constants/theme';
import { EXERCISE_MEDIA_ATTRIBUTION, isGifUrl } from '../data/exerciseMedia';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
// Side padding of 20 plus the 1px tile border on each side.
const SLIDE_WIDTH = SCREEN_WIDTH - 42;

const Carousel = ({ images, colors }: any) => {
    const flatListRef = useRef<FlatList>(null);
    const [currentIndex, setCurrentIndex] = useState(0);

    useEffect(() => {
        if (!images || images.length <= 1) return;

        const interval = setInterval(() => {
            let nextIndex = currentIndex + 1;
            if (nextIndex >= images.length) {
                nextIndex = 0;
            }

            flatListRef.current?.scrollToIndex({
                index: nextIndex,
                animated: true
            });
            setCurrentIndex(nextIndex);
        }, 2000);

        return () => clearInterval(interval);
    }, [currentIndex, images]);

    if (!images || images.length === 0) {
        return (
            <View style={[styles.carouselContainer, { backgroundColor: colors.background.card, borderColor: colors.border.primary, alignItems: 'center', justifyContent: 'center' }]}>
                <Ionicons name="image-outline" size={48} color={colors.text.tertiary} />
                <Text style={{ marginTop: 8, color: colors.text.tertiary }}>No images available</Text>
            </View>
        );
    }

    return (
        <View style={[styles.carouselContainer, styles.carouselPhoto, { borderColor: colors.border.primary }]}>
            <FlatList
                ref={flatListRef}
                data={images}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                keyExtractor={(_, index) => index.toString()}
                renderItem={({ item }) => (
                    <View style={styles.carouselItem}>
                        <Image
                            source={{ uri: item }}
                            style={styles.carouselImage}
                            contentFit="contain"
                            transition={200}
                        />
                    </View>
                )}
                onMomentumScrollEnd={(ev) => {
                    const index = Math.round(ev.nativeEvent.contentOffset.x / SLIDE_WIDTH);
                    setCurrentIndex(index);
                }}
                getItemLayout={(_, index) => ({
                    length: SLIDE_WIDTH,
                    offset: SLIDE_WIDTH * index,
                    index,
                })}
            />
            {images.length > 1 && (
                <View style={styles.dotsContainer}>
                    {images.map((_: any, idx: number) => (
                        <View
                            key={idx}
                            style={[
                                styles.dot,
                                idx === currentIndex ? { backgroundColor: colors.accent.primary } : { backgroundColor: 'rgba(150,150,150,0.5)' }
                            ]}
                        />
                    ))}
                </View>
            )}
        </View>
    );
};

export const ExerciseDetailsModal = ({ visible, exercise, onClose }: any) => {
    const { colors } = useTheme();

    if (!exercise) return null;

    // Library exercises have [thumbnail, gif]: show the animated GIF here and keep the
    // thumbnail for lists. Custom exercises just show whatever images they have.
    const allImages: string[] = exercise.images || [];
    const gifs = allImages.filter(isGifUrl);
    const displayImages = gifs.length > 0 ? gifs : allImages;

    return (
        <Modal animationType="slide" presentationStyle="pageSheet" visible={visible} onRequestClose={onClose}>
            <View style={[styles.modalContainer, { backgroundColor: colors.background.primary }]}>
                <View style={styles.modalHeader}>
                    <TouchableOpacity
                        onPress={onClose}
                        style={[styles.closeModalButton, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}
                        accessibilityRole="button"
                        accessibilityLabel="Close"
                    >
                        <Ionicons name="close" size={22} color={colors.text.primary} />
                    </TouchableOpacity>
                </View>

                <ScrollView contentContainerStyle={styles.modalScroll}>
                    <Carousel images={displayImages} colors={colors} />
                    {gifs.length > 0 && (
                        <Text style={[styles.attribution, { color: colors.text.tertiary }]}>
                            {EXERCISE_MEDIA_ATTRIBUTION}
                        </Text>
                    )}

                    <Text style={[styles.modalTitle, { color: colors.text.primary }]}>{exercise.name}</Text>
                    <View style={styles.tagsContainer}>
                        <View style={[styles.modalBadge, { backgroundColor: colors.tint.accentBg }]}>
                            <Text style={[styles.modalBadgeText, { color: colors.tint.accentText }]}>{exercise.muscleGroup}</Text>
                        </View>
                        <View style={[styles.modalBadge, { backgroundColor: colors.tint.blueBg }]}>
                            <Text style={[styles.modalBadgeText, { color: colors.tint.blueText }]}>{exercise.type}</Text>
                        </View>
                        {!!exercise.target && (
                            <View style={[styles.modalBadge, { backgroundColor: colors.tint.orangeBg }]}>
                                <Text style={[styles.modalBadgeText, { color: colors.tint.orangeText }]}>{exercise.target}</Text>
                            </View>
                        )}
                    </View>

                    <View style={[styles.stepsCard, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                        <Text style={[styles.sectionHeader, { color: colors.text.primary }]}>How to do it</Text>
                        {exercise.instructions && exercise.instructions.length > 0 ? (
                            exercise.instructions.map((inst: string, idx: number) => (
                                <View key={idx} style={styles.instructionStep}>
                                    <View style={[styles.stepBadge, { backgroundColor: idx === 0 ? colors.accent.primary : colors.background.elevated }]}>
                                        <Text style={[styles.stepNumber, { color: idx === 0 ? colors.text.inverse : colors.text.primary }]}>{idx + 1}</Text>
                                    </View>
                                    <Text style={[styles.instructionText, { color: colors.text.secondary }]}>{inst}</Text>
                                </View>
                            ))
                        ) : (
                            <Text style={[styles.noInstructions, { color: colors.text.tertiary }]}>No instructions provided.</Text>
                        )}
                    </View>
                </ScrollView>
            </View>
        </Modal>
    );
};

const styles = StyleSheet.create({
    modalContainer: {
        flex: 1,
    },
    modalHeader: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: spacing.xl,
        paddingTop: modalTopPadding,
        paddingBottom: spacing.md,
    },
    closeModalButton: {
        width: 44,
        height: 44,
        borderRadius: 22,
        borderWidth: 1,
        alignItems: 'center',
        justifyContent: 'center',
    },
    modalScroll: {
        paddingHorizontal: spacing.xl,
        paddingBottom: 40,
    },
    carouselContainer: {
        width: SCREEN_WIDTH - 40,
        height: 320,
        borderRadius: 30,
        borderWidth: 1,
        overflow: 'hidden',
        position: 'relative',
    },
    // The library GIFs have a white background, so the tile is white in both themes.
    carouselPhoto: {
        backgroundColor: '#FFFFFF',
    },
    carouselItem: {
        width: SLIDE_WIDTH,
        height: 318,
        padding: spacing.md,
        alignItems: 'center',
        justifyContent: 'center',
    },
    carouselImage: {
        width: '100%',
        height: '100%',
    },
    dotsContainer: {
        position: 'absolute',
        bottom: 15,
        width: '100%',
        flexDirection: 'row',
        justifyContent: 'center',
        gap: 8,
    },
    dot: {
        width: 8,
        height: 8,
        borderRadius: 4,
    },
    attribution: {
        textAlign: 'center',
        fontSize: 11,
        marginTop: spacing.sm,
    },
    modalTitle: {
        fontFamily: fonts.heading,
        fontSize: 30,
        lineHeight: 36,
        marginTop: 14,
    },
    tagsContainer: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: spacing.sm,
        marginTop: 10,
        marginBottom: 14,
    },
    modalBadge: {
        paddingHorizontal: spacing.md,
        paddingVertical: 6,
        borderRadius: borderRadius.full,
    },
    modalBadgeText: {
        fontSize: 13,
        fontWeight: '600',
    },
    stepsCard: {
        borderWidth: 1,
        borderRadius: 26,
        padding: spacing.lg,
        gap: spacing.md,
    },
    sectionHeader: {
        fontFamily: fonts.heading,
        fontSize: 18,
    },
    instructionStep: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: spacing.md,
    },
    stepBadge: {
        minWidth: 26,
        height: 26,
        borderRadius: 13,
        alignItems: 'center',
        justifyContent: 'center',
    },
    stepNumber: {
        fontSize: 13,
        fontWeight: '700',
    },
    instructionText: {
        flex: 1,
        fontSize: 15,
        lineHeight: 23,
    },
    noInstructions: {
        fontSize: 14,
    },
});
