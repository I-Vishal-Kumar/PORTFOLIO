import type { Metadata } from "next";
import { Fraunces, Inter, Caveat } from "next/font/google";
import "./globals.css";
import { SeasonProvider } from "@/components/providers/SeasonProvider";
import SmoothScroll from "@/components/providers/SmoothScroll";

// Display serif (DESIGN_SPEC §2). Variable weights + optical sizing.
const fraunces = Fraunces({
  subsets: ["latin"],
  variable: "--font-fraunces",
  display: "swap",
  axes: ["opsz", "SOFT", "WONK"],
});

// UI / body.
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

// Hand-written annotations only.
const caveat = Caveat({
  weight: ["400", "600"],
  subsets: ["latin"],
  variable: "--font-caveat",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Vishal Kumar — Full-Stack Developer",
  description:
    "Full-stack (MERN) developer. A living, seasonal portfolio — engineering work first, with a garden that grows as you scroll.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      data-theme="summer"
      className={`${fraunces.variable} ${inter.variable} ${caveat.variable} antialiased`}
    >
      <body className="min-h-dvh">
        <SeasonProvider>
          <SmoothScroll>{children}</SmoothScroll>
        </SeasonProvider>
      </body>
    </html>
  );
}
