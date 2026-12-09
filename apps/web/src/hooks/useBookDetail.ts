import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchUserBookDetail } from "@/features/books/detail/api/userBookApi";
import type { UserBookWithInfo } from "@/shared/types/db";

type UseBookDetailResult = {
  data: UserBookWithInfo | null;
  loading: boolean;
  isNotesLoading: boolean;
  isError: boolean;
  refetch: () => void;
};

export function useBookDetail(userBookId: string | null): UseBookDetailResult {
  const queryClient = useQueryClient();

  const { data, isLoading, isPlaceholderData, isError, refetch } = useQuery({
    queryKey: ["userBookDetail", userBookId],
    queryFn: () => fetchUserBookDetail(userBookId as string),
    enabled: !!userBookId,
    staleTime: 5 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
    placeholderData: () => {
      if (!userBookId) return undefined;
      const listQueries = queryClient.getQueriesData<UserBookWithInfo[]>({
        queryKey: ["userBooks"],
      });
      for (const [, books] of listQueries) {
        const matched = books?.find((item) => item.id === userBookId);
        if (matched) {
          return {
            ...matched,
            notes_md: matched.notes_md ?? null,
          };
        }
      }
      return undefined;
    },
  });

  return {
    data: data ?? null,
    loading: !!userBookId && isLoading && !data,
    isNotesLoading: !!userBookId && isPlaceholderData,
    isError,
    refetch,
  };
}
