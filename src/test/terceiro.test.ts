import { describe, it, expect } from "vitest";
import { composicaoPreco, custoLinha, type DB, type LinhaOrc } from "@/lib/store";
import { rentabilidadeOrc } from "@/lib/rentabilidade";

const db = {
  empresa: { margem: 100, custoFixoMensal: 20000, faturamentoPrevistoMensal: 40000, comissao: 0 },
  impostos: [{ nome: "Simples Nacional", percentual: 6 }],
  materiais: [{ id: "m", nome: "Folder", quantidade: 0, preco: 100, perda: 3, unidade: "un", produtos: [] }],
  processos: [{ id: "p", nome: "Terceiro", preco: 20, unidade: "un" }],
  acabamentos: [],
} as unknown as DB;
const linha = { id: "l", quant: 1, altura: 0, largura: 0, materialId: "m", processoId: "p", acabamentoIds: [] } as unknown as LinhaOrc;

describe("item terceirizado", () => {
  it("custo é só o preço do terceiro, sem processo nem perda", () => {
    expect(custoLinha(db, linha)).toBe(100);
  });
  it("preço = custo + 30%, com 10% de nota e 3% de comissão sobre a venda", () => {
    const c = composicaoPreco(db, linha);
    expect(c.precoUnit).toBe(149.43); // 130 / 0,87
  });
  it("lucro não desconta custo fixo nem Simples", () => {
    const r = rentabilidadeOrc(db, { linhas: [linha], pagamento: {} } as never);
    expect(r.custoFixo).toBe(0);
    expect(r.lucro).toBeCloseTo(30, 1);
  });
});
