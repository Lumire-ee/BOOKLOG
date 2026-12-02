import type { ReactNode } from "react";
import AppFooter from "@/components/AppFooter";

type HomeLayoutProps = {
  header: ReactNode;
  children: ReactNode;
};

export default function HomeLayout({ header, children }: HomeLayoutProps) {
  return (
    <div className="bg-gray-6 min-h-dvh w-full overflow-x-clip">
      <div className="mx-auto flex min-h-dvh w-full max-w-4xl min-w-0 flex-col pt-6 pr-[max(1rem,env(safe-area-inset-right))] pb-[calc(1.5rem+env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))] sm:px-6 lg:px-8">
        <div className="flex min-w-0 flex-1 flex-col gap-8">
          {header}
          <main className="min-w-0 flex-1 space-y-8">{children}</main>
        </div>
        <AppFooter />
      </div>
    </div>
  );
}
