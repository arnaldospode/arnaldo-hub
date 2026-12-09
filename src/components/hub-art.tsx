import { Aperture, Grid2X2, Layers3, PenLine, Sparkles } from "lucide-react";

export function HubArt() {
  return (
    <div className="hub-art" aria-hidden="true">
      <span className="art-orbit art-orbit-outer" />
      <span className="art-orbit art-orbit-inner" />
      <span className="art-tile art-tile-top"><Grid2X2 size={23} /></span>
      <span className="art-tile art-tile-center"><Layers3 size={68} strokeWidth={1.5} /></span>
      <span className="art-tile art-tile-right"><PenLine size={27} /></span>
      <span className="art-tile art-tile-bottom"><Aperture size={23} /></span>
      <Sparkles className="art-sparkle" size={26} strokeWidth={1.5} />
      <span className="art-dot" />
    </div>
  );
}
