"use client";

import { useEffect, useRef, type PointerEvent } from "react";
import { assetUrl, type ArtDocument } from "./model";
import { renderArt, type Images } from "./render";

const imageCache = new Map<string, Promise<HTMLImageElement>>();
function getImage(path: string) {
  const cached=imageCache.get(path);
  if(cached) return cached;
  const result=new Promise<HTMLImageElement>((resolve,reject)=>{
    const image=new Image();
    image.onload=()=>resolve(image);
    image.onerror=()=>reject(new Error("Imagem indisponível."));
    image.src=assetUrl(path);
  });
  imageCache.set(path,result);
  result.catch(()=>{imageCache.delete(path);});
  if(imageCache.size>100) imageCache.delete(imageCache.keys().next().value!);
  return result;
}

export async function readyImages(art:ArtDocument) {
  const paths = [...new Set(art.layers.flatMap(layer=>layer.asset&&!layer.hidden?[layer.asset]:[]))];
  const fonts = [...new Set(art.layers.filter(l=>l.kind==="text"&&!l.hidden).map(l=>`${l.weight} ${l.size}px "${l.font}"`))];
  const [images] = await Promise.all([
    Promise.all(paths.map(async path=>[path,await getImage(path)] as const)),
    Promise.all(fonts.map(font=>document.fonts.load(font))),
  ]);
  return new Map(images);
}

export function ArtCanvas({ art, scale, label, onPointerDown, onPointerMove, onPointerEnd, onImageError }: {
  art:ArtDocument; scale:number; label?:string;
  onPointerDown?:(event:PointerEvent<HTMLCanvasElement>)=>void;
  onPointerMove?:(event:PointerEvent<HTMLCanvasElement>)=>void;
  onPointerEnd?:()=>void;
  onImageError?:()=>void;
}) {
  const ref=useRef<HTMLCanvasElement>(null);
  const images=useRef<Images>(new Map());
  const latest=useRef({art,scale,onImageError});
  const assets=JSON.stringify([...new Set(art.layers.flatMap(l=>l.asset&&!l.hidden?[l.asset]:[]))].sort());
  const fonts=JSON.stringify([...new Set(art.layers.filter(l=>l.kind==="text"&&!l.hidden).map(l=>`${l.weight} 24px "${l.font}"`))].sort());
  useEffect(()=>{
    latest.current={art,scale,onImageError};
    if(ref.current) renderArt(ref.current,art,images.current,scale);
  },[art,scale,onImageError]);
  useEffect(()=>{
    let active=true;
    const paths=JSON.parse(assets) as string[];
    Promise.allSettled([
      ...paths.map(async path=>{ const image=await getImage(path); if(active) images.current.set(path,image); }),
      ...(JSON.parse(fonts) as string[]).map(font=>document.fonts.load(font)),
    ]).then(results=>{
      if(!active) return;
      if(results.some(result=>result.status==="rejected")) latest.current.onImageError?.();
      if(ref.current) renderArt(ref.current,latest.current.art,images.current,latest.current.scale);
    });
    return ()=>{active=false;};
  },[assets,fonts]);
  return <canvas ref={ref} aria-label={label} aria-hidden={label ? undefined : true} onPointerDown={onPointerDown} onPointerMove={onPointerMove}
    onPointerUp={onPointerEnd} onPointerCancel={onPointerEnd} onLostPointerCapture={onPointerEnd} />;
}

export async function optimizeUpload(file: File) {
  if (!["image/jpeg","image/png","image/webp"].includes(file.type)) throw new Error("Selecione uma imagem JPEG, PNG ou WebP.");
  if (file.size>35_000_000) throw new Error("Selecione uma imagem de até 35 MB.");
  if(file.size<=2_500_000) return file;
  const image=await createImageBitmap(file);
  const canvas=document.createElement("canvas");
  try {
    for(const limit of [2600,2000,1550,1080]) {
      const scale=Math.min(1,limit/Math.max(image.width,image.height));
      canvas.width=Math.max(1,Math.round(image.width*scale));
      canvas.height=Math.max(1,Math.round(image.height*scale));
      canvas.getContext("2d")?.drawImage(image,0,0,canvas.width,canvas.height);
      const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/webp",.9));
      if(blob && blob.size<=2_500_000) return new File([blob],file.name.replace(/\.[^.]*$/,"")+".webp",{type:blob.type});
    }
    throw new Error("Não foi possível reduzir a imagem para upload.");
  } finally { image.close(); }
}
