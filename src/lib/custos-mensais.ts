import { custoLinha, precoUnit, round2, type CustoMensal, type DB, type Orcamento } from "./store";

export function novoCustoMensal(db: DB, mes: string): CustoMensal {
  return { mes, faturamento: 0, impostos: 0, itens: db.contas.map((c) => ({ id: c.id, descricao: c.descricao, centro: c.centro ?? "variavel", valor: c.centro === "fixa" ? c.valorMensal ?? 0 : 0 })) };
}

export function resultadoMensal(custo: CustoMensal) {
  const fixos = round2(custo.itens.filter((i) => i.centro === "fixa").reduce((s, i) => s + i.valor, 0));
  const variaveis = round2(custo.itens.filter((i) => i.centro === "variavel").reduce((s, i) => s + i.valor, 0));
  const total = round2(fixos + variaveis + custo.impostos);
  const lucro = round2(custo.faturamento - total);
  return { fixos, variaveis, total, lucro, margem: custo.faturamento > 0 ? round2(lucro / custo.faturamento * 100) : null };
}

export function salvarCustoMensal(db: DB, custo: CustoMensal): DB {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(custo.mes)) throw new Error("Mês inválido");
  if ([custo.faturamento, custo.impostos, ...custo.itens.map((i) => i.valor)].some((v) => !Number.isFinite(v) || v < 0)) throw new Error("Informe valores válidos");
  return { ...db, custosMensais: [...(db.custosMensais ?? []).filter((c) => c.mes !== custo.mes), custo] };
}

export function impactoMensal(custo: CustoMensal, preco: number) {
  if (custo.faturamento <= 0) return null;
  const resultado = resultadoMensal(custo);
  const despesas = round2(preco * (resultado.fixos + resultado.variaveis) / custo.faturamento);
  const impostos = round2(preco * custo.impostos / custo.faturamento);
  return { despesas, impostos, restante: round2(preco - despesas - impostos) };
}
/** Ponto de equilíbrio: faturamento que cobre fixos, mantendo a proporção de variáveis + impostos do mês. */
export function pontoEquilibrio(custo: CustoMensal): number | null {
  if (custo.faturamento <= 0) return null;
  const r = resultadoMensal(custo);
  const contribuicao = 1 - (r.variaveis + custo.impostos) / custo.faturamento;
  return contribuicao > 0 ? round2(r.fixos / contribuicao) : null;
}

export type AlertaMensal = { tipo: "fixas" | "equilibrio" | "margem"; mensagem: string };

export function alertasMensais(custo: CustoMensal): AlertaMensal[] {
  const r = resultadoMensal(custo);
  const brl = (n: number) => n.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  const out: AlertaMensal[] = [];
  if (r.fixos > 0 && r.fixos > custo.faturamento) out.push({ tipo: "fixas", mensagem: `Despesas fixas (${brl(r.fixos)}) acima do faturamento (${brl(custo.faturamento)}).` });
  const pe = pontoEquilibrio(custo);
  if (custo.faturamento > 0 && (pe === null ? r.total > 0 : custo.faturamento < pe))
    out.push({ tipo: "equilibrio", mensagem: pe === null ? "Variáveis e impostos consomem todo o faturamento: não há ponto de equilíbrio possível neste mês." : `Faturamento abaixo do ponto de equilíbrio (${brl(pe)}). Faltam ${brl(round2(pe - custo.faturamento))} em vendas.` });
  if (r.lucro < 0) out.push({ tipo: "margem", mensagem: `Margem negativa: prejuízo de ${brl(-r.lucro)}${r.margem !== null ? ` (${r.margem.toLocaleString("pt-BR")}%)` : ""}.` });
  return out;
}

/** Margem real (%) de um preço praticado: desconta o custo direto do item (materiais, processos, acabamentos)
 * e a fatia proporcional de custos fixos e impostos do mês. Variáveis não entram de novo para não duplicar materiais. */
export function margemReal(custo: CustoMensal, preco: number, custoDireto: number): number | null {
  if (custo.faturamento <= 0 || preco <= 0) return null;
  const r = resultadoMensal(custo);
  const restante = preco - custoDireto - preco * (r.fixos + custo.impostos) / custo.faturamento;
  return round2(restante / preco * 100);
}

/** Preço real e margem real de cada linha do orçamento, pelo lançamento do mês da data do orçamento. Uso interno. */
export function linhasReais(db: DB, orc: Orcamento) {
  const custo = db.custosMensais?.find((c) => c.mes === orc.data.slice(0, 7));
  return orc.linhas.map((l) => {
    const fixo = precoUnit(db, l, orc.pagamento?.forma);
    const preco = custo?.precosReais?.[l.id] ?? fixo;
    return { id: l.id, fixo, preco, total: round2(preco * l.quant), margem: custo ? margemReal(custo, preco, custoLinha(db, l)) : null };
  });
}

/** Resumo de saúde financeira de um mês lançado. */
export function saudeFinanceira(custo: CustoMensal) {
  const r = resultadoMensal(custo);
  const pe = pontoEquilibrio(custo);
  return { faturamento: custo.faturamento, fixos: r.fixos, lucro: r.lucro, margem: r.margem, pontoEquilibrio: pe, falta: pe === null ? null : round2(Math.max(0, pe - custo.faturamento)) };
}
