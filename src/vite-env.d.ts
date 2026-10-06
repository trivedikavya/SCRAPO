/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** GitHub OAuth App Client ID, used for the optional "Sign in with GitHub" flow. */
  readonly VITE_GITHUB_CLIENT_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
