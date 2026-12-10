import { formats, type ArtDocument, type Layer } from "./model";

export type Images = Map<string, HTMLImageElement>;
const radians = (degrees: number) => degrees * Math.PI / 180;

function paint(ctx: CanvasRenderingContext2D, w: number, h: number, first: string, second: string, gradient: boolean) {
  if (!gradient) return first;
  const fill = ctx.createLinearGradient(0, 0, w, h);
  fill.addColorStop(0, first);
  fill.addColorStop(1, second);
  return fill;
}

function drawText(ctx: CanvasRenderingContext2D, layer: Layer) {
  let size = layer.size;
  const lines = layer.text.split("\n");
  ctx.letterSpacing = `${layer.spacing}px`;
  const font = () => `${layer.weight} ${size}px "${layer.font}"`;
  ctx.font = font();
  while (size > 6 && lines.some(line => ctx.measureText(line).width > layer.w)) {
    size = Math.max(6, size * .94);
    ctx.font = font();
  }
  ctx.textBaseline = "top";
  ctx.textAlign = layer.align;
  ctx.lineJoin = "round";
  ctx.lineWidth = layer.outline * 2;
  ctx.strokeStyle = layer.outlineColor;
  ctx.shadowBlur = layer.shadow;
  ctx.shadowColor = layer.shadowColor;
  ctx.shadowOffsetY = layer.shadow / 3;
  const x = layer.align === "center" ? layer.w / 2 : layer.align === "right" ? layer.w : 0;
  lines.forEach((line,index) => {
    const y = index * size * layer.leading;
    if (layer.outline) ctx.strokeText(line,x,y,layer.w);
    ctx.fillText(line,x,y,layer.w);
  });
}

function drawPhoto(ctx: CanvasRenderingContext2D, layer: Layer, image: HTMLImageElement) {
  const { w, h, crop, cropX, cropY } = layer;
  const scale = (layer.fit === "cover" ? Math.max : Math.min)(w/image.naturalWidth,h/image.naturalHeight) * crop;
  const width = image.naturalWidth*scale, height = image.naturalHeight*scale;
  const x = (w-width)/2 + cropX * Math.abs(width-w)/2;
  const y = (h-height)/2 + cropY * Math.abs(height-h)/2;
  ctx.beginPath(); ctx.rect(0,0,w,h); ctx.clip();
  ctx.filter = `brightness(${layer.brightness}) contrast(${layer.contrast}) saturate(${layer.saturation})`;
  ctx.drawImage(image,x,y,width,height);
  ctx.filter = "none";
  if (layer.overlay) {
    ctx.globalAlpha *= layer.overlay;
    ctx.fillRect(0,0,w,h);
  }
}

function drawShape(ctx: CanvasRenderingContext2D, layer: Layer) {
  const { w, h } = layer;
  ctx.beginPath();
  switch (layer.shape) {
    case "circle": ctx.ellipse(w/2,h/2,w/2,h/2,0,0,Math.PI*2); break;
    case "triangle": ctx.moveTo(w/2,0); ctx.lineTo(w,h); ctx.lineTo(0,h); break;
    case "bolt":
      ctx.moveTo(w*.57,0); ctx.lineTo(w*.09,h*.55); ctx.lineTo(w*.42,h*.55);
      ctx.lineTo(w*.3,h); ctx.lineTo(w*.91,h*.38); ctx.lineTo(w*.57,h*.38); break;
    case "star":
      for (let i=0;i<10;i++) {
        const angle=i*Math.PI/5-Math.PI/2, radius=i%2?.24:.5;
        ctx.lineTo(w/2+Math.cos(angle)*w*radius,h/2+Math.sin(angle)*h*radius);
      }
      break;
    case "frame":
      ctx.strokeStyle=ctx.fillStyle; ctx.lineWidth=4; ctx.strokeRect(2,2,Math.max(0,w-4),Math.max(0,h-4)); return;
    case "grid":
      for(let x=0;x<w;x+=32) ctx.fillRect(x,0,1,h);
      for(let y=0;y<h;y+=32) ctx.fillRect(0,y,w,1);
      return;
    default: ctx.rect(0,0,w,layer.shape==="line"?Math.min(8,h):h);
  }
  ctx.closePath();
  ctx.fill();
}

export function renderArt(canvas: HTMLCanvasElement, art: ArtDocument, images: Images, scale = 1) {
  const { width, height } = formats[art.format];
  const targetWidth = Math.round(width*scale), targetHeight = Math.round(height*scale);
  if (canvas.width !== targetWidth) canvas.width=targetWidth;
  if (canvas.height !== targetHeight) canvas.height=targetHeight;
  const ctx=canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(scale,0,0,scale,0,0);
  ctx.clearRect(0,0,width,height);
  if (!art.transparent) {
    ctx.fillStyle=paint(ctx,width,height,art.background,art.secondary,art.gradient);
    ctx.fillRect(0,0,width,height);
  }
  for (const layer of art.layers) {
    if (layer.hidden) continue;
    ctx.save();
    ctx.translate(layer.x+layer.w/2,layer.y+layer.h/2);
    ctx.rotate(radians(layer.rotation));
    ctx.translate(-layer.w/2,-layer.h/2);
    ctx.globalAlpha=layer.opacity;
    ctx.fillStyle=paint(ctx,layer.w,layer.h,layer.color,layer.secondary,layer.gradient);
    if (layer.kind==="text") drawText(ctx,layer);
    else if (layer.kind==="shape") drawShape(ctx,layer);
    else if (layer.asset && images.has(layer.asset)) drawPhoto(ctx,layer,images.get(layer.asset)!);
    ctx.restore();
  }
}

export function pointInLayer(x: number, y: number, layer: Layer) {
  const dx=x-layer.x-layer.w/2, dy=y-layer.y-layer.h/2;
  const angle=radians(-layer.rotation);
  return Math.abs(dx*Math.cos(angle)-dy*Math.sin(angle)) <= layer.w/2 &&
    Math.abs(dx*Math.sin(angle)+dy*Math.cos(angle)) <= layer.h/2;
}
