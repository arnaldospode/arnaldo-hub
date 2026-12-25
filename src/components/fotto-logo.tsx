import Image from "next/image";

// Always next to the name in text, so it stays silent for screen readers.
export function FottoLogo() {
  return <Image src="/fotto.webp" alt="" width={50} height={20} unoptimized style={{ flex: "none", borderRadius: 4 }} />;
}
