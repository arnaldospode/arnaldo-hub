import { Camera } from "lucide-react";

export function Brand() {
  return (
    <span className="brand">
      <Camera className="brand-mark" size={22} strokeWidth={2.2} aria-hidden="true" />
      <span className="brand-wordmark">Fotógrafo Esportivo <strong>Hub</strong></span>
    </span>
  );
}
