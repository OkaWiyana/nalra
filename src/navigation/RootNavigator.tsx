import React from 'react';
import { StyleSheet, View } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import {
  PieChart,
  ReceiptText,
  Settings,
  Wallet,
  type LucideProps,
} from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AccountDetailScreen } from '../screens/AccountDetailScreen';
import { AccountGroupsScreen } from '../screens/AccountGroupsScreen';
import { AccountsScreen } from '../screens/AccountsScreen';
import { CategoriesScreen } from '../screens/CategoriesScreen';
import { CategoryTransactionsScreen } from '../screens/CategoryTransactionsScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { StatsScreen } from '../screens/StatsScreen';
import { TransactionFormScreen } from '../screens/TransactionFormScreen';
import { TransactionsScreen } from '../screens/TransactionsScreen';
import { WrappedScreen } from '../screens/WrappedScreen';
import { layout, radius } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';
import type { MainTabParamList, RootStackParamList } from './types';

const Tab = createBottomTabNavigator<MainTabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

function renderTabIcon(
  IconComponent: React.ComponentType<LucideProps>,
  focused: boolean,
  color: string,
  size: number,
  indicatorColor: string
) {
  return (
    <View style={styles.tabIconWrapper}>
      {focused ? (
        <View
          style={[styles.activeIndicator, { backgroundColor: indicatorColor }]}
        />
      ) : null}
      <IconComponent
        size={size}
        color={color}
        strokeWidth={layout.iconStrokeWidth}
      />
    </View>
  );
}

function MainTabNavigator() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.brand.tint,
        tabBarInactiveTintColor: theme.text.secondary,
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
          marginBottom: 4,
        },
        tabBarStyle: {
          height: layout.tabBarHeight + insets.bottom,
          paddingTop: 6,
          paddingBottom: Math.max(insets.bottom, 6),
          backgroundColor: theme.surface.card,
          borderTopWidth: 1,
          borderTopColor: theme.border.default,
          elevation: 0,
        },
      }}
    >
      <Tab.Screen
        name="Transaksi"
        component={TransactionsScreen}
        options={{
          tabBarIcon: ({ focused, color, size }) =>
            renderTabIcon(ReceiptText, focused, color, size, theme.brand.accent),
        }}
      />
      <Tab.Screen
        name="Statistik"
        component={StatsScreen}
        options={{
          tabBarIcon: ({ focused, color, size }) =>
            renderTabIcon(PieChart, focused, color, size, theme.brand.accent),
        }}
      />
      <Tab.Screen
        name="Aset"
        component={AccountsScreen}
        options={{
          tabBarIcon: ({ focused, color, size }) =>
            renderTabIcon(Wallet, focused, color, size, theme.brand.accent),
        }}
      />
      <Tab.Screen
        name="Pengaturan"
        component={SettingsScreen}
        options={{
          tabBarIcon: ({ focused, color, size }) =>
            renderTabIcon(Settings, focused, color, size, theme.brand.accent),
        }}
      />
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  tabIconWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 2,
  },
  activeIndicator: {
    position: 'absolute',
    top: -6,
    width: 24,
    height: 3,
    borderRadius: radius.pill,
  },
});

export function RootNavigator() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="MainTabs" component={MainTabNavigator} />
      <Stack.Screen
        name="TransactionForm"
        component={TransactionFormScreen}
        options={{
          presentation: 'modal',
          animation: 'slide_from_bottom',
        }}
      />
      <Stack.Screen
        name="AccountDetail"
        component={AccountDetailScreen}
      />
      <Stack.Screen
        name="CategoryTransactions"
        component={CategoryTransactionsScreen}
      />
      <Stack.Screen
        name="Categories"
        component={CategoriesScreen}
      />
      <Stack.Screen
        name="AccountGroups"
        component={AccountGroupsScreen}
      />
      <Stack.Screen
        name="Wrapped"
        component={WrappedScreen}
        options={{
          presentation: 'fullScreenModal',
          animation: 'fade',
        }}
      />
    </Stack.Navigator>
  );
}
