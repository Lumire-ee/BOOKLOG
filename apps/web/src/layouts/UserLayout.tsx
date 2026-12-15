import type { ReactNode } from "react";
import MainSymbol from "@/assets/main_symbol.svg";
import MainSymbolDark from "@/assets/main_symbol_dark.svg";

type UserLayoutProps = {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
};

export default function UserLayout({
  title,
  subtitle,
  children,
  footer,
}: UserLayoutProps) {
  return (
    <div className="flex flex-1 items-center justify-center pt-6 pr-[max(1rem,env(safe-area-inset-right))] pb-[calc(1.5rem+env(safe-area-inset-bottom))] pl-[max(1rem,env(safe-area-inset-left))]">
      <div className="w-full max-w-sm">
        {/* Header */}
        <header className="mb-10 text-center">
          {/* TODO(optional): 로고 클릭 시 "/"(홈)으로 이동 처리 */}
          <img
            src={MainSymbol}
            alt="Booklog"
            className="mx-auto mb-4 h-16 select-none in-[.dark]:hidden"
          />
          <img
            src={MainSymbolDark}
            alt="Booklog"
            className="mx-auto mb-4 hidden h-16 select-none in-[.dark]:block"
          />
          <h1 className="typo-heading-lg text-text-primary">{title}</h1>
          {subtitle && (
            <p className="typo-body-sm text-text-secondary mt-2">{subtitle}</p>
          )}
        </header>

        {/* Form/Card */}
        <main id="main-content" tabIndex={-1} className="focus:outline-none">
          {children}
        </main>

        {/* Footer */}
        {footer && <footer className="w-full max-w-sm">{footer}</footer>}
      </div>
    </div>
  );
}
