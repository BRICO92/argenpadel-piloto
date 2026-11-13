import { createClient } from "@supabase/supabase-js";

const enabled = process.env.NEXT_PUBLIC_SUPABASE_ENABLED === "true";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

// Keep the pilot's local-only behavior until tournament writes and auth have
// been validated end-to-end against the secured database. Enabling Supabase
// must be an explicit rollout decision, not an accidental side effect of
// adding URL/key environment variables.
export const supabase = enabled && url && key
  ? createClient(url, key, {
      auth: {
        flowType: "pkce",
        detectSessionInUrl: true,
      },
    })
  : null;
