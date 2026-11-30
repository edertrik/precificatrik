import { describe, expect, it } from "vitest";
import { precoUnit, type DB, type Orcamento } from "@/lib/store";
import { rentabilidadeOrc } from "@/lib/rentabilidade";

const db = (empresa: Partial<DB["empresa"]> = {}, imp = 0): DB => ({
  pessoas: [], produtos: [], acabamentos: [], contas: [], funcionarios: [], orcamentos: [],
  materiais: [{ id: "m", nome: "M", quantidade: 1, preco: 100, unidade: "un", produtos: [] }],
  processos: [], impostos: imp ? [{ id: "i", nome: "Simples Nacional", percentual: imp }] : [],
  empresa: { nome: "", cnpj: "", telefone: "", email: "", endereco: "", logo: "", margem: 40, custoFixoMensal: 0, ...empresa },
});
const linha = { id: "l", quant: 1, produtoId: "", materialId: "m", processoId: "", acabamentoIds: [], altura: 1, largura: 1 };
const orc = (forma: Orcamento["pagamento"] = { forma: "", entrada: 0 }): Orcamento => ({ id: "o", numero: 1, clienteId: "", data: "", status: "rascunho", pago: false, linhas: [linha], pagamento: forma });

describe("margem e lucro do orçamento", () => {
  it("acréscimo sobre custo: custo 100 com 40% vira 140", () => expect(precoUnit(db(), linha)).toBe(140));
  it("margem sobre venda: custo 100 com 40% vira 166,67", () => expect(precoUnit(db({ margemSobreVenda: true }), linha)).toBe(166.67));
  it("margem sobre venda com 10% de imposto: 200", () => expect(precoUnit(db({ margemSobreVenda: true }, 10), linha)).toBe(200));
  it("lucro desconta taxa do cartão e comissão", () => {
    const d = db({ margemSobreVenda: true, taxasPagamento: { "Cartão de crédito": 5 }, comissao: 5 }, 10);
    const r = rentabilidadeOrc(d, { ...orc(), linhas: [linha], pagamento: { forma: "Cartão de crédito", entrada: 0 } });
    expect(r.total).toBe(222.22);
    expect(r.taxaPagamento).toBe(11.11); expect(r.comissao).toBe(11.11); expect(r.lucro).toBe(77.78);
  });
  it("Pix sem taxa mantém lucro de 40% do preço", () => {
    const r = rentabilidadeOrc(db({ margemSobreVenda: true, taxasPagamento: { "Cartão de crédito": 5 } }), orc({ forma: "Pix", entrada: 0 }));
    expect(r.lucro).toBe(66.67); expect(r.margem).toBe(40);
  });
});

describe("imposto só do Simples Nacional", () => {
  it("outros impostos não entram no preço", () => {
    const d = db({ margemSobreVenda: true }, 10);
    d.impostos.push({ id: "x", nome: "ISS", percentual: 20 });
    expect(precoUnit(d, linha)).toBe(200);
  });
  it("taxa do cartão só no crédito", () => {
    const d = db({ taxasPagamento: { "Cartão de crédito": 5, Pix: 10 } });
    expect(precoUnit(d, linha, "Pix")).toBe(140);
    expect(precoUnit(d, linha, "Cartão de crédito")).toBe(147.37);
  });
});
