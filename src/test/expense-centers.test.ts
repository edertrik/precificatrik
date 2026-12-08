import { beforeEach, describe, expect, it } from "vitest";
import { despesasFixasMensais, percentualCustoFixo, precoUnit, resetDemo, update, type DB, type ContaPagar, type LinhaOrc } from "@/lib/store";

function saved(): DB {
  const raw = localStorage.getItem("grafica-db-v1");
  if (!raw) throw new Error("Dados não salvos");
  return JSON.parse(raw) as DB;
}
const fixa: ContaPagar = { id: "aluguel", descricao: "Aluguel", fornecedorId: "", centro: "fixa", valorMensal: 2000, parcelas: [{ valor: 6000, vencimento: "2026-11-10", paga: true }] };
const variavel: ContaPagar = { ...fixa, id: "insumo", centro: "variavel", valorMensal: 9000 };
const linha: LinhaOrc = { id: "l", quant: 1, produtoId: "adesivo", materialId: "mat", processoId: "", acabamentoIds: [], altura: 1, largura: 1 };
beforeEach(() => { localStorage.clear(); resetDemo(); });
describe("centros de despesas", () => {
  it("soma apenas os valores mensais recorrentes das despesas fixas", () => {
    update((d) => ({ ...d, contas: [fixa, variavel, { id: "antiga", descricao: "Conta anterior", fornecedorId: "", parcelas: fixa.parcelas }] }));
    expect(despesasFixasMensais(saved())).toBe(2000);
  });
  it("pagamento e parcelamento não alteram o custo mensal recorrente", () => {
    update((d) => ({ ...d, contas: [fixa], empresa: { ...d.empresa, custoFixoAutomatico: true } }));
    expect(saved().empresa.custoFixoMensal).toBe(2000);
  });
  it("atualiza o custo automático ao editar, reclassificar e excluir", () => {
    update((d) => ({ ...d, contas: [fixa], empresa: { ...d.empresa, custoFixoAutomatico: true } }));
    update((d) => ({ ...d, contas: [{ ...fixa, valorMensal: 2500 }] }));
    expect(saved().empresa.custoFixoMensal).toBe(2500);
    update((d) => ({ ...d, contas: [{ ...fixa, centro: "variavel" }] }));
    expect(saved().empresa.custoFixoMensal).toBe(0);
    update((d) => ({ ...d, contas: [fixa] }));
    update((d) => ({ ...d, contas: [] }));
    expect(saved().empresa.custoFixoMensal).toBe(0);
  });
  it("preserva o custo manual dos dados anteriores", () => {
    update((d) => ({ ...d, contas: [fixa], empresa: { ...d.empresa, custoFixoAutomatico: false, custoFixoMensal: 6000 } }));
    expect(saved().empresa.custoFixoMensal).toBe(6000);
  });
  it("rateia custo fixo pelo faturamento previsto no preço", () => {
    update((d) => ({ ...d, contas: [fixa], materiais: [{ id: "mat", nome: "Material", unidade: "m2", quantidade: 1, preco: 100, produtos: [] }], impostos: [], empresa: { ...d.empresa, margem: 20, custoFixoAutomatico: true, faturamentoPrevistoMensal: 10000 } }));
    expect(percentualCustoFixo(saved())).toBe(0.2);
    expect(saved().empresa.comissao).toBe(2);
    expect(precoUnit(saved(), linha)).toBe(153.85); // 120 / (1 - 20% fixo - 2% comissão)
  });
  it("inclui impostos junto com o rateio sem duplicar custo", () => {
    update((d) => ({ ...d, contas: [fixa], materiais: [{ id: "mat", nome: "Material", unidade: "m2", quantidade: 1, preco: 100, produtos: [] }], impostos: [{ id: "i", nome: "Simples Nacional", percentual: 10 }], empresa: { ...d.empresa, margem: 20, custoFixoAutomatico: true, faturamentoPrevistoMensal: 10000 } }));
    expect(precoUnit(saved(), linha)).toBe(176.47); // 120 / (1 - 20% fixo - 10% imposto - 2% comissão)
  });
  it("não aplica rateio quando a previsão não cobre custo e impostos", () => {
    update((d) => ({ ...d, contas: [fixa], impostos: [{ id: "i", nome: "Simples Nacional", percentual: 10 }], empresa: { ...d.empresa, custoFixoAutomatico: true, faturamentoPrevistoMensal: 2000 } }));
    expect(percentualCustoFixo(saved())).toBe(0);
  });
});