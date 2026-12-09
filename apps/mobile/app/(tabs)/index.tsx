import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import { FlashList } from "@shopify/flash-list";
import * as Haptics from "expo-haptics";
import { BookOpen, FolderOpen, Plus, Star } from "lucide-react-native";
import { useTheme } from "@/src/theme/ThemeProvider";
import { BOOK_STATUS_LABEL, RADIUS } from "@/src/theme/tokens";
import { useResponsiveLayout } from "@/src/hooks/useResponsiveLayout";
import { useAuth } from "@/src/features/auth/AuthProvider";
import {
  fetchLibraryFolders,
  fetchUserBooks,
} from "@/src/features/books/api/bookApi";
import { BookCover } from "@/src/components/BookCover";
import { StatusBadge } from "@/src/components/StatusBadge";
import { GuestBanner } from "@/src/components/GuestBanner";
import type { BookStatus, UserBookWithInfo } from "@/src/types/db";

type StatusFilter = "all" | BookStatus;
type FolderFilter = "all" | "uncategorized" | string;

const STATUS_FILTERS: { key: StatusFilter; label: string }[] = [
  { key: "all", label: "전체" },
  { key: "reading", label: BOOK_STATUS_LABEL.reading },
  { key: "to_read", label: BOOK_STATUS_LABEL.to_read },
  { key: "completed", label: BOOK_STATUS_LABEL.completed },
  { key: "quit", label: BOOK_STATUS_LABEL.quit },
];

