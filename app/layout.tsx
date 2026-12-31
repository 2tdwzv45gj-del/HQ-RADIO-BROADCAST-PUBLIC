import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://www.hqradiobroadcast.app"),
  title: "Listen to Radio Stations Worldwide | HQ RADIO BROADCAST",
  description:
    "Discover and listen to radio stations from around the world. Explore music, genres and radio stations by country with HQ RADIO BROADCAST.",
  alternates: {
    canonical: "https://www.hqradiobroadcast.app",
  },
  openGraph: {
    type: "website",
    url: "https://www.hqradiobroadcast.app",
    siteName: "HQ RADIO BROADCAST",
    title: "Listen to Radio Stations Worldwide | HQ RADIO BROADCAST",
    description:
      "Discover and listen to radio stations from around the world. Explore music, genres and radio stations by country.",
    locale: "en_US",
  },
  twitter: {
    card: "summary",
    title: "Listen to Radio Stations Worldwide | HQ RADIO BROADCAST",
    description:
      "Discover and listen to radio stations from around the world. Explore music, genres and radio stations by country.",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}<Analytics /></body>
    </html>
  );
}
