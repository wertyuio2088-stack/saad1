export interface NexusDesktopInfo {
  name: string;
  edition: string;
  version: string;
  isPackaged: boolean;
  platform: string;
  arch: string;
  electron: string;
}

export interface NexusDesktopPaths {
  appRoot: string;
  dataDir: string;
  mediaDir: string;
  exportsDir: string;
}

export interface NexusDesktopAPI {
  isDesktop: boolean;
  platform: string;
  getAppInfo: () => Promise<NexusDesktopInfo>;
  openFileDialog: (options?: { filters?: Array<{ name: string; extensions: string[] }> }) => Promise<string | null>;
  openFolderDialog: () => Promise<string | null>;
  openPath: (targetPath: string) => Promise<string>;
  openExternal: (url: string) => Promise<boolean>;
  showNotification: (title: string, body: string) => Promise<boolean>;
  getUserDataPaths: () => Promise<NexusDesktopPaths>;
}

declare global {
  interface Window {
    nexusDesktop?: NexusDesktopAPI;
  }
}

export {};
