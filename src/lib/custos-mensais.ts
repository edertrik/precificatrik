import { round2, type CustoMensal, type DB } from "./store";

export function novoCustoMensal(db: DB, mes: string): CustoMensal {
  return { mes, faturamento: 0, impostos: 0, itens: db.contas.map((c) => ({ id: c.id, descricao: c.descricao, centro: c.centro ?? "variavel", valor: 0 })) };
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