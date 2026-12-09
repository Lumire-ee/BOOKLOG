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

export default function SignupScreen() {
  const { colors } = useTheme();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSignup = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || password.length < 6) {
      Alert.alert(
        "입력 확인",
        "올바른 이메일과 6자 이상의 비밀번호를 입력해 주세요.",
      );
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert("입력 확인", "비밀번호가 일치하지 않습니다.");
      return;
    }

    setSubmitting(true);
    try {
      const { error } = await supabase.auth.signUp({
        email: trimmedEmail,
        password,
      });
      if (error) throw error;
      Alert.alert("회원가입 완료", "인증 메일을 확인한 뒤 로그인해 주세요.", [
        { text: "확인", onPress: () => router.replace("/(auth)/login") },
      ]);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "회원가입에 실패했습니다.";
      Alert.alert("회원가입 실패", msg);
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
            회원가입
          </Text>
          <Text style={[styles.sub, { color: colors.textSecondary }]}>
            소셜 계정 또는 이메일로 BookLog 계정을 만들어 보세요.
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
              또는 이메일로 가입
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
              placeholder="비밀번호 (6자 이상)"
              placeholderTextColor={colors.textTertiary}
              secureTextEntry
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
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="비밀번호 확인"
              placeholderTextColor={colors.textTertiary}
              secureTextEntry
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
              onPress={() => void handleSignup()}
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
                  가입하기
                </Text>
              )}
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
});
