import { formats } from "../studio/model";

export const dimensions = { story: formats.story, vertical: formats.vertical };
export const typefaces = {
  "Barlow Condensed": { label: "Esportiva", weight: 900 },
  "Inter Variable": { label: "Moderna", weight: 800 },
  "Instrument Serif": { label: "Editorial", weight: 400 },
} as const;

type Layout = "arena" | "largada" | "editorial" | "placar" | "lateral" | "noturno" | "janela" | "classico";
type PresetStyle = {
  name: string; note: string; layout: Layout; title: string; highlight: string; cta: string;
  accent: string; ink: string; font: keyof typeof typefaces; shade: number; background: string;
};

function model(name: string, layout: Layout, note: string, title: string, highlight: string,
  cta: string, look: Pick<PresetStyle, "accent" | "font" | "shade" | "background">): PresetStyle {
  return { name, layout, note, title, highlight, cta, ink: "#FFFFFF", ...look };
}

export const presets = {
  arena: model("Arena", "arena", "Foto em tela cheia", "FOTOS", "NO AR!", "Garanta suas fotos",
    { accent: "#D4FA52", font: "Barlow Condensed", shade: 82, background: "#101B2E" }),
  largada: model("Largada", "largada", "Faixa de impacto", "COBERTURA", "CONFIRMADA", "Acompanhe a cobertura",
    { accent: "#6FB3FF", font: "Inter Variable", shade: 52, background: "#101B2E" }),
  editorial: model("Editorial", "editorial", "Foto emoldurada", "GALERIA", "PUBLICADA", "Confira suas fotos",
    { accent: "#FED5A1", font: "Instrument Serif", shade: 65, background: "#101B2E" }),
  classico: model("Clássico original", "classico", "FOTOS NO AR!", "FOTOS", "NO AR!", "Garanta suas fotos",
    { accent: "#A7ED00", font: "Barlow Condensed", shade: 65, background: "#071A35" }),
  placar: model("Placar", "placar", "Título em painel", "DIA DE", "JOGO", "Acompanhe a cobertura",
    { accent: "#FFDD72", font: "Barlow Condensed", shade: 46, background: "#172536" }),
  velocidade: model("Velocidade", "lateral", "Foto deslocada", "VELOCIDADE", "NA PISTA", "Confira a galeria",
    { accent: "#FF8E62", font: "Barlow Condensed", shade: 47, background: "#211A20" }),
  noturno: model("Noturno", "noturno", "Faixa sobre a foto", "NOITE DE", "JOGO", "Encontre suas fotos",
    { accent: "#B9ADFF", font: "Inter Variable", shade: 86, background: "#121526" }),
  janela: model("Janela de jogo", "janela", "Foto com respiro", "MELHORES", "MOMENTOS", "Veja a galeria completa",
    { accent: "#A5DBFF", font: "Barlow Condensed", shade: 35, background: "#162D3F" }),
  sprint: model("Sprint", "arena", "Corrida em destaque", "FOTOS DA", "CORRIDA", "Encontre seu número",
    { accent: "#FF9050", font: "Barlow Condensed", shade: 78, background: "#241E25" }),
  podio: model("Pódio", "editorial", "Moldura dourada", "DIA DE", "PÓDIO", "Veja as fotos do evento",
    { accent: "#F7D882", font: "Instrument Serif", shade: 76, background: "#302319" }),
  quadra: model("Quadra", "placar", "Painel e separador", "FOTOS DA", "QUADRA", "Acesse sua galeria",
    { accent: "#A2F3CE", font: "Inter Variable", shade: 40, background: "#12332C" }),
  campo: model("Campo", "lateral", "Recorte assimétrico", "FUTEBOL", "EM CAMPO", "Confira os registros",
    { accent: "#CEE88E", font: "Barlow Condensed", shade: 55, background: "#1D3027" }),
  trail: model("Trilha", "janela", "Foto alta em moldura", "NA", "TRILHA", "Reviva o percurso",
    { accent: "#E6CD9A", font: "Instrument Serif", shade: 28, background: "#303224" }),
  rodada: model("Rodada", "largada", "Foto sobre faixa", "PRÓXIMA", "RODADA", "Acompanhe a cobertura",
    { accent: "#FF9DB4", font: "Barlow Condensed", shade: 46, background: "#392032" }),
  foco: model("Foco", "noturno", "Título alinhado à esquerda", "FOTOS EM", "FOCO", "Veja a galeria",
    { accent: "#9BD4FA", font: "Barlow Condensed", shade: 91, background: "#111E30" }),
  linha: model("Linha de chegada", "placar", "Painel de chegada", "VOCÊ", "CHEGOU!", "Garanta suas fotos",
    { accent: "#FFA993", font: "Barlow Condensed", shade: 45, background: "#331F22" }),
  arquivo: model("Arquivo", "editorial", "Retrato de competição", "MEMÓRIAS", "DO JOGO", "Reviva o evento",
    { accent: "#FFE6D0", font: "Instrument Serif", shade: 73, background: "#2E2427" }),
  movimento: model("Movimento", "lateral", "Foto deslocada e linha", "ESPORTE EM", "MOVIMENTO", "Confira a galeria",
    { accent: "#8DE8EB", font: "Inter Variable", shade: 38, background: "#15363C" }),
  estreia: model("Estreia", "janela", "Foto sobre área de texto", "COBERTURA", "ESPECIAL", "Acompanhe o evento",
    { accent: "#DCC5FF", font: "Instrument Serif", shade: 31, background: "#2C253E" }),
  final: model("Grande Final", "arena", "Foto de ponta a ponta", "GRANDE", "FINAL", "Veja as fotos da decisão",
    { accent: "#F9A4AC", font: "Inter Variable", shade: 84, background: "#281923" }),
} as const;

