import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { QuickEditor } from "@/modules/editor/quick/editor";
import "@fontsource/barlow-condensed/latin-700.css";
import "@fontsource/barlow-condensed/latin-900.css";
import "@fontsource/instrument-serif/latin-400.css";
import "./quick.css";

export const metadata: Metadata = { title: "Editor de Artes" };

export default async function EditorPage() {
  await requireUser();
  return <QuickEditor />;
}
