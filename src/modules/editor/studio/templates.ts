import { createLayer, demoPhoto, formats, type ArtDocument, type Format, type Layer } from "./model";

export const campaigns = {
  confirmada: ["COBERTURA", "CONFIRMADA", "ESTAREMOS LÁ"],
  oficial: ["COBERTURA", "OFICIAL", "FOTOGRAFIA ESPORTIVA"],
  fotos: ["FOTOS", "DISPONÍVEIS", "CONFIRA SUA GALERIA"],
  galeria: ["GALERIA", "PUBLICADA", "ACESSE AS FOTOS"],
  esportivo: ["DIA DE", "JOGO", "FOTOGRAFIA ESPORTIVA"],
  servicos: ["FOTOGRAFIA", "ESPORTIVA", "RESERVE SUA COBERTURA"],
  proximos: ["PRÓXIMOS", "EVENTOS", "CONFIRA A AGENDA"],
  promocoes: ["OFERTA", "ESPECIAL", "CONFIRA AS CONDIÇÕES"],
  comunicado: ["AVISO", "IMPORTANTE", "SAIBA MAIS"],
} as const;
export type Campaign = keyof typeof campaigns;
export const campaignLabels: Record<Campaign,string> = {
  confirmada: "Cobertura confirmada", oficial: "Cobertura oficial", fotos: "Fotos disponíveis",
  galeria: "Galeria publicada", esportivo: "Evento esportivo", servicos: "Divulgação de serviços",
  proximos: "Próximos eventos", promocoes: "Promoções", comunicado: "Comunicado",
};

export const templates = ["Minimal", "Editorial", "Full Photo", "Split", "Performance", "Premium", "Urban", "Cinematic", "Swiss Design", "Magazine"] as const;
export type Template = typeof templates[number];

type Box = [number, number, number, number];
type Layout = { photo: Box; headline: [number, number, number, number]; detail: [number, number]; size: number };
type ArtDirection = {
  canvas: string; ink: string; accent: string; font: Layer["font"]; align?: Layer["align"];
  overlay?: number; mono?: boolean; decoration: (height: number, format: Format) => Layer[];
  layouts: Record<Format, Layout>;
};
const shape = (kind: Layer["shape"], box: Box, color: string, patch: Partial<Layer> = {}) =>
  createLayer("shape", { shape: kind, x: box[0], y: box[1], w: box[2], h: box[3], color, name: "Elemento gráfico", ...patch });
