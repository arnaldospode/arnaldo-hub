import Image from "next/image";
import { presets } from "@/modules/editor/quick/art";
import styles from "./art-wall.module.css";

const names = Object.keys(presets);
const rows = [0, 1, 2].map(row => names.filter((_, index) => index % 3 === row));

// Every image is a real export of the template with the same name in the editor.
export function ArtWall() {
  return <div className={styles.wall} role="img" aria-label="Os 30 modelos do Editor de Artes, com títulos como Fotos no ar, Grande final e Dia de prova">
    <div>{rows.map((row, index) => <div key={index} className={styles.row}>{row.map(name =>
      <Image key={name} src={`/landing/modelos/${name}.webp`} alt="" width={324} height={576} unoptimized />)}</div>)}</div>
  </div>;
}
