import Image from "next/image";
import styles from "./art-wall.module.css";

// Real exports of these templates in the editor.
const arts = [
  { file: "classico", alt: "Arte do modelo Clássico: Fotos no ar" },
  { file: "contraataque", alt: "Arte do modelo Contra-ataque: Contra ataque" },
  { file: "medalha", alt: "Arte do modelo Medalha: Momento de glória" },
  { file: "quadra", alt: "Arte do modelo Quadra: Fotos da quadra" },
];

export function ArtWall() {
  return <ul className={styles.arts}>{arts.map(({ file, alt }) => <li key={file}>
    <Image src={`/landing/modelos/${file}.webp`} alt={alt} width={540} height={960} unoptimized />
  </li>)}</ul>;
}
