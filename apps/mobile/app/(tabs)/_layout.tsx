import React from "react";
import { Tabs } from "expo-router";
import { BookOpen, Search, User } from "lucide-react-native";
import { useTheme } from "@/src/theme/ThemeProvider";
import { useResponsiveLayout } from "@/src/hooks/useResponsiveLayout";

export default function TabsLayout() {
  const { colors } = useTheme();
  const { isTablet } = useResponsiveLayout();

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.bgBase },
        headerTintColor: colors.textPrimary,
        headerShadowVisible: false,
        headerTitleStyle: {
          fontWeight: "700",
          fontSize: 18,
        },
        tabBarActiveTintColor: colors.textPrimary,
        tabBarInactiveTintColor: colors.textTertiary,
        tabBarStyle: {
          backgroundColor: colors.bgSurface,
          borderTopColor: colors.borderDefault,
          borderTopWidth: 1,
          height: isTablet ? 68 : 60,
          paddingBottom: isTablet ? 10 : 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "600",
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "내 서재",
          tabBarIcon: ({ color, size }) => (
            <BookOpen size={size - 2} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="search"
        options={{
          title: "도서 검색",
          tabBarIcon: ({ color, size }) => (
            <Search size={size - 2} color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: "프로필",
          tabBarIcon: ({ color, size }) => (
            <User size={size - 2} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
