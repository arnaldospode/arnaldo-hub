"use server";

import { revalidatePath } from "next/cache";
import { requireUser } from "@/lib/auth";
import { createSupabase } from "@/lib/supabase/server";
import { avatarBucket, avatarFile, avatarMaxBytes, profileFields, resizeTo } from "./model";

function isSizedJpeg(bytes: Uint8Array) {
  if (bytes[0] !== 255 || bytes[1] !== 216 || bytes.at(-2) !== 255 || bytes.at(-1) !== 217) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  for (let offset = 2; offset + 4 <= bytes.length;) {
    if (bytes[offset++] !== 255) return false;
    while (bytes[offset] === 255) offset++;
    const marker = bytes[offset++];
    if (offset + 2 > bytes.length || marker === 218 || marker === 217) return false;
    const size = view.getUint16(offset);
    if (size < 2 || offset + size > bytes.length) return false;
    if (marker === 192 || marker === 194) {
      return size >= 8 && view.getUint16(offset + 3) === resizeTo && view.getUint16(offset + 5) === resizeTo;
    }
    offset += size;
  }
  return false;
}

export async function saveProfile(form: FormData): Promise<{ error: string } | { revision: string; avatar: string | null }> {
  const user = await requireUser();
  const parsed = profileFields.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: "Confira o nome, e-mail, Instagram e endereço do portfólio. Use http:// ou https:// no endereço." };
  const { photo, revision, ...fields } = parsed.data;
  const db = await createSupabase();
  const existing = await db.from("hub_profiles").select("avatar_id,revision").eq("user_id",user.id).maybeSingle<{ avatar_id:string|null; revision:string }>();
  if (existing.error) return { error: "O perfil está indisponível. Tente novamente." };
  if ((existing.data?.revision ?? "") !== revision) return { error: "O perfil mudou em outra sessão. Recarregue a página antes de salvar novamente." };

  const previous = existing.data?.avatar_id ?? null;
  let avatar = photo === "remove" ? null : previous;
  let uploaded: string | null = null;
  const bucket = db.storage.from(avatarBucket);
  if (photo === "replace") {
    const image = form.get("avatar");
    if (!(image instanceof File) || image.type !== "image/jpeg" || image.size < 10 || image.size > avatarMaxBytes) {
      return { error: "A foto otimizada deve ter até 300 KB. Selecione a imagem novamente." };
    }
    const bytes = new Uint8Array(await image.arrayBuffer());
    if (!isSizedJpeg(bytes)) return { error: "Não foi possível validar a imagem." };
    avatar = crypto.randomUUID();
    uploaded = avatarFile(user.id,avatar);
    const { error } = await bucket.upload(uploaded,image,{ contentType:"image/jpeg", upsert:false });
    if (error) return { error: "Não foi possível enviar a foto. Tente novamente." };
  }

  const next = crypto.randomUUID();
  const record = { ...fields, avatar_id:avatar, revision:next };
  const result = revision
    ? await db.from("hub_profiles").update(record).eq("user_id",user.id).eq("revision",revision).select("revision").maybeSingle()
    : await db.from("hub_profiles").insert({ ...record,user_id:user.id }).select("revision").single();
  if (result.error || !result.data) {
    // If the network dropped after committing, avoid deleting an object that may still be referenced.
    const saved = await db.from("hub_profiles").select("revision,avatar_id").eq("user_id",user.id).maybeSingle();
    if (saved.data?.revision !== next) {
      if (uploaded && !saved.error && saved.data?.avatar_id !== avatar) await bucket.remove([uploaded]);
      return { error: "Não foi possível confirmar o salvamento. Recarregue a página e confira seu perfil." };
    }
  }

  if (previous && previous !== avatar) await bucket.remove([avatarFile(user.id,previous)]);
  revalidatePath("/", "layout");
  return { revision:next, avatar };
}
