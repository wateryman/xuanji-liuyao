/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 解卦后端地址（前后端不同域时设置），默认 /api/jiegua */
  readonly VITE_JIEGUA_API?: string;
}
