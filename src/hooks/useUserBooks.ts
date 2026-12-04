import { useQuery } from "@tanstack/react-query";
import { fetchUserBooks } from "@/features/books/detail/api/userBookApi";
import {
  readCachedUserBooks,
  writeCachedUserBooks,
} from "@/features/books/detail/lib/userBooksCache";
import type { UserBookWithInfo } from "@/shared/types/db";

const EMPTY_USER_BOOKS: UserBookWithInfo[] = [];

type UseUserBooksResult = {
  data: UserBookWithInfo[];
  loading: boolean;
  isError: boolean;
  refetch: () => void;
};

export function useUserBooks(userId: string | null): UseUserBooksResult {
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["userBooks", userId],
    queryFn: async () => {
      const books = await fetchUserBooks(userId as string);
      writeCachedUserBooks(userId as string, books);
      return books;
    },
    enabled: !!userId,
    staleTime: 30_000,
    initialData: () => (userId ? readCachedUserBooks(userId) : undefined),
    // 캐시된 초기 데이터는 즉시 화면에 렌더하되, 백그라운드에서 항상 최신 DB와 동기화(SWR)
    initialDataUpdatedAt: 0,
  });

  return {
    data: data ?? EMPTY_USER_BOOKS,
    loading: !!userId && isLoading,
    isError,
    refetch,
  };
}
