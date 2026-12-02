import { Suspense, lazy, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { BrowserRouter, useSearchParams } from "react-router-dom";
import { AuthProvider } from "./features/auth/provider/AuthProvider";
import AppRouter from "./router";
import { Toaster } from "./components/ui/sonner";

const BookDetailModalHost = lazy(
  () => import("./features/books/detail/components/BookDetailModalHost"),
);

function BookDetailModalGate() {
  const [searchParams] = useSearchParams();
  const hasBookId = Boolean(searchParams.get("bookId"));
  const [shouldMount, setShouldMount] = useState(hasBookId);

  if (hasBookId && !shouldMount) {
    setShouldMount(true);
  }

  if (!shouldMount) return null;

  return (
    <Suspense fallback={null}>
      <BookDetailModalHost />
    </Suspense>
  );
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      retry: 1,
    },
  },
});

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider attribute="class" defaultTheme="system" enableSystem>
        <BrowserRouter>
          <AuthProvider>
            <Toaster position="top-center" />
            <BookDetailModalGate />
            <div className="bg-bg-base min-h-dvh w-full">
              <div className="flex min-h-dvh w-full min-w-0 flex-col">
                <div className="flex w-full min-w-0 flex-1 items-center justify-center">
                  <AppRouter />
                </div>
              </div>
            </div>
          </AuthProvider>
        </BrowserRouter>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
