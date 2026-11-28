/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "http" để gọi BE thật, bỏ trống để chạy mock */
  readonly VITE_API?: string;
  readonly VITE_API_BASE?: string;
}
