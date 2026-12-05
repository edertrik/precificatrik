import { beforeEach, expect, it } from "vitest";
import { impactoMensal, novoCustoMensal, resultadoMensal, salvarCustoMensal } from "@/lib/custos-mensais";
import { precoUnit, resetDemo, update, type DB, type CustoMensal } from "@/lib/store";

const custo: CustoMensal = { mes: "2026-11", faturamento: 10000, impostos: 600, itens: [
  { id: "a", descricao: "Aluguel", centro: "fixa", valor: 2000 },
  { id: "b", descricao: "Materiais", centro: "variavel", valor: 3000 },
] };
function saved(): DB { const raw = localStorage.getItem("grafica-db-v1"); if (!raw) throw new Error("Dados não salvos"); return JSON.parse(raw) as DB; }
beforeEach(() => { localStorage.clear(); resetDemo(); });
it("calcula o lucro restante e a margem sobre o faturamento real", () => {
  expect(resultadoMensal(custo)).toEqual({ fixos: 2000, variaveis: 3000, total: 5600, lucro: 4400, margem: 44 });
  expect(resultadoMensal({ ...custo, itens: [...custo.itens, { id: "c", descricao: "Energia", centro: "fixa", valor: 1000 }] }).margem).toBe(34);
});
it("mostra prejuízo e não calcula percentual sem faturamento", () => {
  expect(resultadoMensal({ ...custo, faturamento: 4000 }).margem).toBe(-40);
  expect(resultadoMensal({ ...custo, faturamento: 0 }).margem).toBeNull();
});
it("preserva meses anteriores e substitui somente o mês editado", () => {
  update((d) => salvarCustoMensal(d, custo));
  update((d) => salvarCustoMensal(d, { ...custo, mes: "2026-12", faturamento: 20000 }));
  update((d) => salvarCustoMensal(d, { ...custo, faturamento: 12000 }));
  expect(saved().custosMensais?.length).toBe(2);
  expect(saved().custosMensais?.find((c) => c.mes === "2026-12")?.faturamento).toBe(20000);
  expect(saved().custosMensais?.find((c) => c.mes === "2026-11")?.faturamento).toBe(12000);
});
it("não altera margem configurada, despesas recorrentes nem preços", () => {
  const antes = saved(); const linha = antes.orcamentos[0]?.linhas[0]; if (!linha) throw new Error("Linha ausente");
  update((d) => salvarCustoMensal(d, custo));
  expect(saved().empresa).toEqual(antes.empresa);
  expect(saved().contas).toEqual(antes.contas);
  expect(precoUnit(saved(), linha)).toBe(precoUnit(antes, linha));
});
it("inicia valores reais zerados sem inferir custos de parcelas", () => {
  const d = saved();
  const semRecorrencia: DB = { ...d, contas: [
    { id: "f", descricao: "Conta antiga", fornecedorId: "", centro: "fixa", parcelas: [{ vencimento: "2026-11-10", valor: 6000, paga: true }] },
    { id: "v", descricao: "Insumo", fornecedorId: "", centro: "variavel", valorMensal: 9000, parcelas: [] },
  ] };
  expect(novoCustoMensal(semRecorrencia, "2026-11").itens.map((i) => i.valor)).toEqual([0, 0]);
});
it("rejeita valores negativos e meses inválidos", () => {
  expect(() => salvarCustoMensal(saved(), { ...custo, impostos: -1 })).toThrow();
  expect(() => salvarCustoMensal(saved(), { ...custo, mes: "2026-13" })).toThrow();
});
it("soma fixos e variáveis no impacto de cada preço sem acrescentá-los novamente", () => {
  expect(impactoMensal(custo, 100)).toEqual({ despesas: 50, impostos: 6, restante: 44 });
  expect(impactoMensal(custo, 1000)).toEqual({ despesas: 500, impostos: 60, restante: 440 });
  expect(impactoMensal({ ...custo, faturamento: 0 }, 100)).toBeNull();
});
import { alertasMensais as alertas, pontoEquilibrio as pe } from "@/lib/custos-mensais";
describe("alertas mensais", () => {
  const c = (faturamento: number, fixo: number, variavel: number, impostos = 0) => ({ mes: "2026-11", faturamento, impostos, itens: [{ id: "a", descricao: "A", centro: "fixa" as const, valor: fixo }, { id: "b", descricao: "B", centro: "variavel" as const, valor: variavel }] });
  it("sem alertas quando há lucro", () => expect(alertas(c(10000, 2000, 3000))).toEqual([]));
  it("ponto de equilíbrio: fixos 2000, variáveis 50% → 4000", () => expect(pe(c(10000, 2000, 5000))).toBe(4000));
  it("fixas acima do faturamento gera os três alertas", () => expect(alertas(c(1000, 2000, 100)).map((a) => a.tipo)).toEqual(["fixas", "equilibrio", "margem"]));
  it("abaixo do equilíbrio sem fixas acima", () => expect(alertas(c(3000, 2000, 1500)).map((a) => a.tipo)).toEqual(["equilibrio", "margem"]));
});

import { margemReal } from "@/lib/custos-mensais";
it("margem real: preço 100, custo direto 20, fixos 30% e impostos 10% → 40%; com preço 50 → 20%", () => {
  const c = { mes: "2026-11", faturamento: 10000, impostos: 1000, itens: [{ id: "a", descricao: "A", centro: "fixa" as const, valor: 3000 }] };
  expect(margemReal(c, 100, 20)).toBe(40);
  expect(margemReal(c, 50, 20)).toBe(20);
});

