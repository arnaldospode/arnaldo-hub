"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";
import { ArrowLeft, ChevronDown, Download, ImagePlus } from "lucide-react";
import { dimensions, drawArt, initialArt, photoGeometry, presets, typefaces, type Art, type Preset, type Typeface } from "./art";

const templateKeys = Object.keys(presets) as Preset[];
const fontKeys = Object.keys(typefaces) as Typeface[];
const accept = "image/jpeg,image/png,image/webp";
const titleAccept = "image/png,image/webp";
type LocalImage = { name: string; image: HTMLImageElement };
const textFields = [
  ["title", "Título", 65], ["highlight", "Destaque", 65], ["event", "Nome do evento", 160],
  ["date", "Data", 55], ["venue", "Local", 160], ["cta", "Chamada para ação", 80],
] as const;

function Range({ label, min, max, value, change }: {
  label: string; min: number; max: number; value: number; change: (value: number) => void;
}) {
  return <label className="quick-range">
    <span>{label} <span className="quick-range-value" aria-hidden="true">{value}%</span></span>
    <input type="range" aria-valuetext={`${value}%`} min={min} max={max} value={value} onChange={event => change(event.currentTarget.valueAsNumber)} />
  </label>;
}

function TemplateChoice({ template, selected, choose }: { template: Preset; selected: boolean; choose: (preset: Preset) => void }) {
  const { name, note, layout, accent, background } = presets[template];
  const colors = { "--swatch-accent": accent, "--swatch-bg": background } as CSSProperties;
  return <label className="quick-model">
    <input type="radio" name="art-template" checked={selected} onChange={() => choose(template)} />
    <span className={`quick-swatch quick-swatch-${layout}`} style={colors} aria-hidden="true" />
    <strong>{name}</strong>
    <small>{note}</small>
  </label>;
}

function loadFonts(font: Typeface) {
  return Promise.allSettled([
    document.fonts.load(`${typefaces[font].weight} 100px "${font}"`),
    document.fonts.load('800 40px "Inter Variable"'),
    document.fonts.load('600 40px "Inter Variable"'),
  ]);
}

