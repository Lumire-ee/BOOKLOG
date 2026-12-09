import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import * as AppleAuthentication from "expo-apple-authentication";
import { useTheme } from "@/src/theme/ThemeProvider";
import { RADIUS } from "@/src/theme/tokens";
import {
  signInWithApple,
  signInWithOAuthProvider,
} from "@/src/features/auth/socialAuth";

interface SocialAuthButtonsProps {
  onSuccess?: () => void;
}

export function SocialAuthButtons({ onSuccess }: SocialAuthButtonsProps) {
  const { colors, isDark } = useTheme();
  const [loadingProvider, setLoadingProvider] = useState<
    "apple" | "google" | "kakao" | null
  >(null);

  const handlePress = async (provider: "apple" | "google" | "kakao") => {
    if (loadingProvider) return;
    setLoadingProvider(provider);
    try {
      const ok =
        provider === "apple"
          ? await signInWithApple()
          : await signInWithOAuthProvider(provider);
      if (ok) {
        onSuccess?.();
      }
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "소셜 로그인에 실패했습니다.";
      Alert.alert("로그인 오류", message);
    } finally {
      setLoadingProvider(null);
    }
  };

  return (
    <View style={styles.container}>
      {/* iOS: 네이티브 AppleAuthenticationButton (App Store Guideline 4.8 준수) */}
      {Platform.OS === "ios" ? (
        <AppleAuthentication.AppleAuthenticationButton
          buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
          buttonStyle={
            isDark
              ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
              : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
          }
          cornerRadius={RADIUS.md}
          style={styles.appleNativeBtn}
          onPress={() => void handlePress("apple")}
        />
      ) : (
        <Pressable
          onPress={() => void handlePress("apple")}
          disabled={loadingProvider !== null}
          style={({ pressed }) => [
            styles.btn,
            {
              backgroundColor: colors.brandAppleBg,
              opacity: pressed || loadingProvider ? 0.8 : 1,
            },
          ]}
        >
          {loadingProvider === "apple" ? (
            <ActivityIndicator size="small" color={colors.brandAppleText} />
          ) : (
            <Text style={[styles.btnText, { color: colors.brandAppleText }]}>
              Apple로 계속하기
            </Text>
          )}
        </Pressable>
      )}

      {/* Kakao OAuth */}
      <Pressable
        onPress={() => void handlePress("kakao")}
        disabled={loadingProvider !== null}
        style={({ pressed }) => [
          styles.btn,
          {
            backgroundColor: colors.brandKakaoBg,
            opacity: pressed || loadingProvider ? 0.8 : 1,
          },
        ]}
      >
        {loadingProvider === "kakao" ? (
          <ActivityIndicator size="small" color={colors.brandKakaoText} />
        ) : (
          <Text style={[styles.btnText, { color: colors.brandKakaoText }]}>
            카카오로 계속하기
          </Text>
        )}
      </Pressable>

      {/* Google OAuth */}
      <Pressable
        onPress={() => void handlePress("google")}
        disabled={loadingProvider !== null}
        style={({ pressed }) => [
          styles.btn,
          {
            backgroundColor: colors.brandGoogleBg,
            borderColor: colors.brandGoogleBorder,
            borderWidth: 1,
            opacity: pressed || loadingProvider ? 0.8 : 1,
          },
        ]}
      >
        {loadingProvider === "google" ? (
          <ActivityIndicator size="small" color={colors.brandGoogleText} />
        ) : (
          <Text style={[styles.btnText, { color: colors.brandGoogleText }]}>
            Google로 계속하기
          </Text>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
    width: "100%",
  },
  appleNativeBtn: {
    width: "100%",
    height: 48,
  },
  btn: {
    height: 48,
    borderRadius: RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
  },
  btnText: {
    fontSize: 15,
    fontWeight: "600",
  },
});
