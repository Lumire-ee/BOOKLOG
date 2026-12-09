import React, { useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { LogIn, LogOut, Monitor, Moon, Sun } from "lucide-react-native";
import { useTheme, type ThemePreference } from "@/src/theme/ThemeProvider";
import { RADIUS } from "@/src/theme/tokens";
import { useAuth } from "@/src/features/auth/AuthProvider";
import { supabase } from "@/src/lib/supabase";

const THEME_OPTIONS: {
  key: ThemePreference;
  label: string;
  Icon: typeof Sun;
}[] = [
  { key: "system", label: "시스템", Icon: Monitor },
  { key: "light", label: "라이트", Icon: Sun },
  { key: "dark", label: "다크", Icon: Moon },
];

export default function ProfileScreen() {
  const { colors, preference, setPreference } = useTheme();
  const { user, profile, isGuest, refreshProfile, signOut } = useAuth();
  const router = useRouter();

  const [nickname, setNickname] = useState(profile?.nickname ?? "");
  const [savingNickname, setSavingNickname] = useState(false);

  const handleSaveNickname = async () => {
    if (!user) return;
    const trimmed = nickname.trim();
    if (!trimmed) {
      Alert.alert("입력 확인", "닉네임을 입력해 주세요.");
      return;
    }
    setSavingNickname(true);
    try {
      const { error } = await supabase
        .from("profiles")
        .upsert({ user_id: user.id, nickname: trimmed });
      if (error) throw error;
      await refreshProfile();
      Alert.alert("저장 완료", "닉네임이 변경되었습니다.");
    } catch (err) {
      Alert.alert(
        "저장 실패",
        err instanceof Error ? err.message : "닉네임을 저장하지 못했습니다.",
      );
    } finally {
      setSavingNickname(false);
    }
  };

  const handleSignOut = () => {
    Alert.alert("로그아웃", "현재 계정에서 로그아웃할까요?", [
      { text: "취소", style: "cancel" },
      {
        text: "로그아웃",
        style: "destructive",
        onPress: () => void signOut(),
      },
    ]);
  };

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.bgBase }}
      contentContainerStyle={styles.scrollContent}
    >
      <View style={styles.container}>
        {/* 계정 섹션 */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.bgSurface,
              borderColor: colors.borderDefault,
            },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            계정
          </Text>

          {isGuest ? (
            <View style={{ gap: 12 }}>
              <Text
                style={{
                  color: colors.textSecondary,
                  fontSize: 14,
                  lineHeight: 20,
                }}
              >
                현재 비로그인 체험 모드입니다. Apple, 카카오, Google 또는
                이메일로 로그인하면 모든 기기에서 서재가 동기화됩니다.
              </Text>
              <Pressable
                onPress={() => router.push("/(auth)/login")}
                style={({ pressed }) => [
                  styles.primaryBtn,
                  {
                    backgroundColor: colors.actionPrimary,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <LogIn size={16} color={colors.textInverse} />
                <Text
                  style={[styles.primaryBtnText, { color: colors.textInverse }]}
                >
                  로그인 / 회원가입
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={{ gap: 12 }}>
              <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                {user?.email}
              </Text>

              <View style={styles.nicknameRow}>
                <TextInput
                  value={nickname}
                  onChangeText={setNickname}
                  placeholder="닉네임"
                  placeholderTextColor={colors.textTertiary}
                  style={[
                    styles.input,
                    {
                      backgroundColor: colors.bgBase,
                      borderColor: colors.borderInput,
                      color: colors.textPrimary,
                    },
                  ]}
                />
                <Pressable
                  onPress={() => void handleSaveNickname()}
                  disabled={savingNickname}
                  style={({ pressed }) => [
                    styles.smallBtn,
                    {
                      backgroundColor: colors.actionPrimary,
                      opacity: pressed || savingNickname ? 0.8 : 1,
                    },
                  ]}
                >
                  <Text
                    style={{
                      color: colors.textInverse,
                      fontWeight: "600",
                      fontSize: 13,
                    }}
                  >
                    저장
                  </Text>
                </Pressable>
              </View>

              <Pressable
                onPress={handleSignOut}
                style={({ pressed }) => [
                  styles.logoutBtn,
                  {
                    borderColor: colors.borderDefault,
                    opacity: pressed ? 0.75 : 1,
                  },
                ]}
              >
                <LogOut size={16} color={colors.statusDanger} />
                <Text
                  style={{
                    color: colors.statusDanger,
                    fontWeight: "600",
                    fontSize: 14,
                  }}
                >
                  로그아웃
                </Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* 화면 테마 */}
        <View
          style={[
            styles.card,
            {
              backgroundColor: colors.bgSurface,
              borderColor: colors.borderDefault,
            },
          ]}
        >
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            화면 테마
          </Text>
          <View style={styles.themeRow}>
            {THEME_OPTIONS.map(({ key, label, Icon }) => {
              const active = preference === key;
              return (
                <Pressable
                  key={key}
                  onPress={() => setPreference(key)}
                  style={[
                    styles.themeBtn,
                    {
                      backgroundColor: active
                        ? colors.actionPrimary
                        : colors.bgBase,
                      borderColor: active
                        ? colors.actionPrimary
                        : colors.borderDefault,
                    },
                  ]}
                >
                  <Icon
                    size={16}
                    color={active ? colors.textInverse : colors.textSecondary}
                  />
                  <Text
                    style={{
                      color: active ? colors.textInverse : colors.textSecondary,
                      fontSize: 13,
                      fontWeight: "600",
                    }}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    padding: 16,
    alignItems: "center",
  },
  container: {
    width: "100%",
    maxWidth: 640,
    gap: 16,
  },
  card: {
    padding: 18,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    gap: 14,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
  },
  primaryBtn: {
    height: 46,
    borderRadius: RADIUS.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: "600",
  },
  nicknameRow: {
    flexDirection: "row",
    gap: 8,
  },
  input: {
    flex: 1,
    height: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  smallBtn: {
    paddingHorizontal: 16,
    borderRadius: RADIUS.md,
    alignItems: "center",
    justifyContent: "center",
  },
  logoutBtn: {
    height: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    marginTop: 4,
  },
  themeRow: {
    flexDirection: "row",
    gap: 8,
  },
  themeBtn: {
    flex: 1,
    height: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
});
