import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import ThemeProvider from "./components/ThemeProvider";
import ServiceWorkerRegister from "./components/ServiceWorkerRegister";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "LinguaFlow — Learn through video",
  description: "Learn languages through interactive dual-language subtitles.",
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: "LinguaFlow", statusBarStyle: "default" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [{ media: "(prefers-color-scheme: light)", color: "#f5f6f1" }, { media: "(prefers-color-scheme: dark)", color: "#111a31" }],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col"><ThemeProvider><ServiceWorkerRegister />{children}</ThemeProvider></body>
    </html>
  );
}
