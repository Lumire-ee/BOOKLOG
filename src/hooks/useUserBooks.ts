import { useQuery } from "@tanstack/react-query";
import { fetchUserBooks } from "@/features/books/detail/api/userBookApi";
import {
  readCachedUserBooks,
  writeCachedUserBooks,
} from "@/features/books/detail/lib/userBooksCache";
import {
  GUEST_USER_ID,
  getGuestBooks,
} from "@/features/guest/lib/guestStorage";
import type { UserBookWithInfo } from "@/shared/types/db";

const EMPTY_USER_BOOKS: UserBookWithInfo[] = [];

type UseUserBooksResult = {
  data: UserBookWithInfo[];
  loading: boolean;
  isError: boolean;
  refetch: () => void;
};

export function useUserBooks(userId: string | null): UseUserBooksResult {
  const isGuest = !userId;
  const queryKeyId = userId ?? GUEST_USER_ID;

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["userBooks", queryKeyId],
    queryFn: async () => {
      if (!userId) {
        return getGuestBooks();
      }
      const books = await fetchUserBooks(userId);
      writeCachedUserBooks(userId, books);
      return books;
    },
    enabled: true,
    staleTime: isGuest ? 0 : 30_000,
    initialData: () => (userId ? readCachedUserBooks(userId) : getGuestBooks()),
    // 캐시된 초기 데이터는 즉시 화면에 렌더하되, 백그라운드에서 항상 최신 DB와 동기화(SWR)
    initialDataUpdatedAt: isGuest ? undefined : 0,
  });

  return {
    data: data ?? EMPTY_USER_BOOKS,
    loading: !isGuest && isLoading,
    isError: !isGuest && isError,
    refetch,
  };
}
