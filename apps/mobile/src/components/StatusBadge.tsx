import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "@/src/theme/ThemeProvider";
import { BOOK_STATUS_LABEL, RADIUS } from "@/src/theme/tokens";
import type { BookStatus } from "@/src/types/db";

interface StatusBadgeProps {
  status: BookStatus;
}

export function StatusBadge({ status }: StatusBadgeProps) {
  const { colors } = useTheme();
  const palette = colors.badge[status];

  return (
    <View
      style={[
        styles.badge,
        {
          backgroundColor: palette.bg,
          borderColor: palette.border,
        },
      ]}
    >
      <Text style={[styles.label, { color: palette.text }]}>
        {BOOK_STATUS_LABEL[status]}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: RADIUS.full,
    borderWidth: StyleSheet.hairlineWidth,
  },
  label: {
    fontSize: 11,
    fontWeight: "600",
  },
});
