import { describe, it, expect } from "vitest";
import { composicaoPreco, custoLinha, maoDeObraEtapas, congelarOrcamento, type DB, type LinhaOrc, type Orcamento } from "@/lib/store";
import { analiseLinha, rentabilidadeOrc } from "@/lib/rentabilidade";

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
  it("preço = custo + 30%, com 10% de nota e 2% de comissão sobre a venda", () => {
    const c = composicaoPreco(db, linha);
    expect(c.precoUnit).toBe(147.73); // 130 / 0,88
    expect(c.pComissao).toBe(0.02);
  });
  it("lucro não desconta custo fixo nem Simples", () => {
    const r = rentabilidadeOrc(db, { linhas: [linha], pagamento: {} } as never);
    expect(r.custoFixo).toBe(0);
    expect(r.lucro).toBeCloseTo(30, 1);
  });
  it("serviço entregue pronto ignora todos os acabamentos internos sem removê-los da linha", () => {
    const d: DB = { ...db, acabamentos: [
      { id: "un", nome: "Acabamento por peça", quantidade: 0, preco: 50, modo: "un", materiais: [] },
      { id: "area", nome: "Acabamento por área", quantidade: 0, preco: 80, modo: "m2", materiais: [] },
      { id: "lote", nome: "Acabamento por pedido", quantidade: 0, preco: 300, modo: "un", porPedido: true, materiais: [] },
      { id: "fator", nome: "Acabamento sobre material", quantidade: 0, preco: 0.5, modo: "material", materiais: [] },
    ] };
    const l: LinhaOrc = { ...linha, quant: 5, acabamentoIds: ["un", "area", "lote", "fator"] };
    expect(custoLinha(d, l)).toBe(100);
    expect(composicaoPreco(d, l).acabamento).toBe(0);
    expect(composicaoPreco(d, l).precoUnit).toBe(147.73);
    expect(analiseLinha(d, l).custo).toBe(500);
    expect(l.acabamentoIds).toEqual(["un", "area", "lote", "fator"]);
    // Ao voltar à produção própria, os acabamentos selecionados voltam a valer.
    const proprio: DB = { ...d, processos: [{ id: "p", nome: "Impressão", preco: 20, unidade: "un" }] };
    expect(custoLinha(proprio, l)).toBe(364.5);
  });
  it("não usa horas do funcionário quando o processo é terceirizado", () => {
    const d: DB = { ...db, empresa: { ...db.empresa, valorHora: 120 }, processos: [
      { id: "p", nome: "Terceirizado", preco: 900, unidade: "un", tempos: { corte: 60, impressao: 120, acabamento: 90 } },
    ] };
    expect(maoDeObraEtapas(d, linha)).toEqual({ corte: 0, impressao: 0, acabamento: 0 });
    expect(composicaoPreco(d, linha).processo).toBe(0);
    expect(composicaoPreco(d, linha).pFixo).toBe(0);
  });
  it("não altera custo nem venda de pedidos já aprovados", () => {
    const l = { ...linha, congelado: { custo: 800, preco: 1000, subtotal: 1000 } };
    const o: Orcamento = { id: "o", numero: 2601, clienteId: "c", data: "2026-12-08", status: "aprovado", pago: false, linhas: [l] };
    expect(custoLinha(db, l)).toBe(800);
    expect(congelarOrcamento(db, o).linhas[0]?.congelado).toEqual(l.congelado);
  });
});
