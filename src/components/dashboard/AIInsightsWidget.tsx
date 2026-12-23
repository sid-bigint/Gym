import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../../store/useTheme';
import { fonts } from '../../constants/theme';
import { InsightEngine, Insight } from '../../services/InsightEngine';

export function AIInsightsWidget() {
    const { colors } = useTheme();
    const [insights, setInsights] = useState<Insight[]>([]);
    const [loading, setLoading] = useState(true);
    const fadeAnim = React.useRef(new Animated.Value(0)).current;

    useEffect(() => {
        let isMounted = true;
        
        async function fetchInsights() {
            setLoading(true);
            try {
                const generated = await InsightEngine.generateWeeklyInsights();
                if (isMounted) {
                    setInsights(generated);
                    Animated.timing(fadeAnim, {
                        toValue: 1,
                        duration: 500,
                        useNativeDriver: true
                    }).start();
                }
            } catch (e) {
                console.warn('Failed to load insights', e);
            } finally {
                if (isMounted) setLoading(false);
            }
        }

        fetchInsights();

        return () => { isMounted = false; };
    }, []);

    if (loading || insights.length === 0) return null;

    const getIconForType = (type: Insight['type']) => {
        switch(type) {
            case 'performance': return 'trending-up';
            case 'habit': return 'calendar';
            case 'nutrition': return 'restaurant';
            case 'celebration': return 'star';
            default: return 'bulb';
        }
    };

    const getTintForType = (type: Insight['type']) => {
        const { tint } = colors;
        switch(type) {
            case 'performance': return { bg: tint.blueBg, fg: tint.blueText };
            case 'habit': return { bg: tint.orangeBg, fg: tint.orangeText };
            case 'celebration': return { bg: tint.purpleBg, fg: tint.purpleText };
            default: return { bg: tint.accentBg, fg: tint.accentText };
        }
    };

    return (
        <Animated.View style={{ opacity: fadeAnim }}>
            <View style={[styles.container, { backgroundColor: colors.background.card, borderColor: colors.border.primary }]}>
                <View style={styles.header}>
                    <View style={styles.headerLeft}>
                        <Ionicons name="sparkles" size={16} color={colors.tint.purpleText} />
                        <Text style={[styles.headerTitle, { color: colors.text.primary }]}>AI insights</Text>
                    </View>
                    <Text style={[styles.headerSubtitle, { color: colors.text.tertiary }]}>Updated today</Text>
                </View>

                <View style={styles.insightList}>
                    {insights.map((insight, idx) => (
                        <View key={insight.id} style={[
                            styles.insightCard, 
                            { borderTopWidth: idx > 0 ? 1 : 0, borderColor: colors.border.primary }
                        ]}>
                            <View style={styles.iconCol}>
                                <View style={[styles.iconBox, { backgroundColor: getTintForType(insight.type).bg }]}>
                                    <Ionicons name={getIconForType(insight.type)} size={20} color={getTintForType(insight.type).fg} />
                                </View>
                            </View>
                            <View style={styles.contentCol}>
                                <Text style={[styles.insightTitle, { color: colors.text.primary }]}>
                                    {insight.title}
                                </Text>
                                <Text style={[styles.insightMessage, { color: colors.text.secondary }]}>
                                    {insight.message}
                                </Text>
                                {insight.actionable_advice && (
                                    <View style={[styles.adviceBox, { backgroundColor: colors.background.elevated }]}>
                                        <Text style={[styles.adviceText, { color: getTintForType(insight.type).fg }]}>
                                            <Text style={{fontWeight: '800'}}>Tip:</Text> {insight.actionable_advice}
                                        </Text>
                                    </View>
                                )}
                            </View>
                        </View>
                    ))}
                </View>
            </View>
        </Animated.View>
    );
}

const styles = StyleSheet.create({
    container: { padding: 16, borderRadius: 24, borderWidth: 1 },
    header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
    headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    headerTitle: { fontFamily: fonts.heading, fontSize: 17 },
    headerSubtitle: { fontSize: 12 },
    insightList: { flexDirection: 'column' },
    insightCard: { flexDirection: 'row', paddingVertical: 12, gap: 12 },
    iconCol: { paddingTop: 2 },
    iconBox: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    contentCol: { flex: 1 },
    insightTitle: { fontSize: 15, fontWeight: '600', marginBottom: 4 },
    insightMessage: { fontSize: 13, lineHeight: 18, marginBottom: 8 },
    adviceBox: { padding: 10, borderRadius: 14 },
    adviceText: { fontSize: 12, fontWeight: '500', lineHeight: 16 },
});
