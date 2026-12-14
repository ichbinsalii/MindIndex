import { Tabs } from 'expo-router';
import { ChartNoAxesCombined, CircleUserRound, ScanLine, Sun, Timer } from 'lucide-react-native';
import { View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { fontFamily, useTheme } from '@/design-system';
import { t } from '@/i18n';

export default function TabsLayout() {
  const { color } = useTheme();
  const { fontScale } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const icon = (Icon: typeof Sun) => {
    function TabIcon({ color: c, focused }: { color: unknown; focused: boolean }) {
      return (
        <View style={{ alignItems: 'center' }}>
          {focused && <View style={{ position: 'absolute', top: -10, width: 24, height: 2, backgroundColor: color.accent }} />}
          <Icon size={21} color={String(c)} strokeWidth={focused ? 2 : 1.65} />
        </View>
      );
    }
    return TabIcon;
  };
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: color.accent,
        tabBarInactiveTintColor: color.textTertiary,
        tabBarStyle: {
          backgroundColor: color.bg,
          borderTopColor: color.hairline,
          borderTopWidth: 1,
          elevation: 0,
          // Explicit height: the default clips descenders (g, y, ç) of the labels on some platforms.
          height: 64 + insets.bottom + Math.ceil(Math.max(0, fontScale - 1) * 30),
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 4),
        },
        tabBarLabelStyle: { fontFamily: fontFamily.uiMedium, fontSize: 11, lineHeight: 15, fontWeight: '500' },
        sceneStyle: { backgroundColor: color.bg },
      }}
    >
      <Tabs.Screen name="today" options={{ title: t('tabs.today'), tabBarIcon: icon(Sun) }} />
      <Tabs.Screen name="assess" options={{ title: t('tabs.assess'), tabBarIcon: icon(Timer) }} />
      <Tabs.Screen name="trends" options={{ title: t('tabs.trends'), tabBarIcon: icon(ChartNoAxesCombined) }} />
      <Tabs.Screen name="insights" options={{ title: t('tabs.insights'), tabBarIcon: icon(ScanLine) }} />
      <Tabs.Screen name="profile" options={{ title: t('tabs.profile'), tabBarIcon: icon(CircleUserRound) }} />
    </Tabs>
  );
}
