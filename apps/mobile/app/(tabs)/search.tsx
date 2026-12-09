import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useMutation, useQuery } from "@tanstack/react-query";
import { FlashList } from "@shopify/flash-list";
import * as Haptics from "expo-haptics";
import { Plus, Search as SearchIcon, X } from "lucide-react-native";
import { useTheme } from "@/src/theme/ThemeProvider";
import { RADIUS } from "@/src/theme/tokens";
import { useResponsiveLayout } from "@/src/hooks/useResponsiveLayout";
import { queryClient } from "@/src/lib/queryClient";
import { registerBook, searchBooks } from "@/src/features/books/api/bookApi";
import { isGuestBookLimitError } from "@/src/features/guest/guestStorage";
import { BookCover } from "@/src/components/BookCover";
import type { SearchBook } from "@/src/types/db";

const RECENT_SEARCH_KEY = "booklog:recent-searches:v1";
const MAX_RECENT = 6;

export default function SearchScreen() {
  const { colors } = useTheme();
  const { useSplitView, horizontalPadding, contentMaxWidth } =
    useResponsiveLayout();
  const router = useRouter();

  const [input, setInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [selectedBook, setSelectedBook] = useState<SearchBook | null>(null);

  useEffect(() => {
    void (async () => {
      try {
        const raw = await AsyncStorage.getItem(RECENT_SEARCH_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as string[];
          if (Array.isArray(parsed))
            setRecentSearches(parsed.slice(0, MAX_RECENT));
        }
      } catch {
        // ignore
      }
    })();
  }, []);

  // 하이브리드 350ms 디바운스
  useEffect(() => {
    const trimmed = input.trim();
    if (trimmed.length < 2) {
      if (trimmed.length === 0) setDebouncedQuery("");
      return;
    }
    const timer = setTimeout(() => {
      setDebouncedQuery(trimmed);
    }, 350);
    return () => clearTimeout(timer);
  }, [input]);

  const saveRecentSearch = async (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    const next = [clean, ...recentSearches.filter((q) => q !== clean)].slice(
      0,
      MAX_RECENT,
    );
    setRecentSearches(next);
    try {
      await AsyncStorage.setItem(RECENT_SEARCH_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const searchQuery = useQuery({
    queryKey: ["bookSearch", debouncedQuery],
    queryFn: ({ signal }) => searchBooks(debouncedQuery, signal),
    enabled: debouncedQuery.length >= 2,
    staleTime: 5 * 60 * 1000,
  });

  const results = searchQuery.data ?? [];

  useEffect(() => {
    if (useSplitView && results.length > 0) {
      setSelectedBook((prev) =>
        prev &&
        results.some((r) => r.title === prev.title && r.isbn === prev.isbn)
          ? prev
          : results[0],
      );
    }
  }, [results, useSplitView]);

  const registerMutation = useMutation({
    mutationFn: (book: SearchBook) => registerBook(book),
    onSuccess: async (res, book) => {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await queryClient.invalidateQueries({ queryKey: ["userBooks"] });
      Alert.alert(
        res.isNew ? "서재에 추가했어요" : "이미 서재에 있는 책이에요",
        `《${book.title}》 상세 페이지로 이동할까요?`,
        [
          { text: "계속 검색", style: "cancel" },
          {
            text: "상세 보기",
            onPress: () =>
              router.push({
                pathname: "/book/[id]",
                params: { id: res.userBookId },
              }),
          },
        ],
      );
    },
    onError: (err) => {
      if (isGuestBookLimitError(err)) {
        Alert.alert("체험 모드 제한", err.message, [
          { text: "닫기", style: "cancel" },
          {
            text: "로그인하기",
            onPress: () => router.push("/(auth)/login"),
          },
        ]);
        return;
      }
      Alert.alert(
        "등록 실패",
        err instanceof Error ? err.message : "책을 등록하지 못했습니다.",
      );
    },
  });

  const handleSubmit = () => {
    const trimmed = input.trim();
    if (!trimmed) return;
    setDebouncedQuery(trimmed);
    void saveRecentSearch(trimmed);
  };

  const renderRow = ({ item }: { item: SearchBook }) => {
    const isSelected =
      useSplitView &&
      selectedBook?.title === item.title &&
      selectedBook?.isbn === item.isbn;

    return (
      <Pressable
        onPress={() => {
          if (useSplitView) {
            setSelectedBook(item);
          } else {
            registerMutation.mutate(item);
          }
        }}
        style={({ pressed }) => [
          styles.row,
          {
            backgroundColor: isSelected
              ? colors.bgSurfaceActive
              : colors.bgSurface,
            borderColor: isSelected
              ? colors.accentIndigo
              : colors.borderDefault,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        <BookCover uri={item.image} title={item.title} width={56} height={80} />
        <View style={styles.rowBody}>
          <Text
            numberOfLines={2}
            style={[styles.rowTitle, { color: colors.textPrimary }]}
          >
            {item.title}
          </Text>
          <Text
            numberOfLines={1}
            style={[styles.rowMeta, { color: colors.textSecondary }]}
          >
            {item.author}
            {item.publisher ? ` · ${item.publisher}` : ""}
          </Text>
          {item.description ? (
            <Text
              numberOfLines={2}
              style={[styles.rowDesc, { color: colors.textTertiary }]}
            >
              {item.description}
            </Text>
          ) : null}
        </View>

        <Pressable
          onPress={() => registerMutation.mutate(item)}
          disabled={registerMutation.isPending}
          style={({ pressed }) => [
            styles.addBtn,
            {
              backgroundColor: colors.actionPrimary,
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <Plus size={16} color={colors.textInverse} />
        </Pressable>
      </Pressable>
    );
  };

  return (
    <View style={[styles.screen, { backgroundColor: colors.bgBase }]}>
      <View
        style={[
          styles.inner,
          { maxWidth: contentMaxWidth, paddingHorizontal: horizontalPadding },
        ]}
      >
        {/* 검색창 */}
        <View
          style={[
            styles.searchBar,
            {
              backgroundColor: colors.bgSurface,
              borderColor: colors.borderInput,
            },
          ]}
        >
          <SearchIcon size={18} color={colors.textTertiary} />
          <TextInput
            value={input}
            onChangeText={setInput}
            onSubmitEditing={handleSubmit}
            returnKeyType="search"
            placeholder="제목, 저자, ISBN으로 도서 검색"
            placeholderTextColor={colors.textTertiary}
            style={[styles.searchInput, { color: colors.textPrimary }]}
          />
          {input.length > 0 ? (
            <Pressable
              onPress={() => {
                setInput("");
                setDebouncedQuery("");
                setSelectedBook(null);
              }}
            >
              <X size={18} color={colors.textTertiary} />
            </Pressable>
          ) : null}
        </View>

        {/* 최근 검색어 칩 */}
        {recentSearches.length > 0 && !debouncedQuery ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.recentRow}
            style={styles.recentScroll}
          >
            {recentSearches.map((term) => (
              <Pressable
                key={term}
                onPress={() => {
                  setInput(term);
                  setDebouncedQuery(term);
                }}
                style={[
                  styles.recentChip,
                  {
                    backgroundColor: colors.bgSurface,
                    borderColor: colors.borderDefault,
                  },
                ]}
              >
                <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
                  {term}
                </Text>
              </Pressable>
            ))}
          </ScrollView>
        ) : null}

        {/* 본문: 폰 1열 / 태블릿 2단 스플릿 */}
        <View style={[styles.contentArea, useSplitView && styles.splitArea]}>
          <View style={styles.listPane}>
            {searchQuery.isFetching ? (
              <View style={styles.center}>
                <ActivityIndicator size="large" color={colors.accentIndigo} />
              </View>
            ) : (
              <FlashList
                data={results}
                renderItem={renderRow}
                keyExtractor={(item, index) =>
                  `${item.isbn ?? item.title}-${index}`
                }
                ListEmptyComponent={
                  debouncedQuery.length >= 2 ? (
                    <View style={styles.center}>
                      <Text
                        style={{ color: colors.textSecondary, fontSize: 14 }}
                      >
                        &ldquo;{debouncedQuery}&rdquo;에 대한 검색 결과가
                        없습니다.
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.center}>
                      <Text
                        style={{ color: colors.textTertiary, fontSize: 14 }}
                      >
                        2글자 이상 입력하면 자동으로 도서를 찾아드려요.
                      </Text>
                    </View>
                  )
                }
                contentContainerStyle={{ paddingBottom: 24 }}
                showsVerticalScrollIndicator={false}
              />
            )}
          </View>

          {/* 태블릿 우측 도서 프리뷰 패널 */}
          {useSplitView ? (
            <View
              style={[
                styles.previewPane,
                {
                  backgroundColor: colors.bgSurface,
                  borderColor: colors.borderDefault,
                },
              ]}
            >
              {selectedBook ? (
                <ScrollView contentContainerStyle={styles.previewContent}>
                  <View style={{ alignItems: "center" }}>
                    <BookCover
                      uri={selectedBook.image}
                      title={selectedBook.title}
                      width={132}
                      height={190}
                    />
                  </View>
                  <Text
                    style={[styles.previewTitle, { color: colors.textPrimary }]}
                  >
                    {selectedBook.title}
                  </Text>
                  <Text
                    style={[
                      styles.previewMeta,
                      { color: colors.textSecondary },
                    ]}
                  >
                    {selectedBook.author}
                    {selectedBook.publisher
                      ? ` · ${selectedBook.publisher}`
                      : ""}
                  </Text>
                  {selectedBook.isbn ? (
                    <Text
                      style={[
                        styles.previewIsbn,
                        { color: colors.textTertiary },
                      ]}
                    >
                      ISBN {selectedBook.isbn}
                    </Text>
                  ) : null}
                  {selectedBook.description ? (
                    <Text
                      style={[styles.previewDesc, { color: colors.textBody }]}
                    >
                      {selectedBook.description}
                    </Text>
                  ) : null}

                  <Pressable
                    onPress={() => registerMutation.mutate(selectedBook)}
                    disabled={registerMutation.isPending}
                    style={({ pressed }) => [
                      styles.previewCta,
                      {
                        backgroundColor: colors.actionPrimary,
                        opacity: pressed ? 0.85 : 1,
                      },
                    ]}
                  >
                    <Plus size={18} color={colors.textInverse} />
                    <Text
                      style={[
                        styles.previewCtaText,
                        { color: colors.textInverse },
                      ]}
                    >
                      내 서재에 추가
                    </Text>
                  </Pressable>
                </ScrollView>
              ) : (
                <View style={styles.center}>
                  <Text style={{ color: colors.textTertiary, fontSize: 14 }}>
                    도서를 선택하면 상세 정보가 여기에 표시됩니다.
                  </Text>
                </View>
              )}
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: "center",
  },
  inner: {
    flex: 1,
    width: "100%",
    paddingTop: 8,
    gap: 12,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    height: 46,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    paddingHorizontal: 14,
    gap: 10,
  },
  searchInput: {
    flex: 1,
    fontSize: 15,
  },
  recentScroll: {
    maxHeight: 40,
  },
  recentRow: {
    gap: 8,
    alignItems: "center",
  },
  recentChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  contentArea: {
    flex: 1,
  },
  splitArea: {
    flexDirection: "row",
    gap: 16,
  },
  listPane: {
    flex: 1,
  },
  previewPane: {
    width: 340,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    marginBottom: 16,
    overflow: "hidden",
  },
  previewContent: {
    padding: 20,
    gap: 10,
  },
  previewTitle: {
    fontSize: 18,
    fontWeight: "700",
    lineHeight: 24,
    marginTop: 8,
  },
  previewMeta: {
    fontSize: 14,
  },
  previewIsbn: {
    fontSize: 12,
  },
  previewDesc: {
    fontSize: 14,
    lineHeight: 21,
    marginTop: 6,
  },
  previewCta: {
    marginTop: 12,
    height: 46,
    borderRadius: RADIUS.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  previewCtaText: {
    fontSize: 15,
    fontWeight: "600",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    marginBottom: 10,
    gap: 12,
  },
  rowBody: {
    flex: 1,
    gap: 3,
  },
  rowTitle: {
    fontSize: 15,
    fontWeight: "600",
    lineHeight: 20,
  },
  rowMeta: {
    fontSize: 12,
  },
  rowDesc: {
    fontSize: 12,
    lineHeight: 16,
    marginTop: 2,
  },
  addBtn: {
    width: 36,
    height: 36,
    borderRadius: RADIUS.full,
    alignItems: "center",
    justifyContent: "center",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 48,
  },
});
