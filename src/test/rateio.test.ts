import { describe, expect, it } from "vitest";
import { compararRateios } from "@/lib/rateio";
import { seed, type DB, type Orcamento } from "@/lib/store";

function pedido(id: string, numero: number, produtoId: string): Orcamento {
  return { id, numero, clienteId: "c", data: "2026-12-10", status: "aprovado", pago: false,
    linhas: [{ id: `l-${id}`, quant: 1, produtoId, materialId: "m", processoId: "", acabamentoIds: [], altura: 1, largura: 1, precoManual: 100 }] };
}

describe("comparativo de rateio sem alterar preços", () => {
  it("duas vendas de R$ 100: atual R$ 50 cada, por pedido R$ 500 e pontos R$ 250/R$ 750", () => {
    const d = seed("2026-12-01");
    const db: DB = { ...d,
      produtos: [{ id: "p1", nome: "Leve", icone: "Package", pontosProducao: 1 }, { id: "p2", nome: "Pesado", icone: "Package", pontosProducao: 3 }],
      materiais: [{ id: "m", nome: "Material", quantidade: 1, preco: 0, unidade: "un", produtos: [] }], processos: [], acabamentos: [], impostos: [],
      orcamentos: [pedido("o1", 2601, "p1"), pedido("o2", 2602, "p2")], contas: [],
      empresa: { ...d.empresa, custoFixoMensal: 1000, custoFixoAutomatico: false, faturamentoPrevistoMensal: 2000, despesasVariaveis: [] },
    };
    const r = compararRateios(db, "2026-12");
    expect(r.porOrcamento.map((p) => p.atual)).toEqual([50, 50]);
    expect(r.porOrcamento.map((p) => p.porPedido)).toEqual([500, 500]);
    expect(r.porOrcamento.map((p) => p.porPontos)).toEqual([250, 750]);
    expect([r.totalAtual, r.totalPorPedido, r.totalPorPontos]).toEqual([100, 1000, 1000]);
  });

  it("não distribui despesas quando o mês não tem pedidos próprios aprovados", () => {
    const db = { ...seed("2026-12-01"), orcamentos: [] };
    const r = compararRateios(db, "2026-12");
    expect(r.quantidadePedidos).toBe(0);
    expect([r.totalAtual, r.totalPorPedido, r.totalPorPontos]).toEqual([0, 0, 0]);
  });
});
