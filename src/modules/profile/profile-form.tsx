"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Camera, ImagePlus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { AccountAvatar } from "@/components/account-avatar";
import { saveProfile } from "./actions";
import { avatarUrl, resizeTo, states, type Profile } from "./model";

const maxInput = 12 * 1024 * 1024;
const formats = ["image/jpeg","image/png","image/webp"];
const framing = { zoom:1, x:50, y:50 };

function paint(canvas: HTMLCanvasElement, bitmap: ImageBitmap, crop: typeof framing) {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Não foi possível preparar a foto.");
  const size = Math.min(bitmap.width,bitmap.height)/crop.zoom;
  const left = (bitmap.width-size)*crop.x/100;
  const top = (bitmap.height-size)*crop.y/100;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0,0,resizeTo,resizeTo);
  ctx.drawImage(bitmap,left,top,size,size,0,0,resizeTo,resizeTo);
}

export function ProfileForm({ profile }: { profile: Profile }) {
  const router = useRouter();
  const canvas = useRef<HTMLCanvasElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const [bitmap, setBitmap] = useState<ImageBitmap | null>(null);
  const [crop, setCrop] = useState(framing);
  const [avatar, setAvatar] = useState(profile.avatar_id);
  const [revision, setRevision] = useState(profile.revision);
  const [photo, setPhoto] = useState<"keep"|"replace"|"remove">("keep");
  const [name, setName] = useState(profile.full_name);
  const [pending, setPending] = useState(false);
  const [decoding, setDecoding] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => () => bitmap?.close(), [bitmap]);
  useEffect(() => {
    if (canvas.current && bitmap) paint(canvas.current,bitmap,crop);
  },[bitmap,crop]);

  async function load(file: File) {
    setError("");
    setSuccess("");
    if (!formats.includes(file.type) || file.size > maxInput) {
      setError("Escolha uma imagem JPG, PNG ou WebP de até 12 MB."); return;
    }
    setDecoding(true);
    try {
      const image = await createImageBitmap(file);
      if (image.width*image.height>40000000) {
        image.close();
        setError("A imagem é grande demais para recortar. Escolha outra foto.");
        return;
      }
      setCrop(framing);
      setBitmap(image);
      setPhoto("replace");
    } catch { setError("Não foi possível abrir essa imagem."); }
    finally { setDecoding(false); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");
    const form = new FormData(event.currentTarget);
    form.set("revision",revision);
    form.set("photo",photo);
    setPending(true);
    try {
      if (photo==="replace" && bitmap) {
        const target = canvas.current;
        if (!target) throw new Error("Prévia indisponível");
        paint(target,bitmap,crop);
        const image = await new Promise<Blob|null>(resolve=>target.toBlob(resolve,"image/jpeg",0.84));
        if (!image || image.type!=="image/jpeg") throw new Error("Imagem inválida");
        form.set("avatar",image,"perfil.jpg");
      }
      const result = await saveProfile(form);
      if ("error" in result) {setError(result.error);return;}
      setAvatar(result.avatar);
      setRevision(result.revision);
      setPhoto("keep");
      setBitmap(null);
      setSuccess("Perfil atualizado.");
      router.refresh();
    } catch { setError("Não foi possível salvar. Seus campos foram mantidos para tentar novamente."); }
    finally { setPending(false); }
  }

  return <form onSubmit={submit} className="profile-form">
    <fieldset disabled={pending || decoding}>
      <section className="profile-photo" aria-labelledby="profile-photo-heading">
        {bitmap ? <canvas className="profile-preview" ref={canvas} width={resizeTo} height={resizeTo} aria-label="Prévia da foto recortada"/> :
          <AccountAvatar key={photo==="remove"?"removed":avatar} name={name} src={avatar&&photo!=="remove"?avatarUrl(avatar):undefined}/>}
        <div>
          <h2 id="profile-photo-heading">Foto de perfil</h2>
          <p>JPG, PNG ou WebP. Apenas você verá sua foto no Hub.</p>
          <input ref={picker} type="file" accept="image/jpeg,image/png,image/webp" hidden aria-label="Arquivo da foto" onChange={event=>{
            const file=event.target.files?.[0];
            event.target.value="";
            if(file) void load(file);
          }}/>
          <div className="profile-actions">
            <button type="button" className="profile-button" onClick={()=>picker.current?.click()}><ImagePlus size={16}/>{photo==="replace"||(avatar&&photo!=="remove")?"Substituir foto":"Escolher foto"}</button>
            {(bitmap||(avatar&&photo!=="remove"))&&<button type="button" className="profile-button profile-remove" onClick={()=>{setBitmap(null);setPhoto("remove");setSuccess("");}}><Trash2 size={16}/>Remover foto</button>}
            {photo!=="keep"&&<button type="button" className="profile-button" onClick={()=>{setBitmap(null);setPhoto("keep");}}>Desfazer ajuste</button>}
          </div>
        </div>
      </section>
      {bitmap&&<section className="profile-crop" aria-label="Ajustar enquadramento">
        <h2><Camera size={17}/> Enquadramento</h2>
        <div className="profile-grid">
          <label>Zoom<input type="range" min="1" max="3" step=".01" value={crop.zoom} onChange={event=>setCrop({...crop,zoom:Number(event.target.value)})}/></label>
          <label>Posição horizontal<input type="range" min="0" max="100" value={crop.x} onChange={event=>setCrop({...crop,x:Number(event.target.value)})}/></label>
          <label>Posição vertical<input type="range" min="0" max="100" value={crop.y} onChange={event=>setCrop({...crop,y:Number(event.target.value)})}/></label>
        </div>
      </section>}
      <section className="profile-fields" aria-labelledby="profile-fields-heading">
        <h2 id="profile-fields-heading">Informações pessoais e profissionais</h2>
        <div className="profile-grid">
          <label>Nome completo<input name="full_name" autoComplete="name" maxLength={120} required value={name} onChange={event=>setName(event.target.value)}/></label>
          <label>Nome profissional ou empresa<input name="business_name" autoComplete="organization" maxLength={120} defaultValue={profile.business_name}/></label>
          <label>E-mail de contato<input name="contact_email" type="email" autoComplete="email" maxLength={254} defaultValue={profile.contact_email}/></label>
          <label>Telefone ou WhatsApp<input name="phone" type="tel" autoComplete="tel" maxLength={40} defaultValue={profile.phone}/></label>
          <label>Cidade<input name="city" autoComplete="address-level2" maxLength={100} defaultValue={profile.city}/></label>
          <label>Estado<select name="state" autoComplete="address-level1" defaultValue={profile.state}><option value="">Selecione</option>{states.map(state=><option key={state}>{state}</option>)}</select></label>
          <label>Instagram profissional<input name="instagram" placeholder="@seuperfil" maxLength={31} defaultValue={profile.instagram}/></label>
          <label>Site ou portfólio<input name="website" type="url" placeholder="https://..." maxLength={300} defaultValue={profile.website}/></label>
          <label className="profile-wide">Descrição profissional<textarea name="bio" rows={4} maxLength={600} defaultValue={profile.bio}/></label>
        </div>
      </section>
      <div className="profile-footer">
        <p>Somente o nome completo é obrigatório.</p>
        <button type="submit" className="primary-button">{pending?"Salvando…":"Salvar alterações"}</button>
      </div>
    </fieldset>
    {error&&<p className="form-error" role="alert">{error}</p>}
    {success&&<p className="profile-success" role="status">{success}</p>}
  </form>;
}
