import { useQuery } from "@tanstack/react-query";
import { getProfileNickname } from "@/features/profile/api/profileApi";
import {
  readCachedProfileNickname,
  writeCachedProfileNickname,
} from "@/features/profile/lib/profileNicknameCache";

export function useProfileNickname(userId: string | null) {
  return useQuery({
    queryKey: ["profileNickname", userId],
    queryFn: async () => {
      if (!userId) return null;
      const { nickname, error } = await getProfileNickname(userId);
      if (error) throw error;
      writeCachedProfileNickname(userId, nickname);
      return nickname;
    },
    initialData: () => (userId ? readCachedProfileNickname(userId) : undefined),
    initialDataUpdatedAt: 0,
    staleTime: 5 * 60 * 1000,
    enabled: Boolean(userId),
  });
}
