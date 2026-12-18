/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Public address of the API, e.g. https://api.example.com. Not a secret. */
  readonly VITE_API_URL?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
