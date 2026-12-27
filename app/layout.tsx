import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { LandingProvider } from "@/components/landing-provider";

const lexend = localFont({
  src: "../public/fonts/Lexend-Variable.ttf",
  variable: "--font-lexend",
  display: "swap",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: "Nexo. Tu n’as pas à trouver les mots.",
  description: "Un compagnon pour les jours où c’est dur de parler. Il écoute, sans juger et sans rien exiger. Application en préparation.",
  robots: { index: false, follow: false },
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  interactiveWidget: "resizes-content",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" className={`${lexend.variable} antialiased`}>
      <body className="flex min-h-svh flex-col font-sans"><LandingProvider>{children}</LandingProvider></body>
    </html>
  );
}
