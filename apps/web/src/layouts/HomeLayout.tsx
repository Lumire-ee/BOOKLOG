import type { ReactNode } from "react";
import { useLocation } from "react-router-dom";
import AppFooter from "@/components/AppFooter";
import { isMobileBottomNavRoute } from "@/features/home/lib/mobileBottomNav";
import { cn } from "@/lib/utils";

type HomeLayoutProps = {
  header: ReactNode;
  children: ReactNode;
};

export default function HomeLayout({ header, children }: HomeLayoutProps) {
  const { pathname } = useLocation();
  const hasMobileBottomNav = isMobileBottomNavRoute(pathname);

  return (
    <div className="bg-bg-base min-h-dvh w-full overflow-x-clip">
      <div
        className={cn(
          "mx-auto flex min-h-dvh w-full max-w-4xl min-w-0 flex-col pt-[calc(1.5rem+env(safe-area-inset-top))] pr-[max(1rem,env(safe-area-inset-right))] pl-[max(1rem,env(safe-area-inset-left))] sm:px-6 lg:px-8",
          hasMobileBottomNav
            ? "pb-[calc(6.25rem+env(safe-area-inset-bottom))] sm:pb-6"
            : "pb-[calc(1.5rem+env(safe-area-inset-bottom))]",
        )}
      >
        <div className="flex min-w-0 flex-1 flex-col gap-6 sm:gap-10">
          {header}
          <main
            id="main-content"
            tabIndex={-1}
            className="min-w-0 flex-1 space-y-6 focus:outline-none sm:space-y-12"
          >
            {children}
          </main>
        </div>
        <AppFooter />
      </div>
    </div>
  );
}
