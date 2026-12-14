import GuestModeBanner from "@/features/guest/components/GuestModeBanner";
import HomeHeader from "@/features/home/components/HomeHeader";
import { useProfileNickname } from "@/features/profile/hooks/useProfileNickname";
import { resolveDisplayNickname } from "@/features/profile/lib/avatar";
import StatsDashboard from "@/features/stats/components/StatsDashboard";
import { useStatsPageController } from "@/features/stats/hooks/useStatsPageController";
import HomeLayout from "@/layouts/HomeLayout";

export default function StatsPage() {
  const {
    user,
    authLoading,
    isLoggingOut,
    onLogout,
    userBooks,
    stats,
    hasBooks,
    booksLoading,
    booksError,
    onRetryFetch,
  } = useStatsPageController();

  const { data: profileNickname, isPending: isProfileNicknamePending } =
    useProfileNickname(user?.id ?? null);

  if (authLoading) return null;

  const isGuest = !user;
  const isNicknameLoading =
    Boolean(user) && profileNickname === undefined && isProfileNicknamePending;
  const displayNickname = resolveDisplayNickname(user, profileNickname ?? null);

  return (
    <HomeLayout
      header={
        <HomeHeader
          user={user}
          onLogout={onLogout}
          isLoggingOut={isLoggingOut}
        />
      }
    >
      {isGuest ? <GuestModeBanner bookCount={userBooks.length} /> : null}
      <StatsDashboard
        stats={stats}
        userBooks={userBooks}
        hasBooks={hasBooks}
        loading={booksLoading}
        isError={booksError}
        onRetry={onRetryFetch}
        isGuest={isGuest}
        userId={user?.id ?? null}
        userCreatedAt={user?.created_at}
        displayNickname={displayNickname}
        isNicknameLoading={isNicknameLoading}
      />
    </HomeLayout>
  );
}
