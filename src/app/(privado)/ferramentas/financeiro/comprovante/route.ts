import { getUser } from "@/lib/auth";
import { createSupabase } from "@/lib/supabase/server";

export async function GET(request:Request){
  const user=await getUser(),path=new URL(request.url).searchParams.get("arquivo")??"";
  const headers={"Cache-Control":"private, no-store","X-Content-Type-Options":"nosniff"};
  if(!user)return new Response(null,{status:401,headers});
  if(!path.startsWith(user.id+"/")||!/^[a-f\d-]{36}\/[a-f\d-]{36}\.(pdf|jpg|png|webp)$/.test(path))return new Response(null,{status:404,headers});
  const db=await createSupabase();
  const {data,error}=await db.storage.from("finance-receipts").download(path);
  if(error||!data)return new Response(null,{status:404,headers});
  return new Response(data,{headers:{...headers,"Content-Type":"application/octet-stream","Content-Disposition":`attachment; filename="comprovante.${path.split(".").at(-1)}"`}});
}