const directions: Record<Template,ArtDirection> = {
  Minimal: {
    canvas:"#f4f0e7", ink:"#131916", accent:"#385744", font:"Inter Variable",
    decoration:h=>[shape("line",[70,h-130,940,4],"#385744")],
    layouts:{
      story:{photo:[72,455,936,940],headline:[72,150,940,300],detail:[72,1515],size:114},
      vertical:{photo:[70,70,940,645],headline:[70,760,940,300],detail:[70,1120],size:106},
      square:{photo:[548,64,468,850],headline:[64,250,490,310],detail:[64,660],size:82},
    },
  },
  Editorial: {
    canvas:"#eae7e1",ink:"#1b2330",accent:"#a2342a",font:"Instrument Serif",
    decoration:h=>[shape("line",[66,56,944,3],"#a2342a"),shape("line",[66,h-64,944,3],"#a2342a")],
    layouts:{
      story:{photo:[66,650,948,920],headline:[66,150,930,390],detail:[66,1660],size:172},
      vertical:{photo:[452,114,560,1046],headline:[66,300,440,470],detail:[66,925],size:114},
      square:{photo:[65,364,950,490],headline:[68,92,940,260],detail:[68,886],size:119},
    },
  },
  "Full Photo": {
    canvas:"#13191f",ink:"#ffffff",accent:"#f3df76",font:"Barlow Condensed",overlay:.42,align:"center",
    decoration:h=>[shape("frame",[48,48,984,h-96],"#f3df76",{opacity:.68})],
    layouts:{
      story:{photo:[0,0,1080,1920],headline:[90,1190,900,360],detail:[120,1640],size:160},
      vertical:{photo:[0,0,1080,1350],headline:[90,735,900,300],detail:[120,1120],size:143},
      square:{photo:[0,0,1080,1080],headline:[90,510,900,300],detail:[120,860],size:131},
    },
  },
  Split: {
    canvas:"#143440",ink:"#fbf4e2",accent:"#ffd282",font:"Inter Variable",
    decoration:(h,f)=>[shape("line",f==="square"?[503,0,10,h]:[0,f==="story"?1040:667,1080,10],"#ffd282")],
    layouts:{
      story:{photo:[0,0,1080,1040],headline:[70,1110,940,380],detail:[70,1570],size:139},
      vertical:{photo:[0,0,1080,667],headline:[70,724,950,290],detail:[70,1080],size:110},
      square:{photo:[513,0,567,1080],headline:[55,230,440,360],detail:[55,735],size:85},
    },
  },
  Performance: {
    canvas:"#141416",ink:"#f7f7f3",accent:"#fba941",font:"Barlow Condensed",
    decoration:(h,f)=>[shape("triangle",[f==="square"?655:790,60,205,220],"#fba941",{rotation:20}),shape("line",[63,h-168,950,10],"#fba941")],
    layouts:{
      story:{photo:[0,90,1080,1280],headline:[64,1090,970,480],detail:[64,1630],size:187},
      vertical:{photo:[330,0,750,920],headline:[60,604,980,410],detail:[60,1070],size:157},
      square:{photo:[261,0,819,680],headline:[72,525,970,310],detail:[72,875],size:135},
    },
  },
  Premium: {
    canvas:"#1e2323",ink:"#f2e6cc",accent:"#ba9a61",font:"Instrument Serif",align:"center",
    decoration:h=>[shape("frame",[49,55,982,h-110],"#ba9a61"),shape("line",[396,h-205,288,2],"#ba9a61")],
    layouts:{
      story:{photo:[165,125,750,953],headline:[110,1160,860,300],detail:[120,1510],size:140},
      vertical:{photo:[255,110,570,580],headline:[110,734,860,280],detail:[120,1040],size:123},
      square:{photo:[305,94,470,386],headline:[105,515,870,270],detail:[120,799],size:110},
    },
  },
  Urban: {
    canvas:"#e7dfd0",ink:"#111513",accent:"#643fe2",font:"Impact",mono:true,
    decoration:(h,f)=>[shape("grid",[0,0,1080,h],"#643fe2",{opacity:.18}),shape("rectangle",[f==="square"?65:100,h-232,145,82],"#643fe2",{rotation:-7})],
    layouts:{
      story:{photo:[94,720,864,790],headline:[65,116,950,550],detail:[281,1600],size:151},
      vertical:{photo:[80,397,920,687],headline:[60,66,950,315],detail:[290,1140],size:123},
      square:{photo:[415,120,625,820],headline:[55,230,560,320],detail:[216,817],size:91},
    },
  },
  Cinematic: {
    canvas:"#0b131c",ink:"#e9f6ff",accent:"#78c3d2",font:"Inter Variable",overlay:.28,align:"center",
    decoration:(h,f)=>[shape("frame",[65,f==="story"?284:205,950,f==="story"?995:Math.round(h*.51)],"#78c3d2",{opacity:.5})],
    layouts:{
      story:{photo:[0,300,1080,970],headline:[73,1330,934,310],detail:[119,1670],size:115},
      vertical:{photo:[0,205,1080,685],headline:[73,930,934,255],detail:[119,1190],size:87},
      square:{photo:[0,208,1080,545],headline:[73,51,934,147],detail:[119,819],size:68},
    },
  },
  "Swiss Design": {
    canvas:"#f3f1e9",ink:"#202521",accent:"#d23428",font:"Inter Variable",
    decoration:(h,f)=>[shape("circle",[f==="square"?870:850,60,140,140],"#d23428"),shape("line",[64,h-141,950,4],"#202521")],
    layouts:{
      story:{photo:[64,810,950,830],headline:[63,360,905,420],detail:[63,1690],size:145},
      vertical:{photo:[476,257,538,790],headline:[64,220,420,520],detail:[64,840],size:82},
      square:{photo:[63,497,950,394],headline:[63,110,745,335],detail:[63,927],size:104},
    },
  },
  Magazine: {
    canvas:"#151618",ink:"#ffffff",accent:"#ff635a",font:"Barlow Condensed",overlay:.4,
    decoration:h=>[shape("frame",[45,48,990,h-96],"#ffffff"),shape("line",[78,78,930,7],"#ff635a")],
    layouts:{
      story:{photo:[0,0,1080,1920],headline:[70,116,950,410],detail:[80,1560],size:178},
      vertical:{photo:[0,0,1080,1350],headline:[70,105,950,368],detail:[80,1020],size:159},
      square:{photo:[0,0,1080,1080],headline:[70,95,950,285],detail:[80,803],size:131},
    },
  },
};

export function templateDocument(template: Template, format: Format, campaign: Campaign): ArtDocument {
  const d = directions[template];
  const { photo, headline, detail, size } = d.layouts[format];
  const [first, second, note] = campaigns[campaign];
  const [x,y,w,h] = photo;
  const [tx,ty,tw,th] = headline;
  const [dx,dy] = detail;
  const center = d.align === "center";
  const background = createLayer("image",{ name:"Foto principal", x,y,w,h, color:d.canvas, asset:demoPhoto, overlay:d.overlay ?? 0, saturation:d.mono ? 0 : 1 });
  const text = (value:string, color:string, y:number) => createLayer("text",{
    name:value, text:value, color, x:tx, y, w:tw, h:th/2, size, font:d.font, align:d.align??"left", spacing:-1,
  });
  const details = createLayer("text",{
    name:"Chamada", text:note, x:dx,y:dy,w:center?1080-dx*2:Math.min(930,1080-dx-58), h:140,
    size:31, color:d.ink, align:d.align??"left",spacing:2,
  });
  return {
    version:1,format,background:d.canvas,secondary:d.ink,gradient:false,transparent:false,
    layers:[background,...d.decoration(formats[format].height,format),text(first,d.ink,ty),text(second,d.accent,ty+th/2),details],
  };
}
