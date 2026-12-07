import { useQuery } from "@tanstack/react-query";
import { fetchLibraryFolders } from "@/features/home/api/libraryFolderApi";
import {
  GUEST_USER_ID,
  getGuestFolders,
} from "@/features/guest/lib/guestStorage";

export function useLibraryFolders(userId: string | null) {
  const isGuest = !userId;

  return useQuery({
    queryKey: ["libraryFolders", userId ?? GUEST_USER_ID],
    queryFn: async () => {
      if (!userId) return getGuestFolders();
      return fetchLibraryFolders(userId);
    },
    enabled: true,
    staleTime: isGuest ? 0 : 30_000,
    initialData: () => (isGuest ? getGuestFolders() : undefined),
  });
}
