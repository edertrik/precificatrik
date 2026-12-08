import { describe, expect, it } from "vitest";
import { confirmarPrecificacao, composicaoPreco, seed, type DB, type LinhaOrc, type Orcamento } from "@/lib/store";
import { analiseLinha, rentabilidadeOrc } from "@/lib/rentabilidade";
import { custosDoMes } from "@/lib/custos-mensais";
import { importarVariaveisTrik } from "@/lib/planilha-trik";

function base(): DB {
  const d = confirmarPrecificacao(seed("2026-12-08"));
  return { ...d, contas: [], orcamentos: [], impostos: [], acabamentos: [],
    materiais: [{ id: "m", nome: "Serviço", quantidade: 0, preco: 100, unidade: "un", produtos: [] }],
    processos: [{ id: "t", nome: "Terceirizado", preco: 800, unidade: "un" }],
    empresa: { ...d.empresa, margem: 30, margemSobreVenda: false, custoFixoMensal: 0, custoFixoAutomatico: false, despesasVariaveis: [], taxasPagamento: { "Cartão de crédito": 5 } } };
}
const l: LinhaOrc = { id: "l", quant: 1, produtoId: "", materialId: "m", processoId: "", acabamentoIds: [], altura: 1, largura: 1, precoManual: 200 };
const orc = (linhas: LinhaOrc[], forma: "Pix" | "Cartão de crédito" = "Pix"): Orcamento => ({ id: "o", numero: 2601, clienteId: "c", data: "2026-12-08", status: "aprovado", pago: false, linhas, pagamento: { forma, entrada: 0 } });
describe("comissão de 2% em todos os produtos", () => {
  it("próprio Pix inclui comissão no preço sugerido e desconta uma vez na margem", () => {
    const d = base();
    const c = composicaoPreco(d, { ...l, precoManual: undefined }, "Pix");
    expect(c.pComissao).toBe(0.02);
    expect(c.precoUnit).toBe(132.65);
    expect(rentabilidadeOrc(d, orc([l])).comissao).toBe(4);
    expect(rentabilidadeOrc(d, orc([l])).lucro).toBe(96);
    expect(analiseLinha(d, l, "Pix").lucro).toBe(96);
  });
  it("próprio crédito inclui 2% de comissão e 5% de cartão no preço e no aviso", () => {
    const d = base();
    expect(composicaoPreco(d, l, "Cartão de crédito").precoUnit).toBe(139.78);
    expect(analiseLinha(d, l, "Cartão de crédito").lucro).toBe(86);
    expect(rentabilidadeOrc(d, orc([l], "Cartão de crédito")).lucro).toBe(86);
  });
  it("terceirizado Pix desconta somente nota de 10% e comissão de 2% além do contratado", () => {
    const d = base();
    const terceiro = { ...l, processoId: "t" };
    const r = rentabilidadeOrc(d, orc([terceiro]));
    expect(r.impostos).toBe(20);
    expect(r.comissao).toBe(4);
    expect(r.custoFixo).toBe(0);
    expect(r.lucro).toBe(76);
    expect(analiseLinha(d, terceiro, "Pix").lucro).toBe(76);
  });
  it("saúde mensal soma 2% nos próprios e terceiros apenas uma vez", () => {
    const d = base();
    d.orcamentos = [orc([l, { ...l, id: "t", processoId: "t" }])];
    const mes = custosDoMes(d, "2026-12");
    expect(mes.faturamento).toBe(400);
    expect(mes.itens.filter((i) => i.id === "comissao-vendas")).toEqual([{ id: "comissao-vendas", descricao: "Comissão sobre vendas", centro: "variavel", valor: 8 }]);
  });
  it("importar despesas variáveis preserva os 2% sem criar comissão duplicada", () => {
    const d = importarVariaveisTrik(base(), "2026-12");
    expect(d.empresa.comissao).toBe(2);
    expect(d.empresa.terceiroComissao).toBe(2);
    expect(d.empresa.despesasVariaveis?.some((v) => /comiss/i.test(v.nome))).toBe(false);
  });
});