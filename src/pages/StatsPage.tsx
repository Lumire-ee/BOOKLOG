import GuestModeBanner from "@/features/guest/components/GuestModeBanner";
import HomeHeader from "@/features/home/components/HomeHeader";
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

  if (authLoading) return null;

  const isGuest = !user;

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
      />
    </HomeLayout>
  );
}
