import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = { title: "devdigest — developer tech, distilled", description: "A daily digest of the developer tools and AI videos worth watching." };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="en" className="h-full antialiased"><body className="min-h-full flex flex-col">{children}</body></html>;
}
