import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppProvider } from "@/components/AppProvider";
import { Suspense } from "react";
import { Sidebar, SidebarShell } from "@/components/Sidebar";
import { Notifier } from "@/components/Notifier";
import { StatusBar } from "@/components/StatusBar";
import { ThemeWatcher } from "@/lib/theme";
import { THEME_SCRIPT } from "@/lib/theme-script";

export const metadata: Metadata = {
  title: "NextMatch",
  description: "Le calendrier des matchs de tes équipes de foot, de LoL, de Rocket League et de F1",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#c6c3c3" },
    { media: "(prefers-color-scheme: dark)", color: "#0b0a0d" },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className="h-full antialiased" suppressHydrationWarning>
      <head>
        {/* Thème jour / nuit posé avant le premier affichage, sans flash */}
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="flex h-full flex-col">
        <ThemeWatcher />
        <AppProvider>
          {/* Barre de titre, visible seulement dans l'app de bureau */}
          <div className="titlebar">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icon.svg" alt="" className="h-4 w-4" />
            NextMatch
          </div>
          <div className="flex min-h-0 flex-1 flex-col md:flex-row">
            <Suspense fallback={<SidebarShell pathname={null} />}>
              <Sidebar />
            </Suspense>
            <main className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-surface md:my-3.5 md:mr-3.5 md:ml-3.5 md:rounded-2xl md:ring-1 md:ring-line">
              <StatusBar />
              <div className="mx-auto w-full max-w-4xl flex-1 px-4 pt-6 pb-24 md:px-8 md:pb-8">
                {children}
              </div>
            </main>
          </div>
          <Notifier />
        </AppProvider>
      </body>
    </html>
  );
}
