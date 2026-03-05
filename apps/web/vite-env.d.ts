/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_STARKNET_NETWORK: string;
  readonly VITE_BACKEND_URL: string;
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_ANON_KEY: string;
  readonly VITE_FURTIM_POOL_CONTRACT: string;
  readonly VITE_FURTIM_REWARD_CONTRACT: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
