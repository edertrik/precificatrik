import { describe, expect, it } from "vitest";
import { importarCatalogo } from "@/lib/catalogo";
import type { DB } from "@/lib/store";

const base = { produtos: [{ id: "p1", nome: "Banner", icone: "Package" }], materiais: [], acabamentos: [], processos: [] } as unknown as DB;

describe("catálogo inicial", () => {
  it("entra desativado e não duplica nem altera existentes", () => {
    const d = importarCatalogo(base);
    expect(d.produtos.filter((p) => p.nome === "Banner")).toHaveLength(1);
    expect(d.produtos[0]!.ativo).toBeUndefined();
    expect(d.produtos.slice(1).every((p) => p.ativo === false)).toBe(true);
    expect(importarCatalogo(d).materiais.length).toBe(d.materiais.length);
  });
  it("lonas por m², ilhós por unidade", () => {
    const d = importarCatalogo(base);
    expect(d.materiais.find((m) => m.nome === "Lona 440g")!.unidade).toBe("m2");
    expect(d.materiais.find((m) => m.nome === "Ilhós metálico")!.unidade).toBe("un");
  });
});
