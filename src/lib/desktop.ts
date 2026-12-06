/** API exposée par l'app de bureau (Electron), absente dans un navigateur. */
export interface DesktopApi {
  isDesktop: true;
  notify: (title: string, body: string) => void;
  /** Rouvre la fenêtre de lancement pour modifier la clé football-data.org */
  editKey: () => void;
  /** Accorde la barre de titre de la fenêtre au thème de l'app */
  setTheme?: (theme: "light" | "dark") => void;
}

declare global {
  interface Window {
    desktop?: DesktopApi;
  }
}

export function getDesktop(): DesktopApi | null {
  return typeof window !== "undefined" && window.desktop ? window.desktop : null;
}
