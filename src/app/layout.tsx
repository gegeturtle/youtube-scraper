import { Analytics } from "@vercel/analytics/next";
import type { Metadata } from "next";
import { Suspense } from "react";
import { FloatingScrollbar } from "@/component/floating-scrollbar";
import { ToastProvider } from "@/component/toast";
import "./globals.css";

export const metadata: Metadata = {
  title: "devdigest — developer tech, distilled",
  description: "A daily digest of the developer tools and AI videos worth watching.",
  icons: { icon: { url: "/dev-digest-play-bracket-icon.svg", type: "image/svg+xml", sizes: "any" } },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <ToastProvider>
          <Suspense fallback={<div className="app-loading" aria-label="Loading" />}>
            {children}
          </Suspense>
          <FloatingScrollbar />
        </ToastProvider>
        <Analytics />
      </body>
    </html>
  );
}
