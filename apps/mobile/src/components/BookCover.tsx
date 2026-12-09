import React from "react";
import { StyleSheet, Text, View, type ViewStyle } from "react-native";
import { Image } from "expo-image";
import { BookOpen } from "lucide-react-native";
import { useTheme } from "@/src/theme/ThemeProvider";
import { RADIUS } from "@/src/theme/tokens";

interface BookCoverProps {
  uri?: string | null;
  title?: string;
  width?: number;
  height?: number;
  style?: ViewStyle;
}

export function BookCover({
  uri,
  title,
  width = 72,
  height = 104,
  style,
}: BookCoverProps) {
  const { colors } = useTheme();
  const cleanUri = uri?.trim();

  if (!cleanUri) {
    return (
      <View
        style={[
          styles.fallback,
          {
            width,
            height,
            backgroundColor: colors.bgSurfaceSubtitle,
            borderColor: colors.borderDefault,
          },
          style,
        ]}
      >
        <BookOpen
          size={Math.min(24, width * 0.35)}
          color={colors.textTertiary}
        />
        {title ? (
          <Text
            numberOfLines={2}
            style={[styles.fallbackTitle, { color: colors.textTertiary }]}
          >
            {title}
          </Text>
        ) : null}
      </View>
    );
  }

  return (
    <View
      style={[
        styles.wrapper,
        {
          width,
          height,
          backgroundColor: colors.bgSurfaceSubtitle,
          borderColor: colors.borderDefault,
        },
        style,
      ]}
    >
      <Image
        source={{ uri: cleanUri }}
        style={styles.image}
        contentFit="cover"
        transition={180}
        cachePolicy="memory-disk"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderRadius: RADIUS.sm,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  fallback: {
    borderRadius: RADIUS.sm,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: "center",
    justifyContent: "center",
    padding: 6,
    gap: 4,
  },
  fallbackTitle: {
    fontSize: 10,
    textAlign: "center",
    lineHeight: 13,
  },
});
