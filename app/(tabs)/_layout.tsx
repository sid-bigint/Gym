import { withLayoutContext } from 'expo-router';
import { createMaterialTopTabNavigator } from '@react-navigation/material-top-tabs';
import { Ionicons } from '@expo/vector-icons';
import { GlobalTimer } from '../../src/components/GlobalTimer';
import { useTheme } from '../../src/store/useTheme';
import { Platform, View } from 'react-native';

const { Navigator } = createMaterialTopTabNavigator();
const SwipeTabs = withLayoutContext(Navigator);

type IconName = React.ComponentProps<typeof Ionicons>['name'];

export default function TabsLayout() {
    const { colors } = useTheme();

    // Active tab: icon sits in a soft accent pill (the dark redesign's tab bar).
    const tabIcon = (on: IconName, off: IconName) =>
        ({ color, focused }: { color: string; focused: boolean }) => (
            <View
                style={{
                    width: 52,
                    height: 30,
                    borderRadius: 15,
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: focused ? colors.tint.accentBg : 'transparent',
                }}
            >
                <Ionicons name={focused ? on : off} size={22} color={color} />
            </View>
        );

    return (
        <>
            <GlobalTimer />
            <SwipeTabs
                tabBarPosition="bottom"
                screenOptions={{
                    tabBarActiveTintColor: colors.tint.accentText,
                    tabBarInactiveTintColor: colors.text.tertiary,
                    tabBarStyle: {
                        backgroundColor: colors.tabBar,
                        borderTopWidth: 1,
                        borderTopColor: colors.border.primary,
                        height: Platform.OS === 'ios' ? 92 : 80,
                        paddingBottom: Platform.OS === 'ios' ? 26 : 14,
                        paddingTop: 6,
                        elevation: 0,
                        shadowOpacity: 0,
                    },
                    tabBarIndicatorStyle: { height: 0 },
                    tabBarLabelStyle: {
                        fontSize: 11,
                        fontWeight: '600',
                        textTransform: 'none',
                        margin: 0,
                        padding: 0,
                        marginTop: 4,
                    },
                    tabBarItemStyle: {
                        padding: 0,
                        justifyContent: 'center',
                        alignItems: 'center',
                    },
                    tabBarPressColor: 'transparent',
                    tabBarShowIcon: true,
                    swipeEnabled: true,
                }}
            >
                <SwipeTabs.Screen name="index" options={{ title: 'Home', tabBarIcon: tabIcon('home', 'home-outline') }} />
                <SwipeTabs.Screen name="routines" options={{ title: 'Workouts', tabBarIcon: tabIcon('barbell', 'barbell-outline') }} />
                <SwipeTabs.Screen name="nutrition" options={{ title: 'Food', tabBarIcon: tabIcon('restaurant', 'restaurant-outline') }} />
                <SwipeTabs.Screen name="history" options={{ title: 'Progress', tabBarIcon: tabIcon('analytics', 'analytics-outline') }} />
                <SwipeTabs.Screen name="settings" options={{ title: 'Profile', tabBarIcon: tabIcon('person', 'person-outline') }} />
            </SwipeTabs>
        </>
    );
}
