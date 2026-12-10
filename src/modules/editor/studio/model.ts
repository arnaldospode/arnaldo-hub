import { z } from "zod";

export const formats = {
  story: { label: "Stories", width: 1080, height: 1920 },
  vertical: { label: "Feed vertical", width: 1080, height: 1350 },
  square: { label: "Feed quadrado", width: 1080, height: 1080 },
} as const;
export const fonts = ["Inter Variable", "Barlow Condensed", "Instrument Serif", "Arial", "Georgia", "Impact", "Courier New"] as const;
export const shapes = {
  rectangle: "Retângulo", circle: "Círculo", line: "Linha", triangle: "Triângulo",
  frame: "Moldura", bolt: "Raio", star: "Estrela", grid: "Textura quadriculada",
} as const;
export const demoPhoto = "demo";
export const maxUpload = 2500000;
export const bucket = "art-studio";
const hex = z.string().regex(/^#[0-9a-f]{6}$/i);
const filePath = z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/);
const asset = z.union([filePath, z.literal(demoPhoto)]);
const num = (min: number, max: number) => z.number().finite().min(min).max(max);
const id = z.string().uuid();

export const layerSchema = z.object({
  id, name: z.string().max(100), kind: z.enum(["text","image","logo","shape"]),
  x: num(-12000,12000), y: num(-12000,12000), w: num(1,12000), h: num(1,12000),
  rotation: num(-3600,3600), opacity: num(0,1), hidden: z.boolean(), locked: z.boolean(),
  group: id.optional(), identityLayer: z.boolean().optional(),
  color: hex, secondary: hex, gradient: z.boolean(),
  text: z.string().max(2200), font: z.enum(fonts), size: num(6,1200), weight: num(100,900),
  spacing: num(-30,200), leading: num(.4,4), align: z.enum(["left","center","right"]),
  outline: num(0,35), outlineColor: hex, shadow: num(0,100), shadowColor: hex,
  asset: asset.optional(), crop: num(1,8), cropX: num(-1,1), cropY: num(-1,1), fit: z.enum(["cover","contain"]),
  brightness: num(0,3), contrast: num(0,3), saturation: num(0,3), overlay: num(0,1),
  shape: z.enum(["rectangle","circle","line","triangle","frame","bolt","star","grid"]),
});

export const documentSchema = z.object({
  version: z.literal(1), format: z.enum(["story","vertical","square"]),
  background: hex, secondary: hex, gradient: z.boolean(), transparent: z.boolean(),
  layers: z.array(layerSchema).max(100).refine(layers => new Set(layers.map(l => l.id)).size === layers.length),
});
export const identitySchema = z.object({
  name: z.string().max(100), instagram: z.string().max(150), site: z.string().max(250),
  contact: z.string().max(250), colors: z.array(hex).length(4),
  titleFont: z.enum(fonts), bodyFont: z.enum(fonts),
  logo: z.union([filePath,z.literal("")]), secondaryLogos: z.array(filePath).max(8),
  watermark: z.union([filePath,z.literal("")]),
});
export type Layer = z.infer<typeof layerSchema>;
export type ArtDocument = z.infer<typeof documentSchema>;
export type Format = ArtDocument["format"];
export type Identity = z.infer<typeof identitySchema>;
export type Project = { id: string; name: string; document: ArtDocument; revision: number; created_at: string; updated_at: string };
export type Asset = { path: string; name: string; kind: "photo" | "logo" };
export const emptyIdentity: Identity = {
  name: "", instagram: "", site: "", contact: "", colors: ["#101318","#d4fa52","#f5f5f5","#5f6f85"],
  titleFont: "Barlow Condensed", bodyFont: "Inter Variable", logo: "", secondaryLogos: [], watermark: "",
};

export function createLayer(kind: Layer["kind"], patch: Partial<Layer> = {}): Layer {
  return {
    id: crypto.randomUUID(), name: { text:"Texto", image:"Fotografia", logo:"Logotipo", shape:"Forma" }[kind],
    kind, x: 100, y: 100, w: 480, h: 280, rotation: 0, opacity: 1, hidden: false, locked: false,
    color: "#f5f5f5", secondary: "#101318", gradient: false, text: "Novo texto", font: "Inter Variable",
    size: 64, weight: 700, spacing: 0, leading: 1.05, align: "left",
    outline: 0, outlineColor: "#101318", shadow: 0, shadowColor: "#101318",
    crop: 1, cropX: 0, cropY: 0, fit: kind === "logo" ? "contain" : "cover",
    brightness: 1, contrast: 1, saturation: 1, overlay: 0, shape: "rectangle", ...patch,
  };
}

export function assetUrl(path: string) {
  return path === demoPhoto ? "/sports-editorial.webp" : `/ferramentas/editor/imagem?arquivo=${encodeURIComponent(path)}`;
}
