/** The body: muscles in any colour, with one see-through picture on top that adds light, shadow and fibres. */
import React, { useMemo } from 'react';
import { Image, ImageSourcePropType, StyleSheet, Text, View } from 'react-native';
import Svg, { Defs, G, Path, Pattern, Rect } from 'react-native-svg';
import { BODY_VIEWS, BodyViewName } from '../../data/bodyShapes';
import { Muscle, MUSCLE_LABEL } from '../../engine/profile';
import { useTheme } from '../../store/useTheme';
import { useUserStore } from '../../store/useUserStore';
import { SKIN, SORE, SORE_DARK, SORE_LIGHT, UNTRAINED } from './palette';

export type MuscleColors = Partial<Record<Muscle, string>>;

const SHADING: Record<BodyViewName, ImageSourcePropType> = {
    manFront: require('../../../assets/body/manFront.webp'),
    manBack: require('../../../assets/body/manBack.webp'),
    womanFront: require('../../../assets/body/womanFront.webp'),
    womanBack: require('../../../assets/body/womanBack.webp'),
};

/** The shading darkens everything a little, so the colours start brighter. Same number as in scripts/body-map/export.py. */
const LIFT = 1.16;
const scale = (hex: string, by: number) => {
    const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
    // Never past full brightness in one channel, that would wash the colour out.
    const factor = Math.min(by, 255 / Math.max(...rgb));
    return `#${rgb.map(c => Math.round(c * factor).toString(16).padStart(2, '0')).join('')}`;
};

export type Box = [left: number, top: number, width: number, height: number];

interface BodyFigureProps {
    view: BodyViewName;
    width: number;
    colors: MuscleColors;
    /** Shows only this part, in the units of the drawing. */
    box?: Box;
    /** Gets a white outline, the rest goes darker. */
    selected?: Muscle;
    onPress?: (muscle: Muscle) => void;
}

export const BodyFigure = React.memo(function BodyFigure({ view, width, colors, box, selected, onPress }: BodyFigureProps) {
    const body = BODY_VIEWS[view];
    const [x, y, w, h] = box ?? [0, 0, body.width, body.height];
    const zoom = width / w;
    const height = h * zoom;
    const viewBox = `${x} ${y} ${w} ${h}`;
    const muscles = Object.entries(body.muscles) as [Muscle, string][];
    const outline = selected && body.muscles[selected];
    return (
        <View style={{ width, height, overflow: 'hidden' }} accessible={!onPress} accessibilityRole="image" accessibilityLabel={`${view.endsWith('Back') ? 'Back' : 'Front'} of the body`}>
            <Svg width={width} height={height} viewBox={viewBox}>
                <Defs>
                    <Pattern id="sore" width={16} height={16} patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                        <Rect width={16} height={16} fill={SORE_DARK} />
                        <Rect width={8} height={16} fill={SORE_LIGHT} />
                    </Pattern>
                </Defs>
                <Path d={body.skin} fill={scale(SKIN, LIFT)} />
                {muscles.map(([muscle, d]) => {
                    const color = colors[muscle] ?? UNTRAINED;
                    const fill = color === SORE ? 'url(#sore)' : scale(color, selected && selected !== muscle ? LIFT * 0.6 : LIFT);
                    return (
                        <G key={muscle} onPress={onPress && (() => onPress(muscle))}>
                            {/* The thin line closes the hairline gaps between neighbours. */}
                            <Path d={d} fill={fill} stroke={color === SORE ? SORE_DARK : fill} strokeWidth={1.6} />
                        </G>
                    );
                })}
            </Svg>
            <View style={StyleSheet.absoluteFill} pointerEvents="none">
                <Image
                    source={SHADING[view]}
                    style={{ position: 'absolute', left: -x * zoom, top: -y * zoom, width: body.width * zoom, height: body.height * zoom }}
                    resizeMode="stretch"
                    fadeDuration={0}
                />
                {!!outline && (
                    <Svg width={width} height={height} viewBox={viewBox} style={StyleSheet.absoluteFill}>
                        <Path d={outline} fill="none" stroke="#F5F7FA" strokeWidth={4.5} strokeLinejoin="round" />
                    </Svg>
                )}
            </View>
        </View>
    );
});

/** The views that belong to the profile's gender. */
export function useBodyViews(): { front: BodyViewName; back: BodyViewName } {
    const female = useUserStore(s => s.user?.gender === 'female');
    return female ? { front: 'womanFront', back: 'womanBack' } : { front: 'manFront', back: 'manBack' };
}

/** Front and back next to each other, at the same scale. */
export function BodyPair({ width, colors, labels, onPress }: { width: number; colors: MuscleColors; labels?: boolean; onPress?: (muscle: Muscle) => void }) {
    const { colors: theme } = useTheme();
    const { front, back } = useBodyViews();
    const total = BODY_VIEWS[front].width + BODY_VIEWS[back].width;
    return (
        <View style={styles.pair}>
            {[front, back].map((view, i) => (
                <View key={view} style={styles.side}>
                    <BodyFigure view={view} width={(width * BODY_VIEWS[view].width) / total} colors={colors} onPress={onPress} />
                    {labels && <Text style={[styles.label, { color: theme.text.tertiary }]}>{i === 0 ? 'Front' : 'Back'}</Text>}
                </View>
            ))}
        </View>
    );
}

const FROM_BEHIND: Muscle[] = ['lats', 'upper_back', 'traps', 'lower_back', 'rear_delts', 'triceps', 'hamstrings', 'glutes', 'calves', 'abductors'];

/** One muscle up close, outlined. */
export function MuscleCloseUp({ muscle, width, height, colors }: { muscle: Muscle; width: number; height: number; colors: MuscleColors }) {
    const { front, back } = useBodyViews();
    const view = FROM_BEHIND.includes(muscle) ? back : front;
    const box = useMemo((): Box => {
        const body = BODY_VIEWS[view];
        const [left, top, right, bottom] = body.bounds[muscle] ?? [0, 0, body.width, body.height];
        const ratio = height / width;
        const w = Math.min(body.width, Math.max(body.width * 0.62, (right - left) * 1.35, ((bottom - top) * 1.25) / ratio));
        const h = w * ratio;
        return [(body.width - w) / 2, Math.max(0, Math.min(body.height - h, (top + bottom - h) / 2)), w, h];
    }, [view, muscle, width, height]);
    return (
        <View accessible accessibilityRole="image" accessibilityLabel={`${MUSCLE_LABEL[muscle]} on the body`}>
            <BodyFigure view={view} width={width} colors={colors} box={box} selected={muscle} />
        </View>
    );
}

const styles = StyleSheet.create({
    pair: { flexDirection: 'row', justifyContent: 'center' },
    side: { alignItems: 'center' },
    label: { fontSize: 12, marginTop: 4 },
});
