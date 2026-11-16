import { describe, expect, it } from "vitest";
import { aplicarPrecosReferencia } from "@/lib/precos-referencia";
import { importarCatalogo } from "@/lib/catalogo";
import type { DB } from "@/lib/store";

const base = { produtos: [], materiais: [{ id: "x", nome: "Lona 440g", preco: 12.3, quantidade: 0, unidade: "m2", produtos: [] }], acabamentos: [], processos: [] } as unknown as DB;

describe("preços de referência SC", () => {
  it("preenche todos os materiais zerados do catálogo", () => {
    const { db } = aplicarPrecosReferencia(importarCatalogo(base));
    expect(db.materiais.filter((m) => m.preco === 0).map((m) => m.nome)).toEqual([]);
  });
  it("não altera preço já informado", () => {
    const { db } = aplicarPrecosReferencia(importarCatalogo(base));
    expect(db.materiais.find((m) => m.id === "x")?.preco).toBe(12.3);
  });
});
