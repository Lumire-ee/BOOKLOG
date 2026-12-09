import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Sparkles } from "lucide-react-native";
import { useTheme } from "@/src/theme/ThemeProvider";
import { RADIUS } from "@/src/theme/tokens";
import { GUEST_BOOK_LIMIT } from "@/src/features/guest/guestStorage";

interface GuestBannerProps {
  bookCount: number;
}

export function GuestBanner({ bookCount }: GuestBannerProps) {
  const { colors } = useTheme();
  const router = useRouter();

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.bgSurface,
          borderColor: colors.borderDefault,
        },
      ]}
    >
      <View style={styles.left}>
        <Sparkles size={16} color={colors.accentIndigo} />
        <View style={styles.textWrap}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>
            체험 모드 ({bookCount} / {GUEST_BOOK_LIMIT}권)
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            로그인하면 기록이 자동 저장되고 무제한으로 쓸 수 있어요.
          </Text>
        </View>
      </View>

      <Pressable
        onPress={() => router.push("/(auth)/login")}
        style={({ pressed }) => [
          styles.cta,
          {
            backgroundColor: colors.actionPrimary,
            opacity: pressed ? 0.8 : 1,
          },
        ]}
      >
        <Text style={[styles.ctaText, { color: colors.textInverse }]}>
          로그인
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    gap: 12,
  },
  left: {
    flexDirection: "row",
    alignItems: "center",
    flex: 1,
    gap: 10,
  },
  textWrap: {
    flex: 1,
    gap: 2,
  },
  title: {
    fontSize: 13,
    fontWeight: "600",
  },
  subtitle: {
    fontSize: 12,
    lineHeight: 16,
  },
  cta: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
  },
  ctaText: {
    fontSize: 12,
    fontWeight: "600",
  },
});
