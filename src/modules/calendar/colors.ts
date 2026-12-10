export const eventPalette = [
  ["Verde", "#58b96b"],
  ["Azul", "#528af2"],
  ["Vermelho", "#e25b51"],
  ["Amarelo", "#e6c64b"],
  ["Laranja", "#e68a41"],
  ["Roxo", "#a581e8"],
  ["Rosa", "#e576a8"],
  ["Turquesa", "#44bcb5"],
  ["Cinza", "#9295a1"],
  ["Marrom", "#a37655"],
] as const;

export function normalizeEventColor(value: string) {
  const hex = value.trim().replace(/^#/, "").toLowerCase();
  if (/^[\da-f]{6}$/.test(hex)) return `#${hex}`;
  if (/^[\da-f]{3}$/.test(hex)) return "#" + Array.from(hex, digit => digit.repeat(2)).join("");
  return null;
}
