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
    <html lang="fr" className="h-full antialiased">
      <body className="h-full">
        <AppProvider>
          <div className="flex h-full flex-col md:flex-row">
            <Suspense fallback={<SidebarShell pathname={null} />}>
              <Sidebar />
            </Suspense>
            <main className="flex min-h-0 flex-1 flex-col overflow-y-auto bg-panel md:my-2 md:mr-2 md:rounded-xl">
              <StatusBar />
              <div className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 md:px-8">{children}</div>
            </main>
          </div>
          <Notifier />
        </AppProvider>
      </body>
    </html>
  );
}
