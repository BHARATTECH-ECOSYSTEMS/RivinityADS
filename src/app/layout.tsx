import type { Metadata } from "next";
import Script from "next/script";
import { MotionConfig } from "motion/react";
import { Anek_Latin, Outfit } from "next/font/google";
import "./globals.css";
import "leaflet/dist/leaflet.css";

const outfit = Outfit({ variable: "--font-outfit", weight: ["400", "500", "600", "700"], subsets: ["latin"] });
const anekLatin = Anek_Latin({ variable: "--font-anek-latin", subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: "RivinityADS | Advertising, made clearer",
  description: "Explore advertiser campaign and publisher website workflows in the RivinityADS frontend prototype.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${anekLatin.variable} ${outfit.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full flex flex-col">
        <Script id="reel-motion" strategy="beforeInteractive">
          {"document.documentElement.classList.add('rl-js')"}
        </Script>
        <MotionConfig reducedMotion="user">{children}</MotionConfig>
      </body>
    </html>
  );
}
