import { z } from "zod";
import { getUser } from "@/lib/auth";
import { createSupabase } from "@/lib/supabase/server";
import { readProfile } from "@/modules/profile/data";
import { avatarBucket, avatarFile } from "@/modules/profile/model";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };

export async function GET(request: Request) {
  const user = await getUser();
  if (!user) return new Response(null, { status: 401, headers });
  const version = z.uuid().safeParse(new URL(request.url).searchParams.get("v"));
  if (!version.success) return new Response(null, { status: 404, headers });
  const { profile } = await readProfile(user.id);
  if (profile?.avatar_id !== version.data) return new Response(null, { status: 404, headers });
  const db = await createSupabase();
  const { data, error } = await db.storage.from(avatarBucket).download(avatarFile(user.id,version.data));
  if (error || !data) return new Response(null, { status: 404, headers });
  return new Response(data, { headers: { ...headers, "Content-Type": "image/jpeg" } });
}
