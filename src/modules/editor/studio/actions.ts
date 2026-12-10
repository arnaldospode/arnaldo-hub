"use server";

import { randomUUID } from "node:crypto";
import { requireUser } from "@/lib/auth";
import { createSupabase } from "@/lib/supabase/server";
import { bucket, demoPhoto, documentSchema, emptyIdentity, identitySchema, maxUpload, type ArtDocument, type Asset, type Identity, type Project } from "./model";

const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const allowed = { "image/jpeg":"jpg", "image/png":"png", "image/webp":"webp" } as const;
const columns = "id,name,document,revision,created_at,updated_at";
const ownsAsset = (path: string, owner: string) => path.startsWith(owner + "/");

export async function loadStudio() {
  const user = await requireUser();
  const db = await createSupabase();
  const [projects, assets, identity] = await Promise.all([
    db.from("art_projects").select(columns).eq("user_id", user.id).order("updated_at",{ascending:false}).limit(100).returns<Project[]>(),
    db.from("art_assets").select("path,name,kind").eq("user_id", user.id).order("created_at",{ascending:false}).limit(200).returns<Asset[]>(),
    db.from("art_identities").select("settings").eq("user_id", user.id).maybeSingle(),
  ]);
  if (projects.error || assets.error || identity.error) return { error: "O armazenamento do estúdio está indisponível. O editor original continua disponível." } as const;
  return {
    projects: projects.data.flatMap((project) => {
      const parsed = documentSchema.safeParse(project.document);
      return parsed.success ? [{ ...project, document:parsed.data }] : [];
    }),
    assets: assets.data,
    identity: identitySchema.safeParse(identity.data?.settings).data ?? emptyIdentity,
  };
}

export async function saveProject(id: string, revision: number | null, name: string, document: ArtDocument) {
  const user = await requireUser();
  const parsed = documentSchema.safeParse(document);
  if (!uuid.test(id) || typeof name !== "string" || !name.trim() || name.trim().length>100 || !parsed.success ||
      (revision!==null && (!Number.isSafeInteger(revision)||revision<0)) ||
      parsed.data.layers.some(layer=>layer.asset && layer.asset!==demoPhoto && !ownsAsset(layer.asset,user.id))) {
    return { error:"Revise o nome e os elementos do projeto." } as const;
  }
  const db = await createSupabase();
  const values = { name:name.trim(),document:parsed.data,updated_at:new Date().toISOString() };
  const operation = revision===null
    ? db.from("art_projects").insert({id,user_id:user.id,...values})
    : db.from("art_projects").update({...values,revision:revision+1}).eq("id",id).eq("user_id",user.id).eq("revision",revision);
  const {data,error}=await operation.select(columns).maybeSingle<Project>();
  if(error || !data) return {error:!data && (!error || error.code==="23505") ? "O projeto mudou em outra sessão. Duplique a versão aberta para guardar estas alterações." : "Não foi possível salvar o projeto."} as const;
  return { project:{ ...data, document:parsed.data } };
}

export async function removeProject(id: string) {
  const user=await requireUser();
  if(!uuid.test(id)) return {error:"Projeto inválido."};
  const db=await createSupabase();
  const {data,error}=await db.from("art_projects").delete().eq("id",id).eq("user_id",user.id).select("id").maybeSingle();
  return error||!data ? {error:"Não foi possível excluir o projeto."} : {ok:true};
}

export async function saveIdentity(settings: Identity) {
  const user=await requireUser();
  const parsed=identitySchema.safeParse(settings);
  if(!parsed.success || [parsed.data.logo,parsed.data.watermark,...parsed.data.secondaryLogos].some(path=>path&&!ownsAsset(path,user.id))) {
    return {error:"Revise as informações da identidade visual."};
  }
  const db=await createSupabase();
  const {error}=await db.from("art_identities").upsert({user_id:user.id,settings:parsed.data});
  return error ? {error:"Não foi possível salvar a identidade."} : {ok:true};
}

export async function uploadStudioAsset(form: FormData) {
  const user=await requireUser();
  const file=form.get("file"), kind=form.get("kind");
  if(!(file instanceof File) || (kind!=="photo"&&kind!=="logo") || !file.size || file.size>maxUpload || !Object.hasOwn(allowed,file.type)) {
    return {error:"Use JPEG, PNG ou WebP de até 2,5 MB."} as const;
  }
  const bytes=new Uint8Array(await file.slice(0,12).arrayBuffer());
  const magic = file.type==="image/png" ? bytes[0]===137 && bytes[1]===80 && bytes[2]===78 && bytes[3]===71
    : file.type==="image/jpeg" ? bytes[0]===255 && bytes[1]===216 && bytes[2]===255
    : String.fromCharCode(...bytes.slice(0,4))==="RIFF" && String.fromCharCode(...bytes.slice(8,12))==="WEBP";
  if(!magic) return {error:"O arquivo não corresponde ao formato informado."} as const;
  const db=await createSupabase();
  const path=`${user.id}/${randomUUID()}.${allowed[file.type as keyof typeof allowed]}`;
  const asset:Asset={path,name:file.name.trim().slice(0,160)||"Imagem",kind};
  const {error:storageError}=await db.storage.from(bucket).upload(path,file,{contentType:file.type,upsert:false});
  if(storageError) return {error:"Não foi possível enviar a imagem."} as const;
  const {error}=await db.from("art_assets").insert({...asset,user_id:user.id});
  if(error) {
    await db.storage.from(bucket).remove([path]);
    return {error:"Não foi possível registrar a imagem."} as const;
  }
  return {asset};
}
