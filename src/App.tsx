import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ThemeProvider } from "next-themes";
import { BrowserRouter } from "react-router-dom";
import { AuthProvider } from "./features/auth/provider/AuthProvider";
import AppRouter from "./router";
import { Toaster } from "./components/ui/sonner";
import BookDetailModalHost from "./features/books/detail/components/BookDetailModalHost";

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
            <BookDetailModalHost />
            <div className="bg-bg-base min-h-screen w-full">
              <div className="flex min-h-screen flex-col">
                <div className="flex flex-1 items-center justify-center">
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
