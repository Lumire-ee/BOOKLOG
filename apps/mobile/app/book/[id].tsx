import React, { useEffect, useState } from "react";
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
import { useLocalSearchParams, useRouter } from "expo-router";
import { useMutation, useQuery } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { format } from "date-fns";
import { Save, Star, Trash2 } from "lucide-react-native";
import { useTheme } from "@/src/theme/ThemeProvider";
import { BOOK_STATUS_LABEL, RADIUS } from "@/src/theme/tokens";
import { queryClient } from "@/src/lib/queryClient";
import {
  deleteLibraryBooks,
  fetchUserBookDetail,
  updateUserBook,
} from "@/src/features/books/api/bookApi";
import { BookCover } from "@/src/components/BookCover";
import type { BookStatus, UpdateUserBookPatch } from "@/src/types/db";

const STATUS_OPTIONS: BookStatus[] = [
  "to_read",
  "reading",
  "completed",
  "quit",
];

export default function BookDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { colors } = useTheme();
  const router = useRouter();

  const detailQuery = useQuery({
    queryKey: ["userBookDetail", id],
    queryFn: () => fetchUserBookDetail(String(id)),
    enabled: Boolean(id),
  });

  const [status, setStatus] = useState<BookStatus>("to_read");
  const [rating, setRating] = useState<number | null>(null);
  const [currentPage, setCurrentPage] = useState("");
  const [totalPage, setTotalPage] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [notesMd, setNotesMd] = useState("");

  useEffect(() => {
    const data = detailQuery.data;
    if (!data) return;
    setStatus(data.status);
    setRating(data.rating);
    setCurrentPage(data.current_page !== null ? String(data.current_page) : "");
    const effectiveTotal = data.page_count_override ?? data.book.page_count;
    setTotalPage(effectiveTotal !== null ? String(effectiveTotal) : "");
    setStartDate(data.start_date ?? "");
    setEndDate(data.end_date ?? "");
    setNotesMd(data.notes_md ?? "");
  }, [detailQuery.data]);

  const saveMutation = useMutation({
    mutationFn: (patch: UpdateUserBookPatch) =>
      updateUserBook(String(id), patch),
    onSuccess: async () => {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await queryClient.invalidateQueries({ queryKey: ["userBooks"] });
      await queryClient.invalidateQueries({ queryKey: ["userBookDetail", id] });
      Alert.alert("저장 완료", "독서 기록이 저장되었습니다.");
    },
    onError: (err) => {
      Alert.alert(
        "저장 실패",
        err instanceof Error ? err.message : "기록을 저장하지 못했습니다.",
      );
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () => deleteLibraryBooks([String(id)]),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ["userBooks"] });
      router.back();
    },
    onError: (err) => {
      Alert.alert(
        "삭제 실패",
        err instanceof Error ? err.message : "도서를 삭제하지 못했습니다.",
      );
    },
  });

  const handleSave = () => {
    const parsedCurrent = currentPage.trim()
      ? Number.parseInt(currentPage.trim(), 10)
      : null;
    const parsedTotal = totalPage.trim()
      ? Number.parseInt(totalPage.trim(), 10)
      : null;

    if (
      parsedCurrent !== null &&
      (Number.isNaN(parsedCurrent) || parsedCurrent < 0)
    ) {
      Alert.alert("입력 확인", "현재 페이지는 0 이상의 숫자여야 합니다.");
      return;
    }
    if (
      parsedTotal !== null &&
      (Number.isNaN(parsedTotal) || parsedTotal < 1)
    ) {
      Alert.alert("입력 확인", "전체 페이지는 1 이상의 숫자여야 합니다.");
      return;
    }

    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    const cleanStart = startDate.trim() || null;
    const cleanEnd = endDate.trim() || null;
    if (cleanStart && !dateRegex.test(cleanStart)) {
      Alert.alert("입력 확인", "시작일은 YYYY-MM-DD 형식으로 입력해 주세요.");
      return;
    }
    if (cleanEnd && !dateRegex.test(cleanEnd)) {
      Alert.alert("입력 확인", "종료일은 YYYY-MM-DD 형식으로 입력해 주세요.");
      return;
    }

    saveMutation.mutate({
      status,
      rating,
      current_page: parsedCurrent,
      page_count_override: parsedTotal,
      start_date: cleanStart,
      end_date: cleanEnd,
      notes_md: notesMd.trim() ? notesMd : null,
    });
  };

  const handleDelete = () => {
    Alert.alert("서재에서 삭제", "이 책과 독서 기록을 삭제할까요?", [
      { text: "취소", style: "cancel" },
      {
        text: "삭제",
        style: "destructive",
        onPress: () => deleteMutation.mutate(),
      },
    ]);
  };

  if (detailQuery.isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bgBase }]}>
        <ActivityIndicator size="large" color={colors.accentIndigo} />
      </View>
    );
  }

  const book = detailQuery.data?.book;
  if (!book) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bgBase }]}>
        <Text style={{ color: colors.textSecondary }}>
          도서 정보를 불러올 수 없습니다.
        </Text>
      </View>
    );
  }

  const numCurrent = Number.parseInt(currentPage, 10) || 0;
  const numTotal = Number.parseInt(totalPage, 10) || 0;
  const pct =
    numTotal > 0 ? Math.min(100, Math.round((numCurrent / numTotal) * 100)) : 0;

  return (
    <KeyboardAvoidingView
      style={{ flex: 1, backgroundColor: colors.bgBase }}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.docContainer}>
          {/* 도서 헤더 */}
          <View
            style={[
              styles.heroCard,
              {
                backgroundColor: colors.bgSurface,
                borderColor: colors.borderDefault,
              },
            ]}
          >
            <BookCover
              uri={book.thumbnail}
              title={book.title}
              width={86}
              height={124}
            />
            <View style={styles.heroInfo}>
              <Text style={[styles.title, { color: colors.textPrimary }]}>
                {book.title}
              </Text>
              <Text style={[styles.author, { color: colors.textSecondary }]}>
                {book.author}
              </Text>
              {book.publisher ? (
                <Text style={[styles.meta, { color: colors.textTertiary }]}>
                  {book.publisher}
                  {book.isbn ? ` · ${book.isbn}` : ""}
                </Text>
              ) : null}
            </View>
          </View>

          {/* 독서 상태 */}
          <View style={styles.section}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>
              독서 상태
            </Text>
            <View style={styles.statusRow}>
              {STATUS_OPTIONS.map((opt) => {
                const active = status === opt;
                return (
                  <Pressable
                    key={opt}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setStatus(opt);
                    }}
                    style={[
                      styles.statusBtn,
                      {
                        backgroundColor: active
                          ? colors.actionPrimary
                          : colors.bgSurface,
                        borderColor: active
                          ? colors.actionPrimary
                          : colors.borderDefault,
                      },
                    ]}
                  >
                    <Text
                      style={{
                        color: active
                          ? colors.textInverse
                          : colors.textSecondary,
                        fontSize: 13,
                        fontWeight: "600",
                      }}
                    >
                      {BOOK_STATUS_LABEL[opt]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* 별점 */}
          <View style={styles.section}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>
              평점
            </Text>
            <View style={styles.starRow}>
              {[1, 2, 3, 4, 5].map((value) => {
                const filled = (rating ?? 0) >= value;
                return (
                  <Pressable
                    key={value}
                    onPress={() => {
                      void Haptics.selectionAsync();
                      setRating(rating === value ? null : value);
                    }}
                    style={styles.starBtn}
                  >
                    <Star
                      size={26}
                      color={filled ? colors.accentYellow : colors.borderHover}
                      fill={filled ? colors.accentYellow : "transparent"}
                    />
                  </Pressable>
                );
              })}
            </View>
          </View>

          {/* 페이지 및 진행률 */}
          <View style={styles.section}>
            <View style={styles.labelRow}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>
                페이지 진행도
              </Text>
              {numTotal > 0 ? (
                <Text
                  style={{
                    color: colors.accentIndigo,
                    fontWeight: "700",
                    fontSize: 13,
                  }}
                >
                  {pct}%
                </Text>
              ) : null}
            </View>
            <View style={styles.twoCol}>
              <TextInput
                value={currentPage}
                onChangeText={setCurrentPage}
                keyboardType="number-pad"
                placeholder="현재 페이지"
                placeholderTextColor={colors.textTertiary}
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
                value={totalPage}
                onChangeText={setTotalPage}
                keyboardType="number-pad"
                placeholder="전체 페이지"
                placeholderTextColor={colors.textTertiary}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.bgSurface,
                    borderColor: colors.borderInput,
                    color: colors.textPrimary,
                  },
                ]}
              />
            </View>
            {numTotal > 0 ? (
              <View
                style={[
                  styles.progressTrack,
                  { backgroundColor: colors.bgSurfaceSubtitle },
                ]}
              >
                <View
                  style={[
                    styles.progressFill,
                    { width: `${pct}%`, backgroundColor: colors.accentIndigo },
                  ]}
                />
              </View>
            ) : null}
          </View>

          {/* 기간 */}
          <View style={styles.section}>
            <View style={styles.labelRow}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>
                독서 기간 (YYYY-MM-DD)
              </Text>
              <Pressable
                onPress={() => {
                  const today = format(new Date(), "yyyy-MM-dd");
                  if (!startDate) setStartDate(today);
                  else setEndDate(today);
                }}
              >
                <Text
                  style={{
                    color: colors.accentIndigo,
                    fontSize: 12,
                    fontWeight: "600",
                  }}
                >
                  오늘 날짜 채우기
                </Text>
              </Pressable>
            </View>
            <View style={styles.twoCol}>
              <TextInput
                value={startDate}
                onChangeText={setStartDate}
                placeholder="시작일 (예: 2026-12-08)"
                placeholderTextColor={colors.textTertiary}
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
                value={endDate}
                onChangeText={setEndDate}
                placeholder="종료일"
                placeholderTextColor={colors.textTertiary}
                style={[
                  styles.input,
                  {
                    backgroundColor: colors.bgSurface,
                    borderColor: colors.borderInput,
                    color: colors.textPrimary,
                  },
                ]}
              />
            </View>
          </View>

          {/* 독서 메모 (서버사이드 암호화 연동) */}
          <View style={styles.section}>
            <Text style={[styles.label, { color: colors.textSecondary }]}>
              독서 메모
            </Text>
            <TextInput
              value={notesMd}
              onChangeText={setNotesMd}
              multiline
              textAlignVertical="top"
              placeholder="인상 깊었던 문장이나 생각을 자유롭게 기록해 보세요."
              placeholderTextColor={colors.textTertiary}
              style={[
                styles.memoInput,
                {
                  backgroundColor: colors.bgSurface,
                  borderColor: colors.borderInput,
                  color: colors.textPrimary,
                },
              ]}
            />
          </View>

          {/* 액션 버튼 */}
          <View style={styles.actionRow}>
            <Pressable
              onPress={handleSave}
              disabled={saveMutation.isPending}
              style={({ pressed }) => [
                styles.saveBtn,
                {
                  backgroundColor: colors.actionPrimary,
                  opacity: pressed || saveMutation.isPending ? 0.8 : 1,
                },
              ]}
            >
              {saveMutation.isPending ? (
                <ActivityIndicator size="small" color={colors.textInverse} />
              ) : (
                <>
                  <Save size={16} color={colors.textInverse} />
                  <Text
                    style={[styles.saveText, { color: colors.textInverse }]}
                  >
                    기록 저장
                  </Text>
                </>
              )}
            </Pressable>

            <Pressable
              onPress={handleDelete}
              disabled={deleteMutation.isPending}
              style={({ pressed }) => [
                styles.deleteBtn,
                {
                  borderColor: colors.statusDanger,
                  opacity: pressed ? 0.75 : 1,
                },
              ]}
            >
              <Trash2 size={16} color={colors.statusDanger} />
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 48,
    alignItems: "center",
  },
  docContainer: {
    width: "100%",
    maxWidth: 720,
    gap: 20,
  },
  heroCard: {
    flexDirection: "row",
    padding: 16,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    gap: 14,
  },
  heroInfo: {
    flex: 1,
    justifyContent: "center",
    gap: 6,
  },
  title: {
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 24,
  },
  author: {
    fontSize: 14,
  },
  meta: {
    fontSize: 12,
  },
  section: {
    gap: 8,
  },
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  label: {
    fontSize: 13,
    fontWeight: "600",
  },
  statusRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  statusBtn: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: RADIUS.md,
    borderWidth: 1,
  },
  starRow: {
    flexDirection: "row",
    gap: 6,
  },
  starBtn: {
    padding: 4,
  },
  twoCol: {
    flexDirection: "row",
    gap: 10,
  },
  input: {
    flex: 1,
    height: 44,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 14,
  },
  progressTrack: {
    height: 6,
    borderRadius: RADIUS.full,
    overflow: "hidden",
    marginTop: 4,
  },
  progressFill: {
    height: "100%",
    borderRadius: RADIUS.full,
  },
  memoInput: {
    minHeight: 180,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    padding: 14,
    fontSize: 15,
    lineHeight: 22,
  },
  actionRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  saveBtn: {
    flex: 1,
    height: 48,
    borderRadius: RADIUS.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  saveText: {
    fontSize: 15,
    fontWeight: "600",
  },
  deleteBtn: {
    width: 48,
    height: 48,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
});
