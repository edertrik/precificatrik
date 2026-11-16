import { describe, expect, it } from "vitest";
import { aplicarImport, linhasExport } from "@/lib/itens-excel";
import type { DB } from "@/lib/store";

const db = { produtos: [], acabamentos: [], processos: [], materiais: [{ id: "m1", nome: "Lona 440g", preco: 10, quantidade: 0, unidade: "m2", produtos: ["p"] }] } as unknown as DB;

describe("exportar/importar itens em Excel", () => {
  it("exporta id e preço", () => expect(linhasExport(db, "materiais")[0]).toMatchObject({ id: "m1", preco: 10, ativo: "sim" }));
  it("atualiza preço pelo id preservando vínculos", () => {
    const r = aplicarImport(db, { materiais: [{ id: "m1", nome: "Lona 440g", preco: "12,50" }] }, () => "n");
    expect(r.db.materiais[0]).toMatchObject({ preco: 12.5, produtos: ["p"] });
  });
  it("linha sem id vira item novo", () => {
    const r = aplicarImport(db, { materiais: [{ nome: "PS 2 mm", preco: 45 }] }, () => "n");
    expect(r.novos).toBe(1);
    expect(r.db.materiais).toHaveLength(2);
  });
});