export type Preset = keyof typeof presets;
export type Format = keyof typeof dimensions;
export type Typeface = keyof typeof typefaces;
export type Art = {
  preset: Preset; format: Format; title: string; highlight: string; event: string; date: string; venue: string; cta: string;
  font: Typeface; size: number; detailSize: number; accent: string; ink: string; shade: number;
  zoom: number; x: number; y: number; logoSize: number; logoX: number; logoY: number;
};

export const initialArt: Art = {
  ...presets.arena, preset: "arena", format: "story", event: "Final do Campeonato Municipal", date: "20 de dezembro de 2026", venue: "Estádio Municipal",
  size: 100, detailSize: 100, zoom: 100, x: -65, y: 0, logoSize: 26, logoX: 0, logoY: -88,
};

function text(ctx: CanvasRenderingContext2D, value: string, x: number, y: number, maxWidth: number,
  size: number, family: string, weight: number, color: string, centered: boolean, italic = false) {
  ctx.font = `${italic ? "italic " : ""}${weight} ${size}px "${family}", sans-serif`;
  const measured = ctx.measureText(value).width;
  if (measured > maxWidth) ctx.font = `${italic ? "italic " : ""}${weight} ${size * maxWidth / measured}px "${family}", sans-serif`;
  ctx.textAlign = centered ? "center" : "left";
  ctx.textBaseline = "middle";
  ctx.fillStyle = color;
  ctx.fillText(value, x, y, maxWidth);
}

