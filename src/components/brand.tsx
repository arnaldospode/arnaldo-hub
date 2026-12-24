import { Camera } from "lucide-react";

export function Brand() {
  return (
    <span className="brand">
      <span className="brand-mark" aria-hidden="true"><Camera size={19} strokeWidth={2.3} /></span>
      <span className="brand-wordmark">Fotógrafo Esportivo <strong>Hub</strong></span>
    </span>
  );
}
