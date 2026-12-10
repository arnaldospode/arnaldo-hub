import { getUser } from "@/lib/auth";
import { createSupabase } from "@/lib/supabase/server";
import { bucket } from "@/modules/editor/studio/model";

export async function GET(request: Request) {
  const user = await getUser();
  const path = new URL(request.url).searchParams.get("arquivo") ?? "";
  const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  if (!user) return new Response(null, { status: 401, headers });
  if (!path.startsWith(user.id+"/") || !/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/.test(path)) {
    return new Response(null, { status: 404, headers });
  }
  const db = await createSupabase();
  const { data, error } = await db.storage.from(bucket).download(path);
  if (error || !data) return new Response(null, { status: 404, headers });
  const extension=path.split(".").at(-1);
  return new Response(data,{headers:{...headers,"Content-Type":extension==="jpg"?"image/jpeg":`image/${extension}`}});
}
