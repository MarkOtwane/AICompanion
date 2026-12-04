import { NavigationContainer } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import React from "react";

import { useAuth } from "@/context/AuthContext";

import LoginScreen from "@/screens/LoginScreen";
import RegisterScreen from "@/screens/RegisterScreen";
import DashboardScreen from "@/screens/DashboardScreen";
import RestrictionScreen from "@/screens/RestrictionScreen";
import AppsScreen from "@/screens/AppsScreen";
import UsageScreen from "@/screens/UsageScreen";
import ActivitiesScreen from "@/screens/ActivitiesScreen";
import ActivityDetailScreen from "@/screens/ActivityDetailScreen";
import ActivitySessionScreen from "@/screens/ActivitySessionScreen";
import GamingScreen from "@/screens/GamingScreen";
import CoachScreen from "@/screens/CoachScreen";
import NotificationsScreen from "@/screens/NotificationsScreen";
import SettingsScreen from "@/screens/SettingsScreen";
import PasswordResetRequestScreen from "@/screens/PasswordResetRequestScreen";
import PasswordResetConfirmScreen from "@/screens/PasswordResetConfirmScreen";

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        tabBarActiveTintColor: "#0a7ea4",
        tabBarInactiveTintColor: "#6b7280",
        headerShown: false,
      }}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen name="Apps" component={AppsScreen} />
      <Tab.Screen name="Usage" component={UsageScreen} />
      <Tab.Screen name="Activities" component={ActivitiesScreen} />
      <Tab.Screen name="Gaming" component={GamingScreen} />
      <Tab.Screen name="Notifications" component={NotificationsScreen} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

function AuthStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Register" component={RegisterScreen} />
      <Stack.Screen name="PasswordResetRequest" component={PasswordResetRequestScreen} />
      <Stack.Screen name="PasswordResetConfirm" component={PasswordResetConfirmScreen} />
    </Stack.Navigator>
  );
}

export default function AppNavigator() {
  const { user, loading } = useAuth();

  if (loading) {
    return null; // splash handled by caller or a simple loader
  }

  return (
    <NavigationContainer>
      {user ? (
        <Stack.Navigator
          screenOptions={{
            headerStyle: { backgroundColor: "#0a7ea4", elevation: 0 },
            headerTintColor: "#fff",
          }}
        >
          <Stack.Screen name="Main" component={MainTabs} />
          <Stack.Screen name="Restriction" component={RestrictionScreen} />
          <Stack.Screen
            name="Coach"
            component={CoachScreen}
            options={{ title: "AI Coach" }}
          />
          <Stack.Screen
            name="ActivityDetail"
            component={ActivityDetailScreen}
            options={{ title: "Activity" }}
          />
          <Stack.Screen
            name="ActivitySession"
            component={ActivitySessionScreen}
            options={{ title: "Session" }}
          />
        </Stack.Navigator>
      ) : (
        <AuthStack />
      )}
    </NavigationContainer>
  );
}
