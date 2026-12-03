import { describe, it, expect } from "vitest";
import { custoLinha, type DB, type LinhaOrc } from "@/lib/store";

const db = {
  materiais: [{ id: "m", nome: "Papel", quantidade: 0, preco: 0.5, perda: 0, unidade: "un", produtos: [] }],
  processos: [{ id: "p", nome: "Impressão laser", preco: 500, unidade: "un", porPedido: true }],
  acabamentos: [{ id: "a", nome: "Lote", quantidade: 0, preco: 50, modo: "un", porPedido: true, materiais: [] }],
} as unknown as DB;
const linha = { id: "l", quant: 500, altura: 0.2, largura: 0.15, materialId: "m", processoId: "p", acabamentoIds: ["a"] } as unknown as LinhaOrc;

describe("cobrança por pedido", () => {
  it("conta o processo e o acabamento uma vez só no pedido", () => {
    expect(custoLinha(db, linha) * 500).toBeCloseTo(250 + 500 + 50, 6);
  });
});
