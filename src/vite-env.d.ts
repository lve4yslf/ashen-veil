/// <reference types="vite/client" />

interface ImportMeta {
  readonly hot?: {
    dispose(callback: () => void): void;
  };
}
