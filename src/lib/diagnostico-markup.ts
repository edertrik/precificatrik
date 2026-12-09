import { round2, type DB, percentualImposto, despesaDeImposto } from "./store";
export { despesaDeImposto };

export type StatusMarkup = "A confirmar" | "Saudável" | "Apertado" | "Inviável" | "Impossível";

/** Diagnóstico do markup em camadas: despesa fixa % + impostos + variáveis + margem sobre a venda. */
export function diagnosticoMarkup(db: DB) {
  const e = db.empresa;
  const fat = e.faturamentoPrevistoMensal || 0;
  const fixo = Math.max(0, e.custoFixoMensal || 0);
  const pFixo = fat > 0 ? fixo / fat : 0;
  const pImp = percentualImposto(db);
  const pVar = ((e.despesasVariaveis ?? []).reduce((s, d) => s + Math.max(0, d.percentual), 0) + Math.max(0, e.comissao ?? 0)) / 100;
  const m = Math.max(0, e.margem || 0);
  const pMargem = e.margemSobreVenda ? m / 100 : m / (100 + m);
  const sobra = 1 - pFixo - pImp - pVar - pMargem;
  const semPrevisao = fat <= 0;
  const status: StatusMarkup = semPrevisao ? "A confirmar" : sobra <= 0 ? "Impossível" : sobra < 0.15 ? "Inviável" : sobra < 0.25 ? "Apertado" : "Saudável";
  const baseMin = 1 - pImp - pVar - pMargem;
  const duplicadas = db.contas.filter((c) => (c.tipo ?? c.centro) === "fixa" && (c.valorMensal || 0) > 0 && despesaDeImposto(c.descricao));
  return {
    pFixo, pImp, pVar, pMargem, sobra, status, semPrevisao,
    multiplicador: !semPrevisao && sobra > 0 ? round2(1 / sobra) : null,
    faturamentoMinimo: baseMin > 0 ? round2(fixo / baseMin) : null,
    duplicadas: duplicadas.map((c) => ({ id: c.id, descricao: c.descricao, valor: c.valorMensal || 0 })),
  };
}
