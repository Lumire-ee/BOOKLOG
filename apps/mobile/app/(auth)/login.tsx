import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { supabase } from "@/src/lib/supabase";
import { useTheme } from "@/src/theme/ThemeProvider";
import { RADIUS } from "@/src/theme/tokens";
import { SocialAuthButtons } from "@/src/components/SocialAuthButtons";

export default function LoginScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleEmailLogin = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      Alert.alert("입력 확인", "이메일과 비밀번호를 입력해 주세요.");
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });
      if (error) throw error;
      router.replace("/(tabs)");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "로그인에 실패했습니다.";
      Alert.alert("로그인 실패", msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bgBase }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.card}>
          <Text style={[styles.heading, { color: colors.textPrimary }]}>
            BookLog 시작하기
          </Text>
          <Text style={[styles.sub, { color: colors.textSecondary }]}>
            체험 모드에서 기록한 책은 로그인 시 자동으로 서재에 저장됩니다.
          </Text>

          <SocialAuthButtons onSuccess={() => router.replace("/(tabs)")} />

          <View style={styles.dividerRow}>
            <View
              style={[
                styles.dividerLine,
                { backgroundColor: colors.borderDefault },
              ]}
            />
            <Text style={[styles.dividerText, { color: colors.textTertiary }]}>
              또는 이메일로 로그인
            </Text>
            <View
              style={[
                styles.dividerLine,
                { backgroundColor: colors.borderDefault },
              ]}
            />
          </View>

          <View style={styles.form}>
            <TextInput
              value={email}
              onChangeText={setEmail}
              placeholder="이메일"
              placeholderTextColor={colors.textTertiary}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              style={[
                styles.input,
                {
                  backgroundColor: colors.bgSurface,
                  borderColor: colors.borderInput,
                  color: colors.textPrimary,
                },
              ]}
            />
            <TextInput
              value={password}
              onChangeText={setPassword}
              placeholder="비밀번호"
              placeholderTextColor={colors.textTertiary}
              secureTextEntry
              autoComplete="password"
              style={[
                styles.input,
                {
                  backgroundColor: colors.bgSurface,
                  borderColor: colors.borderInput,
                  color: colors.textPrimary,
                },
              ]}
            />

            <Pressable
              onPress={() => void handleEmailLogin()}
              disabled={submitting}
              style={({ pressed }) => [
                styles.submitBtn,
                {
                  backgroundColor: colors.actionPrimary,
                  opacity: pressed || submitting ? 0.8 : 1,
                },
              ]}
            >
              {submitting ? (
                <ActivityIndicator size="small" color={colors.textInverse} />
              ) : (
                <Text
                  style={[styles.submitText, { color: colors.textInverse }]}
                >
                  이메일로 로그인
                </Text>
              )}
            </Pressable>
          </View>

          <View style={styles.footerRow}>
            <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
              계정이 없으신가요?
            </Text>
            <Pressable onPress={() => router.push("/(auth)/signup")}>
              <Text
                style={{
                  color: colors.accentIndigo,
                  fontSize: 13,
                  fontWeight: "600",
                }}
              >
                회원가입
              </Text>
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  card: {
    width: "100%",
    maxWidth: 440,
    gap: 16,
  },
  heading: {
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: -0.4,
  },
  sub: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 4,
  },
  dividerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginVertical: 4,
  },
  dividerLine: {
    flex: 1,
    height: 1,
  },
  dividerText: {
    fontSize: 12,
  },
  form: {
    gap: 10,
  },
  input: {
    height: 48,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: 14,
    fontSize: 15,
  },
  submitBtn: {
    height: 48,
    borderRadius: RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 4,
  },
  submitText: {
    fontSize: 15,
    fontWeight: "600",
  },
  footerRow: {
    flexDirection: "row",
    justifyContent: "center",
    gap: 6,
    marginTop: 8,
  },
});