export function QuickEditor({ eventDetails, calendarHref, eventUnavailable = false }: {
  eventDetails?: Pick<Art, "event" | "date" | "venue">;
  calendarHref?: string;
  eventUnavailable?: boolean;
}) {
  const [art, setArt] = useState(() => ({ ...initialArt, ...eventDetails }));
  const [demo, setDemo] = useState<HTMLImageElement>();
  const [photo, setPhoto] = useState<LocalImage>();
  const [logo, setLogo] = useState<LocalImage>();
  const [titleImage, setTitleImage] = useState<LocalImage>();
  const [error, setError] = useState("");
  const [loadingPhoto, setLoadingPhoto] = useState(false);
  const [loadingLogo, setLoadingLogo] = useState(false);
  const [loadingTitle, setLoadingTitle] = useState(false);
  const [exporting, setExporting] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drag = useRef<{ id: number; clientX: number; clientY: number; x: number; y: number; rateX: number; rateY: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const photoVersion = useRef(0);
  const logoVersion = useRef(0);
  const titleVersion = useRef(0);
  const loadingImage = loadingPhoto || loadingLogo || loadingTitle;

  function update<Key extends keyof Art>(key: Key, value: Art[Key]) {
    setArt(previous => ({ ...previous, [key]: value }));
  }

  function chooseTemplate(preset: Preset) {
    setArt(previous => {
      const before = presets[previous.preset];
      const next = presets[preset];
      return {
        ...previous, preset, font: next.font, accent: next.accent, ink: next.ink, shade: next.shade,
        title: previous.title === before.title ? next.title : previous.title,
        highlight: previous.highlight === before.highlight ? next.highlight : previous.highlight,
        cta: previous.cta === before.cta ? next.cta : previous.cta,
      };
    });
  }

  useEffect(() => {
    const image = new Image();
    image.onload = () => setDemo(image);
    image.src = "/landing/campo.webp";
    return () => { image.onload = null; };
  }, []);

  useEffect(() => {
    let active = true;
    const draw = () => {
      if (active && canvas.current) drawArt(canvas.current, art, photo?.image ?? demo, logo?.image, titleImage?.image);
    };
    draw();
    void loadFonts(art.font).then(draw);
    return () => { active = false; };
  }, [art, demo, photo, logo, titleImage]);

  async function loadImage(file: File, kind: "photo" | "logo" | "title") {
    const imageSettings = {
      photo: { version: photoVersion, setLoading: setLoadingPhoto, setImage: setPhoto, types: accept },
      logo: { version: logoVersion, setLoading: setLoadingLogo, setImage: setLogo, types: accept },
      title: { version: titleVersion, setLoading: setLoadingTitle, setImage: setTitleImage, types: titleAccept },
    };
    const { version, setLoading, setImage, types } = imageSettings[kind];
    const generation = ++version.current;
    setError("");
    if (!types.split(",").includes(file.type) || file.size > 25 * 1024 * 1024) {
      setLoading(false);
      setError(kind === "title" ? "Escolha um título em PNG ou WebP de até 25 MB." : "Escolha uma imagem JPG, PNG ou WebP de até 25 MB.");
      return;
    }
    setLoading(true);
    const url = URL.createObjectURL(file);
    try {
      const image = new Image();
      image.src = url;
      await image.decode();
      if (generation !== version.current) return;
      setImage({ name: file.name, image });
      if (kind === "photo") setArt(previous => ({ ...previous, x: 0, y: 0, zoom: 100 }));
    } catch {
      if (generation === version.current) setError("Não foi possível abrir a imagem. Escolha outro arquivo.");
    } finally {
      URL.revokeObjectURL(url);
      if (generation === version.current) setLoading(false);
    }
  }

  function startDrag(event: PointerEvent<HTMLCanvasElement>) {
    const image = photo?.image ?? demo;
    if (!image || event.button !== 0 || drag.current) return;
    const { travelX, travelY } = photoGeometry(art, image);
    const bounds = event.currentTarget.getBoundingClientRect();
    const size = dimensions[art.format];
    drag.current = {
      id: event.pointerId, clientX: event.clientX, clientY: event.clientY, x: art.x, y: art.y,
      rateX: travelX >= 1 ? 200 * size.width / (bounds.width * travelX) : 0,
      rateY: travelY >= 1 ? 200 * size.height / (bounds.height * travelY) : 0,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
    setDragging(true);
  }

  function movePhoto(event: PointerEvent<HTMLCanvasElement>) {
    const moving = drag.current;
    if (!moving || moving.id !== event.pointerId) return;
    const limit = (value: number) => Math.min(100, Math.max(-100, value));
    moving.x = limit(moving.x + (event.clientX - moving.clientX) * moving.rateX);
    moving.y = limit(moving.y + (event.clientY - moving.clientY) * moving.rateY);
    moving.clientX = event.clientX;
    moving.clientY = event.clientY;
    const x = Math.round(moving.x);
    const y = Math.round(moving.y);
    setArt(previous => previous.x === x && previous.y === y ? previous : { ...previous, x, y });
  }

  function stopDrag(event: PointerEvent<HTMLCanvasElement>) {
    if (drag.current?.id !== event.pointerId) return;
    drag.current = null;
    setDragging(false);
  }

  async function download() {
    if (exporting || loadingImage || (!photo && !demo)) return;
    setError("");
    setExporting(true);
    try {
      await loadFonts(art.font);
      const exportCanvas = document.createElement("canvas");
      drawArt(exportCanvas, art, photo?.image ?? demo, logo?.image, titleImage?.image);
      const blob = await new Promise<Blob | null>(resolve => exportCanvas.toBlob(resolve, "image/png"));
      if (!blob) throw new Error("Falha na exportação");
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `arte-${art.preset}-${art.format === "story" ? "story" : "feed"}.png`;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000);
    } catch {
      setError("Não foi possível baixar a arte. Tente novamente.");
    } finally {
      setExporting(false);
    }
  }

  const { width, height } = dimensions[art.format];

  return <section className="quick-editor">
    <header className="quick-header">
      <div>
        <Link href={calendarHref ?? (eventUnavailable ? "/ferramentas/calendario" : "/painel")} className="back-link">
          <ArrowLeft size={16} aria-hidden="true" /> {calendarHref || eventUnavailable ? "Calendário" : "Painel"}
        </Link>
        <h1>Editor de Artes</h1>
        <p>Escolha um modelo, insira sua foto e baixe a arte.</p>
      </div>
      <details className="quick-archive">
        <summary>Outros editores <ChevronDown size={15} aria-hidden="true" /></summary>
        <div>
          <Link href="/ferramentas/editor/projetos">Meus projetos</Link>
          <Link href="/ferramentas/editor/stories">Editor original</Link>
        </div>
      </details>
    </header>

    {eventUnavailable && <p className="form-error" role="alert">
      Não foi possível carregar os dados do evento. Você pode preencher a arte manualmente.
    </p>}
    <div className="quick-layout">
      <div className="quick-fields">
        <fieldset className="quick-models">
          <legend>Modelo</legend>
          <div className="quick-model-list">
            {templateKeys.slice(0, 3).map(key => <TemplateChoice key={key} template={key} selected={art.preset === key} choose={chooseTemplate} />)}
          </div>
          <details className="quick-template-menu">
            <summary>Mais opções <span>{templateKeys.indexOf(art.preset) >= 3 ? presets[art.preset].name : `${templateKeys.length} modelos`}</span><ChevronDown size={16} aria-hidden="true" /></summary>
            <div className="quick-model-list">
              {templateKeys.slice(3).map(key => <TemplateChoice key={key} template={key} selected={art.preset === key} choose={chooseTemplate} />)}
            </div>
            <Link className="quick-original-link" href="/ferramentas/editor/stories">Abrir o editor original</Link>
          </details>
        </fieldset>

        <label className="quick-upload">
          <ImagePlus size={22} aria-hidden="true" />
          <span><strong>{photo ? "Trocar fotografia" : "Inserir fotografia"}</strong><small>{loadingPhoto ? "Carregando foto…" : photo?.name ?? "JPG, PNG ou WebP · até 25 MB"}</small></span>
          <input type="file" accept={accept} onChange={event => {
            const file = event.currentTarget.files?.[0];
            if (file) void loadImage(file, "photo");
            event.currentTarget.value = "";
          }} />
        </label>

        <fieldset>
          <legend>Informações da arte</legend>
          <div className="quick-input-grid">
            {textFields.map(([key, label, max]) => <label className={["event", "cta"].includes(key) ? "quick-full" : undefined} key={key}>
              {label}<input type="text" maxLength={max} value={art[key]} disabled={!!titleImage && (key === "title" || key === "highlight")} onChange={event => update(key, event.target.value)} />
            </label>)}
          </div>
          <div className="quick-title-upload">
            <label className="quick-logo-upload">
              {titleImage ? "Trocar imagem do título" : "Carregar título sem fundo"}
              <input type="file" accept={titleAccept} onChange={event => {
                const file = event.currentTarget.files?.[0];
                if (file) void loadImage(file, "title");
                event.currentTarget.value = "";
              }} />
            </label>
            {titleImage && <button type="button" className="quick-remove" onClick={() => {
              titleVersion.current++;
              setTitleImage(undefined);
              setLoadingTitle(false);
            }}>Restaurar título em texto</button>}
            <small role="status">{loadingTitle ? "Carregando título…" : titleImage?.name ?? "PNG ou WebP transparente"}</small>
          </div>
        </fieldset>

        <details className="quick-options">
          <summary>Ajustes de foto, logo e texto <ChevronDown size={17} aria-hidden="true" /></summary>
          <div className="quick-options-body">
            <fieldset>
              <legend>Fotografia</legend>
              <Range label="Zoom da foto" min={20} max={500} value={art.zoom} change={value => update("zoom", value)} />
              <Range label="Posição horizontal da foto" min={-100} max={100} value={art.x} change={value => update("x", value)} />
              <Range label="Posição vertical da foto" min={-100} max={100} value={art.y} change={value => update("y", value)} />
              <Range label="Intensidade do degradê" min={0} max={100} value={art.shade} change={value => update("shade", value)} />
            </fieldset>
            <fieldset>
              <legend>Logo do fotógrafo</legend>
              <label className="quick-logo-upload"> {logo ? "Trocar logo" : "Inserir logo"}
                <input type="file" accept={accept} onChange={event => {
                  const file = event.currentTarget.files?.[0];
                  if (file) void loadImage(file, "logo");
                  event.currentTarget.value = "";
                }} />
              </label>
              {loadingLogo && <p role="status">Carregando logo…</p>}
              {logo && <>
                <button type="button" className="quick-remove" onClick={() => {
                  logoVersion.current++;
                  setLogo(undefined);
                  setLoadingLogo(false);
                }}>Remover logo</button>
                <Range label="Tamanho da logo" min={8} max={40} value={art.logoSize} change={value => update("logoSize", value)} />
                <Range label="Posição horizontal da logo" min={-100} max={100} value={art.logoX} change={value => update("logoX", value)} />
                <Range label="Posição vertical da logo" min={-100} max={100} value={art.logoY} change={value => update("logoY", value)} />
              </>}
            </fieldset>
            <fieldset>
              <legend>Tipografia e cores</legend>
              <label>Fonte do título<select value={art.font} onChange={event => update("font", event.target.value as Typeface)}>
                {fontKeys.map(font => <option value={font} key={font}>{typefaces[font].label}</option>)}
              </select></label>
              <Range label="Tamanho do título" min={65} max={115} value={art.size} change={value => update("size", value)} />
              <Range label="Tamanho das informações" min={65} max={140} value={art.detailSize} change={value => update("detailSize", value)} />
              <div className="quick-input-grid">
                <label>Cor do texto<input type="color" value={art.ink} onChange={event => update("ink", event.target.value)} /></label>
                <label>Cor de destaque<input type="color" value={art.accent} onChange={event => update("accent", event.target.value)} /></label>
              </div>
            </fieldset>
          </div>
        </details>
      </div>

      <section className="quick-preview" aria-label="Prévia e exportação">
        <div className="quick-preview-top">
          <fieldset className="quick-format">
            <legend className="sr-only">Formato</legend>
            {([["story", "Story"], ["vertical", "Feed"]] as const).map(([format, label]) =>
              <label key={format}><input type="radio" name="art-format" checked={art.format === format} onChange={() => update("format", format)} /><span>{label}</span></label>
            )}
          </fieldset>
          <button type="button" className="quick-download" disabled={exporting || loadingImage || (!photo && !demo)} onClick={() => void download()}>
            <Download size={17} aria-hidden="true" />{exporting ? "Preparando…" : "Baixar PNG"}
          </button>
        </div>
        {error && <p className="quick-error" role="alert">{error}</p>}
        <div className="quick-stage">
          <canvas ref={canvas} width={width} height={height} className={photo || demo ? "quick-draggable" : undefined}
            data-dragging={dragging || undefined} aria-describedby="quick-photo-drag"
            onPointerDown={startDrag} onPointerMove={movePhoto} onPointerUp={stopDrag}
            onPointerCancel={stopDrag} onLostPointerCapture={stopDrag} aria-label={`Prévia da arte: ${titleImage ? "título em imagem" : art.title + " " + art.highlight} ${art.event}`} role="img" />
        </div>
        <p className="quick-drag-hint" id="quick-photo-drag">Arraste a foto para ajustar o enquadramento.</p>
        <div className="quick-preview-note"><span>{width} × {height}</span>{!photo && <span>Foto demonstrativa</span>}</div>
      </section>
    </div>
  </section>;
}
