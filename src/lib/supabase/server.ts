import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { getSupabaseConfig, sessionCookieOptions } from "./config";

export async function createSupabase() {
  const { url, key } = getSupabaseConfig();
  const jar = await cookies();

  return createServerClient(url, key, {
    cookieOptions: sessionCookieOptions,
    cookies: {
      getAll: () => jar.getAll(),
      setAll(values) {
        try {
          for (const { name, value, options } of values) jar.set(name, value, options);
        } catch {
          // O middleware atualiza cookies durante a renderização de Server Components.
        }
      },
    },
  });
}
