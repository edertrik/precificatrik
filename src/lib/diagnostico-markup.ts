import { round2, type DB } from "./store";

export type StatusMarkup = "Saudável" | "Apertado" | "Inviável" | "Impossível";
const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const DUPLICADAS = /simples|receita federal|imposto|\bdas\b|taxa de cartao|maquininha/;
/** Despesa fixa que na verdade é imposto ou taxa de cartão: já cobrada como percentual, não entra de novo como custo. */
export const despesaDeImposto = (descricao: string) => DUPLICADAS.test(norm(descricao));

/** Diagnóstico do markup em camadas: despesa fixa % + impostos + variáveis + margem sobre a venda. */
export function diagnosticoMarkup(db: DB) {
  const e = db.empresa;
  const fat = e.faturamentoPrevistoMensal || 0;
  const fixo = Math.max(0, e.custoFixoMensal || 0);
  const pFixo = fat > 0 ? fixo / fat : 0;
  const pImp = db.impostos.reduce((s, i) => s + Math.max(0, i.percentual), 0) / 100;
  const pVar = (e.despesasVariaveis ?? []).reduce((s, d) => s + Math.max(0, d.percentual), 0) / 100;
  const m = Math.max(0, e.margem || 0);
  const pMargem = e.margemSobreVenda ? m / 100 : m / (100 + m);
  const sobra = 1 - pFixo - pImp - pVar - pMargem;
  const status: StatusMarkup = sobra <= 0 ? "Impossível" : sobra < 0.15 ? "Inviável" : sobra < 0.25 ? "Apertado" : "Saudável";
  const baseMin = 1 - pImp - pVar - pMargem;
  const duplicadas = db.contas.filter((c) => c.centro === "fixa" && !c.apropriada && (c.valorMensal || 0) > 0 && despesaDeImposto(c.descricao));
  return {
    pFixo, pImp, pVar, pMargem, sobra, status,
    multiplicador: sobra > 0 ? round2(1 / sobra) : null,
    faturamentoMinimo: baseMin > 0 ? round2(fixo / baseMin) : null,
    duplicadas: duplicadas.map((c) => ({ id: c.id, descricao: c.descricao, valor: c.valorMensal || 0 })),
  };
}
