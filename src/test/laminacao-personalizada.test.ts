import { describe, expect, it } from "vitest";
import { composicaoPreco, custoLinha, seed, type LinhaOrc } from "@/lib/store";

function exemplo() {
  const db = seed();
  db.materiais = [{ id: "pvc", nome: "PVC", quantidade: 0, preco: 26, unidade: "m2", produtos: [], perda: 0 }];
  db.processos = [];
  db.acabamentos = [{ id: "lam", nome: "Laminação fosca", quantidade: 0, preco: 18, modo: "m2", materiais: [] }];
  const linha: LinhaOrc = { id: "l", produtoId: "placa", materialId: "pvc", processoId: "", acabamentoIds: ["lam"], quant: 3, altura: 0.35, largura: 0.47 };
  return { db, linha };
}

describe("laminação de placa personalizada", () => {
  it("cobra 18/m² na mesma área livre de 35 × 47 cm da placa, multiplicada por três peças", () => {
    const { db, linha } = exemplo();
    expect(composicaoPreco(db, linha).acabamento).toBe(2.96);
    expect((custoLinha(db, linha) - custoLinha(db, { ...linha, acabamentoIds: [] })) * linha.quant).toBeCloseTo(8.883);
  });
  it("sem laminação selecionada não cobra o acabamento", () => {
    const { db, linha } = exemplo();
    expect(composicaoPreco(db, { ...linha, acabamentoIds: [] }).acabamento).toBe(0);
  });
  it("alterar livremente a dimensão atualiza a laminação sem tabela", () => {
    const { db, linha } = exemplo();
    expect(composicaoPreco(db, { ...linha, altura: 0.63, largura: 0.91 }).acabamento).toBe(10.32);
  });
  it("não muda o custo guardado de pedido aprovado", () => {
    const { db, linha } = exemplo();
    expect(custoLinha(db, { ...linha, congelado: { custo: 7, preco: 20, subtotal: 60 } })).toBe(7);
  });
});