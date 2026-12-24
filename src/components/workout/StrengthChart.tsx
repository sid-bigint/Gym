/** One line for one exercise. Slide a finger over it to read any workout. */
import { format } from 'date-fns';
import React, { useMemo, useState } from 'react';
import { GestureResponderEvent, StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg';
import { fonts } from '../../constants/theme';
import { axisTicks, Measure, MEASURE_TEXT, TrendPoint } from '../../engine/trend';
import { useTheme } from '../../store/useTheme';

const HEIGHT = 200;
const TOP = 26;
const BOTTOM = 26;
const LEFT = 36;
const RIGHT = 18;

export const setText = (set: { weight: number; reps: number }, measure: Measure) =>
    measure === 'minutes' ? `${set.reps} min`
        : measure === 'seconds' ? `${set.weight > 0 ? `${set.weight} kg × ` : ''}${set.reps} sec`
        : set.weight > 0 ? `${set.weight} kg × ${set.reps}` : `${set.reps} reps`;

export function StrengthChart({ points, measure }: { points: TrendPoint[]; measure: Measure }) {
    const { colors } = useTheme();
    const [width, setWidth] = useState(0);
    const [picked, setPicked] = useState<number | null>(null);

    const plot = useMemo(() => {
        const times = points.map(p => new Date(p.date).getTime());
        const ticks = axisTicks(points.map(p => p.value));
        const [low, high] = [ticks[0], ticks[ticks.length - 1]];
        const span = times[times.length - 1] - times[0];
        // Real distances in time: three weeks without training look like three weeks.
        const x = (i: number) => (span === 0 ? (LEFT + width - RIGHT) / 2 : LEFT + ((times[i] - times[0]) / span) * (width - LEFT - RIGHT));
        const y = (v: number) => TOP + ((high - v) / (high - low)) * (HEIGHT - TOP - BOTTOM);
        return { ticks, y, dots: points.map((p, i) => ({ x: x(i), y: y(p.value) })) };
    }, [points, width]);

    if (points.length === 0) return null;
    const last = points.length - 1;
    const index = picked !== null && picked <= last ? picked : null;
    const shown = points[index ?? last];
    const bestIndex = points.reduce((a, p, i) => (p.value > points[a].value ? i : a), 0);
    const line = plot.dots.map((d, i) => `${i ? 'L' : 'M'}${d.x} ${d.y}`).join(' ');
    const floor = HEIGHT - BOTTOM;

    const pick = (event: GestureResponderEvent) => {
        const at = event.nativeEvent.locationX;
        setPicked(plot.dots.reduce((a, d, i) => (Math.abs(d.x - at) < Math.abs(plot.dots[a].x - at) ? i : a), 0));
    };
    // While sliding, the value sits above the chart where no line can run through it.
    const label = (i: number, text: string) => (
        <SvgText
            x={plot.dots[i].x} y={i === index ? TOP - 12 : plot.dots[i].y - 11} fill={colors.text.primary} fontSize={13} fontFamily={fonts.heading}
            textAnchor={plot.dots[i].x > width - 50 ? 'end' : plot.dots[i].x < LEFT + 24 ? 'start' : 'middle'}
        >{text}</SvgText>
    );
    const showBest = index === null && bestIndex !== last && Math.abs(plot.dots[bestIndex].x - plot.dots[last].x) > 70;

    return (
        <View>
            <View style={styles.readout}>
                <Text style={[styles.readDate, { color: colors.text.secondary }]}>{index === null ? 'Last workout, ' : ''}{format(new Date(shown.date), 'd MMM yyyy')}</Text>
                <Text style={[styles.readSet, { color: colors.text.primary }]}>{setText(shown.best, measure)}</Text>
            </View>
            <View
                onLayout={e => setWidth(e.nativeEvent.layout.width)}
                onStartShouldSetResponder={() => points.length > 1}
                onMoveShouldSetResponder={() => points.length > 1}
                onResponderGrant={pick}
                onResponderMove={pick}
                onResponderRelease={() => setPicked(null)}
                onResponderTerminate={() => setPicked(null)}
                accessible
                accessibilityRole="image"
                accessibilityLabel={`${MEASURE_TEXT[measure].caption} over ${points.length} workouts, from ${points[0].value} to ${points[last].value} ${MEASURE_TEXT[measure].unit}. Best ${points[bestIndex].value}.`}
            >
                {width > 0 ? (
                    <Svg width={width} height={HEIGHT} pointerEvents="none">
                        {plot.ticks.map(t => (
                            <React.Fragment key={t}>
                                <Line x1={LEFT} x2={width - RIGHT + 6} y1={plot.y(t)} y2={plot.y(t)} stroke={colors.border.primary} strokeWidth={1} />
                                <SvgText x={LEFT - 8} y={plot.y(t) + 4} fill={colors.text.tertiary} fontSize={12} textAnchor="end">{t}</SvgText>
                            </React.Fragment>
                        ))}
                        {points.length > 1 && <Path d={`${line} L${plot.dots[last].x} ${floor} L${plot.dots[0].x} ${floor} Z`} fill={colors.accent.primary} fillOpacity={0.08} />}
                        {points.length > 1 && <Path d={line} stroke={colors.accent.primary} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" fill="none" />}
                        {index !== null && <Line x1={plot.dots[index].x} x2={plot.dots[index].x} y1={TOP - 8} y2={floor} stroke={colors.text.tertiary} strokeWidth={1} />}
                        {plot.dots.map((d, i) => {
                            const strong = i === (index ?? last);
                            // With many workouts only the ones that matter keep a dot.
                            if (!strong && i !== bestIndex && points.length > 14) return null;
                            return <Circle key={points[i].sessionId} cx={d.x} cy={d.y} r={strong ? 6 : 4} fill={colors.accent.primary} stroke={colors.background.card} strokeWidth={2} />;
                        })}
                        {label(index ?? last, `${shown.value} ${MEASURE_TEXT[measure].unit}`)}
                        {showBest && label(bestIndex, `Best ${points[bestIndex].value}`)}
                        <SvgText x={points.length > 1 ? LEFT : plot.dots[0].x} y={HEIGHT - 6} fill={colors.text.tertiary} fontSize={12} textAnchor={points.length > 1 ? 'start' : 'middle'}>{format(new Date(points[0].date), 'd MMM')}</SvgText>
                        {points.length > 1 && <SvgText x={width - RIGHT + 6} y={HEIGHT - 6} fill={colors.text.tertiary} fontSize={12} textAnchor="end">{format(new Date(points[last].date), 'd MMM')}</SvgText>}
                    </Svg>
                ) : <View style={{ height: HEIGHT }} />}
            </View>
        </View>
    );
}

/** Tiny version for lists: only the shape and where it ends. */
export function Sparkline({ values, width = 72, height = 30 }: { values: number[]; width?: number; height?: number }) {
    const { colors } = useTheme();
    if (values.length < 2) return <View style={{ width, height }} />;
    const low = Math.min(...values), high = Math.max(...values);
    const x = (i: number) => 4 + (i / (values.length - 1)) * (width - 8);
    const y = (v: number) => (high === low ? height / 2 : 4 + ((high - v) / (high - low)) * (height - 8));
    return (
        <Svg width={width} height={height} pointerEvents="none">
            <Path d={values.map((v, i) => `${i ? 'L' : 'M'}${x(i)} ${y(v)}`).join(' ')} stroke={colors.text.tertiary} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" fill="none" />
            <Circle cx={x(values.length - 1)} cy={y(values[values.length - 1])} r={4} fill={colors.accent.primary} />
        </Svg>
    );
}

const styles = StyleSheet.create({
    readout: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 10 },
    readDate: { fontSize: 13, flex: 1 },
    readSet: { fontFamily: fonts.heading, fontSize: 15 },
});