export default function HomeLibraryScreen() {
  const { colors } = useTheme();
  const { libraryColumns, horizontalPadding, contentMaxWidth, isTablet } =
    useResponsiveLayout();
  const { user, isGuest } = useAuth();
  const router = useRouter();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [folderFilter, setFolderFilter] = useState<FolderFilter>("all");

  const booksQuery = useQuery({
    queryKey: ["userBooks", user?.id ?? "guest"],
    queryFn: () => fetchUserBooks(user?.id ?? null),
  });

  const foldersQuery = useQuery({
    queryKey: ["libraryFolders", user?.id ?? "guest"],
    queryFn: () => fetchLibraryFolders(user?.id ?? null),
  });

  const allBooks = booksQuery.data ?? [];
  const folders = foldersQuery.data ?? [];

  const readingBooks = useMemo(
    () => allBooks.filter((b) => b.status === "reading"),
    [allBooks],
  );

  const filteredBooks = useMemo(() => {
    return allBooks.filter((item) => {
      if (statusFilter !== "all" && item.status !== statusFilter) return false;
      if (folderFilter === "uncategorized" && item.folder_id !== null) {
        return false;
      }
      if (
        folderFilter !== "all" &&
        folderFilter !== "uncategorized" &&
        item.folder_id !== folderFilter
      ) {
        return false;
      }
      return true;
    });
  }, [allBooks, folderFilter, statusFilter]);

  const handleOpenBook = (userBookId: string) => {
    void Haptics.selectionAsync();
    router.push({ pathname: "/book/[id]", params: { id: userBookId } });
  };

  const renderBookCard = ({ item }: { item: UserBookWithInfo }) => {
    const totalPages = item.page_count_override ?? item.book.page_count ?? 0;
    const progress =
      totalPages > 0 && item.current_page
        ? Math.min(100, Math.round((item.current_page / totalPages) * 100))
        : null;

    return (
      <Pressable
        onPress={() => handleOpenBook(item.id)}
        style={({ pressed }) => [
          styles.bookCard,
          {
            backgroundColor: colors.bgSurface,
            borderColor: colors.borderDefault,
            opacity: pressed ? 0.85 : 1,
          },
        ]}
      >
        <View style={styles.cardCoverWrap}>
          <BookCover
            uri={item.book.thumbnail}
            title={item.book.title}
            width={isTablet ? 104 : 84}
            height={isTablet ? 148 : 120}
          />
        </View>

        <View style={styles.cardBody}>
          <StatusBadge status={item.status} />
          <Text
            numberOfLines={2}
            style={[styles.bookTitle, { color: colors.textPrimary }]}
          >
            {item.book.title}
          </Text>
          <Text
            numberOfLines={1}
            style={[styles.bookAuthor, { color: colors.textSecondary }]}
          >
            {item.book.author}
          </Text>

          <View style={styles.metaRow}>
            {item.rating ? (
              <View style={styles.ratingWrap}>
                <Star
                  size={12}
                  color={colors.accentYellow}
                  fill={colors.accentYellow}
                />
                <Text
                  style={[styles.metaText, { color: colors.textSecondary }]}
                >
                  {item.rating}
                </Text>
              </View>
            ) : null}
            {progress !== null ? (
              <Text style={[styles.metaText, { color: colors.accentIndigo }]}>
                {progress}%
              </Text>
            ) : null}
          </View>
        </View>
      </Pressable>
    );
  };

  const ListHeader = (
    <View style={styles.headerContainer}>
      {isGuest ? <GuestBanner bookCount={allBooks.length} /> : null}

      {/* 읽는 중 하이라이트 섹션 */}
      {readingBooks.length > 0 ? (
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            읽는 중 ({readingBooks.length})
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.readingList}
          >
            {readingBooks.map((item) => {
              const total =
                item.page_count_override ?? item.book.page_count ?? 0;
              const current = item.current_page ?? 0;
              const pct =
                total > 0
                  ? Math.min(100, Math.round((current / total) * 100))
                  : 0;

              return (
                <Pressable
                  key={item.id}
                  onPress={() => handleOpenBook(item.id)}
                  style={({ pressed }) => [
                    styles.readingCard,
                    {
                      backgroundColor: colors.bgSurface,
                      borderColor: colors.borderDefault,
                      opacity: pressed ? 0.85 : 1,
                    },
                  ]}
                >
                  <BookCover
                    uri={item.book.thumbnail}
                    title={item.book.title}
                    width={54}
                    height={78}
                  />
                  <View style={styles.readingInfo}>
                    <Text
                      numberOfLines={2}
                      style={[
                        styles.readingTitle,
                        { color: colors.textPrimary },
                      ]}
                    >
                      {item.book.title}
                    </Text>
                    <Text
                      numberOfLines={1}
                      style={[
                        styles.readingAuthor,
                        { color: colors.textSecondary },
                      ]}
                    >
                      {item.book.author}
                    </Text>
                    {total > 0 ? (
                      <View style={styles.progressWrap}>
                        <View
                          style={[
                            styles.progressTrack,
                            { backgroundColor: colors.bgSurfaceSubtitle },
                          ]}
                        >
                          <View
                            style={[
                              styles.progressFill,
                              {
                                width: `${pct}%`,
                                backgroundColor: colors.accentIndigo,
                              },
                            ]}
                          />
                        </View>
                        <Text
                          style={[
                            styles.progressLabel,
                            { color: colors.textTertiary },
                          ]}
                        >
                          {current} / {total}p ({pct}%)
                        </Text>
                      </View>
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {/* 책장(폴더) 필터 */}
      {folders.length > 0 ? (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.chipRow}
        >
          {[
            { id: "all", name: "전체 책장" },
            { id: "uncategorized", name: "미분류" },
            ...folders.map((f) => ({ id: f.id, name: f.name })),
          ].map((folder) => {
            const active = folderFilter === folder.id;
            return (
              <Pressable
                key={folder.id}
                onPress={() => setFolderFilter(folder.id)}
                style={[
                  styles.chip,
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
                <FolderOpen
                  size={13}
                  color={active ? colors.textInverse : colors.textSecondary}
                />
                <Text
                  style={[
                    styles.chipText,
                    {
                      color: active ? colors.textInverse : colors.textSecondary,
                    },
                  ]}
                >
                  {folder.name}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      ) : null}

      {/* 독서 상태 필터 */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.chipRow}
      >
        {STATUS_FILTERS.map((f) => {
          const active = statusFilter === f.key;
          return (
            <Pressable
              key={f.key}
              onPress={() => setStatusFilter(f.key)}
              style={[
                styles.chip,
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
                style={[
                  styles.chipText,
                  {
                    color: active ? colors.textInverse : colors.textSecondary,
                  },
                ]}
              >
                {f.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );

  if (booksQuery.isLoading) {
    return (
      <View style={[styles.center, { backgroundColor: colors.bgBase }]}>
        <ActivityIndicator size="large" color={colors.accentIndigo} />
      </View>
    );
  }

  return (
    <View style={[styles.screen, { backgroundColor: colors.bgBase }]}>
      <View
        style={[
          styles.innerContainer,
          {
            maxWidth: contentMaxWidth,
            paddingHorizontal: horizontalPadding,
          },
        ]}
      >
        <FlashList
          key={`grid-${libraryColumns}`}
          data={filteredBooks}
          numColumns={libraryColumns}
          renderItem={renderBookCard}
          keyExtractor={(item) => item.id}
          ListHeaderComponent={ListHeader}
          ListEmptyComponent={
            <View
              style={[
                styles.emptyCard,
                {
                  backgroundColor: colors.bgSurface,
                  borderColor: colors.borderDefault,
                },
              ]}
            >
              <BookOpen size={32} color={colors.textTertiary} />
              <Text style={[styles.emptyTitle, { color: colors.textPrimary }]}>
                아직 서재에 등록된 책이 없어요
              </Text>
              <Text style={[styles.emptySub, { color: colors.textSecondary }]}>
                읽고 싶은 책이나 지금 읽고 있는 책을 검색해 추가해 보세요.
              </Text>
              <Pressable
                onPress={() => router.push("/(tabs)/search")}
                style={({ pressed }) => [
                  styles.emptyCta,
                  {
                    backgroundColor: colors.actionPrimary,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Plus size={16} color={colors.textInverse} />
                <Text
                  style={[styles.emptyCtaText, { color: colors.textInverse }]}
                >
                  책 검색하러 가기
                </Text>
              </Pressable>
            </View>
          }
          refreshControl={
            <RefreshControl
              refreshing={booksQuery.isRefetching}
              onRefresh={() => {
                void booksQuery.refetch();
                void foldersQuery.refetch();
              }}
              tintColor={colors.accentIndigo}
            />
          }
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    alignItems: "center",
  },
  innerContainer: {
    flex: 1,
    width: "100%",
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  listContent: {
    paddingTop: 8,
    paddingBottom: 32,
  },
  headerContainer: {
    gap: 14,
    marginBottom: 14,
  },
  section: {
    gap: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    letterSpacing: -0.2,
  },
  readingList: {
    gap: 12,
  },
  readingCard: {
    width: 260,
    flexDirection: "row",
    padding: 12,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    gap: 12,
  },
  readingInfo: {
    flex: 1,
    justifyContent: "space-between",
  },
  readingTitle: {
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 19,
  },
  readingAuthor: {
    fontSize: 12,
  },
  progressWrap: {
    gap: 4,
    marginTop: 6,
  },
  progressTrack: {
    height: 5,
    borderRadius: RADIUS.full,
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    borderRadius: RADIUS.full,
  },
  progressLabel: {
    fontSize: 11,
  },
  chipRow: {
    gap: 8,
  },
  chip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: RADIUS.full,
    borderWidth: 1,
  },
  chipText: {
    fontSize: 13,
    fontWeight: "500",
  },
  bookCard: {
    flex: 1,
    margin: 5,
    padding: 12,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    gap: 10,
  },
  cardCoverWrap: {
    alignItems: "center",
  },
  cardBody: {
    gap: 4,
  },
  bookTitle: {
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 19,
    marginTop: 2,
  },
  bookAuthor: {
    fontSize: 12,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 4,
  },
  ratingWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
  },
  metaText: {
    fontSize: 12,
    fontWeight: "600",
  },
  emptyCard: {
    marginTop: 24,
    padding: 28,
    borderRadius: RADIUS.xl,
    borderWidth: 1,
    alignItems: "center",
    gap: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "600",
    textAlign: "center",
  },
  emptySub: {
    fontSize: 13,
    textAlign: "center",
    lineHeight: 19,
  },
  emptyCta: {
    marginTop: 8,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
  },
  emptyCtaText: {
    fontSize: 14,
    fontWeight: "600",
  },
});