import { saudeFinanceira } from "@/lib/custos-mensais";
describe("saúde financeira", () => {
  it("mostra quanto falta para o ponto de equilíbrio", () => {
    const s = saudeFinanceira({ mes: "2026-11", faturamento: 3000, impostos: 0, itens: [
      { id: "a", descricao: "Aluguel", centro: "fixa", valor: 2000 }, { id: "b", descricao: "Tinta", centro: "variavel", valor: 1500 }] });
    expect(s.pontoEquilibrio).toBe(4000);
    expect(s.falta).toBe(1000);
    expect(s.fixos).toBe(2000);
  });
  it("desconta o custo real dos itens aprovados: vendas 3000, custo 1000, fixos 1000 → equilíbrio 1500", () => {
    const s = saudeFinanceira({ mes: "2026-11", faturamento: 3000, impostos: 0, custoDireto: 1000, itens: [
      { id: "a", descricao: "Aluguel", centro: "fixa", valor: 1000 }] });
    expect(s.pontoEquilibrio).toBe(1500);
    expect(s.lucro).toBe(1000);
  });
  it("mantém as despesas totais incluindo fixas, variáveis, custo dos itens e impostos", () => {
    const s = saudeFinanceira({ mes: "2026-12", faturamento: 12000, impostos: 1020, custoDireto: 19000, itens: [
      { id: "f", descricao: "Fixas", centro: "fixa", valor: 20000 },
      { id: "v", descricao: "Variáveis", centro: "variavel", valor: 1000 },
    ] });
    expect(s.fixos).toBe(20000);
    expect(s.variaveis).toBe(1000);
    expect(s.despesasTotais).toBe(21000);
  });
  it("mostra diferença negativa quando o faturamento supera o ponto de equilíbrio", () => {
    const s = saudeFinanceira({ mes: "2026-12", faturamento: 5000, impostos: 0, custoDireto: 0, itens: [
      { id: "f", descricao: "Fixas", centro: "fixa", valor: 1000 },
      { id: "v", descricao: "Variáveis", centro: "variavel", valor: 500 },
    ] });
    expect(s.pontoEquilibrio).toBe(1111.11);
    expect(s.falta).toBe(-3888.89);
  });
});

import { custosDoMes } from "@/lib/custos-mensais";
import { round2, totalOrc, type ContaPagar } from "@/lib/store";
describe("custos do mês calculados a partir do que já está lançado", () => {
  const base = (): DB => {
    const d = saved();
    const noMes = { ...d.orcamentos[0]!, data: "2026-11-10", status: "aprovado" as const, pago: false };
    const fora = { ...d.orcamentos[1]!, data: "2026-12-10", status: "aprovado" as const, pago: false };
    const contas: ContaPagar[] = [
      { id: "f1", descricao: "Aluguel", fornecedorId: "", parcelas: [], centro: "fixa", valorMensal: 2000, recorrencia: { inicio: "2026-11-05", dia: 5 } },
      { id: "f2", descricao: "Simples Nacional", fornecedorId: "", parcelas: [], centro: "fixa", valorMensal: 600, recorrencia: { inicio: "2026-11-05", dia: 5 } },
      { id: "v1", descricao: "Bobina de vinil", fornecedorId: "", parcelas: [{ vencimento: "2026-11-20", valor: 450, paga: false }], centro: "variavel" },
    ];
    return { ...d, orcamentos: [noMes, fora], contas,
      impostos: [{ id: "i1", nome: "Simples Nacional", percentual: 10 }],
      empresa: { ...d.empresa, despesasVariaveis: [{ nome: "Comissão", percentual: 2 }] } };
  };
  it("faturamento vem só dos pedidos aprovados do mês", () => {
    const db = base();
    expect(custosDoMes(db, "2026-11").faturamento).toBe(totalOrc(db, db.orcamentos[0]!));
    expect(custosDoMes(db, "2026-10").faturamento).toBe(0);
  });
  it("imposto lançado como despesa fixa não é cobrado duas vezes", () => {
    const db = base();
    const c = custosDoMes(db, "2026-11");
    expect(resultadoMensal(c).fixos).toBe(2000);
    expect(c.impostos).toBe(round2(totalOrc(db, db.orcamentos[0]!) * 0.1));
  });
  it("variáveis saem do faturamento do mês", () => {
    const db = base();
    expect(resultadoMensal(custosDoMes(db, "2026-11")).variaveis).toBe(round2(450 + totalOrc(db, db.orcamentos[0]!) * 0.02));
  });
  it("conta marcada como variável no Financeiro sai das fixas e entra nas variáveis", () => {
    const db = base();
    db.contas = db.contas.map((c) => c.id === "f1" ? { ...c, tipo: "variavel" as const } : c);
    const r = resultadoMensal(custosDoMes(db, "2026-11"));
    expect(r.fixos).toBe(0);
    expect(r.variaveis).toBe(round2(2000 + 450 + totalOrc(db, db.orcamentos[0]!) * 0.02));
  });
});

import { recalcularCustoPedido as _rc } from "@/lib/store";
import { custoPorPedido as _cp } from "@/lib/custos-mensais";
import { describe } from "vitest";
describe("custo por pedido", () => {
  it("recalcular muda só o custo guardado, não o preço", () => {
    const db: any = { produtos: [], materiais: [], processos: [], acabamentos: [], orcamentos: [{ id: "o", linhas: [{ id: "l", quant: 2, produtoId: "", materialId: "", processoId: "", acabamentoIds: [], altura: 0, largura: 0, congelado: { custo: 999, preco: 50, subtotal: 100 } }] }] };
    const r = _rc(db, "o");
    expect(r.orcamentos[0]?.linhas[0]?.congelado).toEqual({ custo: 0, preco: 50, subtotal: 100 });
    expect(typeof _cp).toBe("function");
  });
});
