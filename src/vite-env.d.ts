// Read these with a dot, import.meta.env.VITE_NAME: Vite then inlines that one value. Brackets make
// it inline the whole import.meta.env, every VITE_ variable of the build environment (#164).
// An import in this file would break the augmentation (vite.dev/guide/env-and-mode).
interface ViteTypeOptions {
  strictImportMetaEnv: unknown;
}

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string | undefined;
  readonly VITE_SUPABASE_PUBLISHABLE_KEY: string | undefined;
  readonly VITE_TURNSTILE_SITE_KEY: string | undefined;
}
