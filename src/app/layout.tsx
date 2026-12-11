import type { Metadata, Viewport } from "next";
import { Archivo, Inter } from "next/font/google";
import "./globals.css";
import { AppProvider } from "@/components/AppProvider";
import { Suspense } from "react";
import { Sidebar, SidebarShell } from "@/components/Sidebar";
import { TopMenu, TopMenuShell } from "@/components/TopMenu";
import { Notifier } from "@/components/Notifier";
import { StatusBar } from "@/components/StatusBar";
import { ThemeWatcher } from "@/lib/theme";
import { THEME_SCRIPT } from "@/lib/theme-script";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
// L'axe « wdth » donne la version élargie des titres
const archivo = Archivo({ subsets: ["latin"], axes: ["wdth"], style: ["normal", "italic"], variable: "--font-archivo" });

export const metadata: Metadata = {
  title: "NextMatch",
  description: "Le calendrier des matchs de tes équipes de foot, de LoL, de Rocket League et de F1",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#15213b",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className={`${inter.variable} ${archivo.variable} dark h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* Thème jour / nuit posé avant le premier affichage, sans flash */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex h-full flex-col">
        <ThemeWatcher />
        <AppProvider>
          {/* Bandeau avec le nom de l'app, puis les menus */}
          <div className="banner">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icon.svg" alt="" className="h-8 w-8" />
            <span className="font-display text-xl font-extrabold italic">
              next<span className="text-[#f5cb84]">match</span>
            </span>
          </div>
          <Suspense fallback={<TopMenuShell pathname={null} sport={null} />}>
            <TopMenu />
          </Suspense>
          <div className="flex min-h-0 flex-1 flex-col md:flex-row">
            <Suspense fallback={<SidebarShell pathname={null} />}>
              <Sidebar />
            </Suspense>
            <main className="flex min-h-0 flex-1 flex-col overflow-hidden bg-surface md:my-3.5 md:mr-3.5 md:ml-3.5 md:rounded-2xl md:ring-1 md:ring-line">
              {/* Seul le contenu défile : le bandeau et les menus restent en haut */}
              <div className="@container flex min-h-0 flex-1 flex-col overflow-y-auto">
                <StatusBar />
                <div className="mx-auto w-full max-w-4xl flex-1 px-4 pt-6 pb-24 transition-[max-width] duration-300 has-[[data-wide]]:max-w-7xl md:px-8 md:pb-8">
                  {children}
                </div>
              </div>
            </main>
          </div>
          <Notifier />
        </AppProvider>
      </body>
    </html>
  );
}
