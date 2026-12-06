/** API exposée par l'app de bureau (Electron), absente dans un navigateur. */
export interface DesktopApi {
  isDesktop: true;
  notify: (title: string, body: string) => void;
  changeMode: () => void;
}

declare global {
  interface Window {
    desktop?: DesktopApi;
  }
}

export function getDesktop(): DesktopApi | null {
  return typeof window !== "undefined" && window.desktop ? window.desktop : null;
}
