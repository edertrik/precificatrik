export const themes = [
  { id: "azul", name: "Azul", description: "Marinho e azul claro" },
  { id: "vermelho", name: "Vermelho", description: "Bordô e coral" },
  { id: "verde", name: "Verde", description: "Floresta e menta" },
  { id: "petroleo", name: "Petróleo", description: "Petróleo e turquesa" },
  { id: "ambar", name: "Âmbar", description: "Grafite e dourado" },
  { id: "violeta", name: "Violeta", description: "Ameixa e lavanda" },
  { id: "rosa", name: "Rosa", description: "Vinho e rosa" },
  { id: "noturno", name: "Noturno", description: "Preto e cinza" },
] as const;
export type ThemeId = typeof themes[number]["id"];
export const normalizeTheme = (value: unknown): ThemeId => themes.find((t) => t.id === value)?.id ?? "azul";