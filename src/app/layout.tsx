import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppProvider } from "@/components/AppProvider";
import { Suspense } from "react";
import { Sidebar, SidebarShell } from "@/components/Sidebar";
import { Notifier } from "@/components/Notifier";
import { StatusBar } from "@/components/StatusBar";

export const metadata: Metadata = {
  title: "Calendrier Sport",
  description: "Le calendrier des matchs de tes équipes de foot et de LoL esports",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = {
  themeColor: "#15161c",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="fr" className="h-full antialiased" suppressHydrationWarning>
      <body className="flex h-full flex-col">
        <AppProvider>
          {/* Barre de titre, visible seulement dans l'app de bureau */}
          <div className="titlebar">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/icon.svg" alt="" className="h-4 w-4" />
            Calendrier Sport
          </div>
          <div className="flex min-h-0 flex-1 flex-col md:flex-row">
            <Suspense fallback={<SidebarShell pathname={null} />}>
              <Sidebar />
            </Suspense>
            <main className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-panel md:my-2 md:mr-2 md:rounded-xl">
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
