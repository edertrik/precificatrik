import { describe, expect, it } from "vitest";
import { aplicarCustosSimplificados, custoLinha, precoUnit, seed, congelarOrcamento, type LinhaOrc } from "@/lib/store";
import { rentabilidadeOrc } from "@/lib/rentabilidade";

const linha: LinhaOrc = { id: "l", quant: 1, produtoId: "banner", materialId: "lona", processoId: "eco", acabamentoIds: [], altura: 2, largura: 1 };
const dados = () => {
  const d = aplicarCustosSimplificados(seed());
  d.materiais = [{ id: "lona", nome: "Lona", preco: 10, quantidade: 10, produtos: ["banner"], unidade: "m2", perda: 3 }];
  d.empresa = { ...d.empresa, margem: 30, margemSobreVenda: true, custoFixoMensal: 0, despesasVariaveis: [], taxasPagamento: { "Cartão de crédito": 5, Pix: 10, "Cartão de débito": 10 } };
  d.impostos = [];
  return d;
};

describe("custos simplificados", () => {
  it("inicializa processos em R$ 20 e preserva ajustes posteriores", () => {
    const d = aplicarCustosSimplificados(seed());
    expect(d.processos.length).toBeGreaterThan(0);
    for (const p of d.processos) expect(p.preco).toBe(20);
    const p = d.processos[0];
    if (!p) throw new Error("Processo ausente");
    p.preco = 35;
    expect(aplicarCustosSimplificados(d).processos[0]?.preco).toBe(35);
  });
  it("define 3% para todos os materiais", () => {
    const d = aplicarCustosSimplificados(seed());
    expect(d.materiais.length).toBeGreaterThan(0);
    for (const m of d.materiais) expect(m.perda).toBe(3);
  });
  it("consome 2,06 m² de lona para 2 m² e soma só R$ 40 de processo", () => {
    const d = dados();
    d.processos = d.processos.map((p) => ({ ...p, tempos: { corte: 100, impressao: 100 } }));
    expect(custoLinha(d, linha)).toBeCloseTo(60.6);
    const material = d.materiais[0];
    if (!material) throw new Error("Material ausente");
    material.unidade = "un";
    expect(custoLinha(d, linha)).toBeCloseTo(50.3);
  });
  it("taxa só no crédito: crédito 93,23; Pix e débito 86,57", () => {
    const d = dados();
    expect(precoUnit(d, linha, "Cartão de crédito")).toBe(93.23);
    expect(precoUnit(d, linha, "Pix")).toBe(86.57);
    expect(precoUnit(d, linha, "Cartão de débito")).toBe(86.57);
    const o = { ...d.orcamentos[0], id: "o", numero: 1, clienteId: "c1", data: "2026-11-16", status: "rascunho" as const, pago: false, linhas: [linha], pagamento: { forma: "Pix" as const, entrada: 0 } };
    expect(rentabilidadeOrc(d, o).taxaPagamento).toBe(0);
    const aprovado = congelarOrcamento(d, { ...o, pagamento: { forma: "Cartão de crédito", entrada: 0 } });
    expect(aprovado.linhas[0]?.congelado?.preco).toBe(93.23);
    expect(precoUnit(d, { ...linha, precoManual: 120 }, "Cartão de crédito")).toBe(240);
  });
});