export function drawArt(canvas: HTMLCanvasElement, art: Art, photo?: HTMLImageElement, logo?: HTMLImageElement) {
  const { width, height } = dimensions[art.format];
  if (canvas.width !== width) canvas.width = width;
  if (canvas.height !== height) canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  const { layout, background } = presets[art.preset];
  const classic = layout === "classico";
  const arena = layout === "arena" || classic;
  const editorial = layout === "editorial";
  const panel = layout === "placar";
  const lateral = layout === "lateral";
  const night = layout === "noturno";
  const windowed = layout === "janela";
  const margin = editorial ? 48 : windowed ? 76 : 0;
  const photoLeft = lateral ? 190 : margin;
  const photoWidth = width - photoLeft - margin;
  const photoHeight = editorial ? height - 2 * margin : arena || night ? height : Math.round(height * (windowed ? .51 : lateral ? .69 : panel ? .58 : .61));
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, width, height);
  ctx.save();
  ctx.translate(photoLeft, margin);
  ctx.beginPath();
  ctx.rect(0, 0, photoWidth, photoHeight);
  ctx.clip();
  if (photo) {
    const scale = Math.max(photoWidth / photo.naturalWidth, photoHeight / photo.naturalHeight) * art.zoom / 100;
    const w = photo.naturalWidth * scale;
    const h = photo.naturalHeight * scale;
    ctx.drawImage(photo, (photoWidth - w) / 2 + (w - photoWidth) * art.x / 200,
      (photoHeight - h) / 2 + (h - photoHeight) * art.y / 200, w, h);
  }
  const fade = ctx.createLinearGradient(0, photoHeight * .32, 0, photoHeight);
  fade.addColorStop(0, "transparent");
  fade.addColorStop(.55, `rgba(7, 13, 24, ${art.shade * .007})`);
  fade.addColorStop(1, `rgba(7, 13, 24, ${art.shade / 100})`);
  ctx.fillStyle = fade;
  ctx.fillRect(0, 0, photoWidth, photoHeight);
  ctx.restore();

  const center = arena || editorial;
  const x = center ? width / 2 : 76;
  const headY = height * (classic ? .58 : arena ? .62 : editorial ? .59 : night ? .61 : .66);
  const base = art.format === "story" ? 164 : 137;
  const titleSize = base * art.size / 100;
  const details = 34 * art.detailSize / 100;
  const { weight } = typefaces[art.font];
  const maxWidth = width - 152;

  ctx.strokeStyle = art.accent;
  ctx.fillStyle = art.accent;
  if (editorial) {
    ctx.lineWidth = 3;
    ctx.strokeRect(62, 62, width - 124, height - 124);
  } else if (panel || night) {
    ctx.fillStyle = night ? "rgba(7, 13, 24, .68)" : background;
    ctx.fillRect(48, height * .57, width - 96, height * .39);
    ctx.strokeRect(48, height * .57, width - 96, height * .39);
    ctx.fillStyle = art.accent;
    ctx.fillRect(76, height * .59, 115, 7);
  } else if (lateral || windowed) {
    ctx.strokeRect(photoLeft + 12, margin + 12, photoWidth - 24, photoHeight - 24);
    ctx.fillRect(76, height * .595, lateral ? 125 : width - 152, 5);
  } else if (arena) {
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(104, headY - 81);
    ctx.lineTo(58, headY + 112);
    ctx.stroke();
  } else {
    ctx.fillRect(0, photoHeight - 7, width, 7);
  }

  text(ctx, art.title, x, headY, maxWidth, titleSize, art.font, weight, art.ink, center, classic);
  text(ctx, art.highlight, x, headY + base * .86, maxWidth, titleSize, art.font, weight, art.accent, center, classic);
  text(ctx, art.event, x, height * .83, maxWidth, details * 1.24, "Inter Variable", 800, art.ink, center);
  text(ctx, [art.date, art.venue].filter(Boolean).join("  ·  "), x, height * .87, maxWidth, details, "Inter Variable", 600, art.ink, center);
  text(ctx, art.cta, x, height * .927, maxWidth, details, "Inter Variable", 800, art.accent, center);

  if (logo) {
    const target = width * art.logoSize / 100;
    const scale = Math.min(target / logo.naturalWidth, target / logo.naturalHeight);
    const w = logo.naturalWidth * scale;
    const h = logo.naturalHeight * scale;
    const inset = 64;
    ctx.drawImage(logo, inset + (width - 2 * inset - w) * (art.logoX + 100) / 200,
      inset + (height - 2 * inset - h) * (art.logoY + 100) / 200, w, h);
  }
}
