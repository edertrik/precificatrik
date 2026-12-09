import { custoLinha, ehTerceiro, regraTerceiro, subtotal, percentualCustoFixo, percentualVariaveis, round2, taxaCredito, totalItens, totalOrc, type DB, type Orcamento, percentualImposto } from "./store";

/** Lucro estimado de um orçamento: total menos custos diretos, impostos, rateio fixo, taxa de pagamento e comissão. */
export function rentabilidadeOrc(db: DB, o: Orcamento) {
  const total = totalOrc(db, o);
  const itens = totalItens(db, o);
  const custoDireto = round2(o.linhas.reduce((s, l) => s + custoLinha(db, l) * (l.quant || 0), 0));
  const entrega = o.entrega?.valor || 0;
  const criacao = o.criacao || 0;
  const pctImp = percentualImposto(db);
  // Itens terceirizados não usam a estrutura: sem rateio fixo nem despesas variáveis; pagam nota e comissão próprias.
  const t = regraTerceiro(db);
  const itensTerceiro = round2(o.linhas.reduce((s, l) => s + (ehTerceiro(db, l) ? subtotal(db, l, o.pagamento?.forma) : 0), 0));
  const itensProprios = round2(itens - itensTerceiro);
  const impostos = round2(itensProprios * pctImp + itensTerceiro * t.nota);
  const custoFixo = round2(itensProprios * percentualCustoFixo(db));
  const forma = o.pagamento?.forma;
  const taxaPct = taxaCredito(db, forma);
  const taxaPagamento = round2(total * taxaPct / 100);
  const comissao = round2((total - itensTerceiro) * Math.max(0, db.empresa.comissao ?? 0) / 100 + itensTerceiro * t.comissao);
  const despesasVariaveis = round2(itensProprios * percentualVariaveis(db));
  const lucro = round2(total - entrega - criacao - custoDireto - impostos - custoFixo - taxaPagamento - comissao - despesasVariaveis);
  return { total, custoDireto, entrega, criacao, impostos, custoFixo, taxaPagamento, taxaPct, comissao, despesasVariaveis, lucro, margem: total > 0 ? round2(lucro / total * 100) : null };
}

export type AlertaLinha = "ok" | "baixa" | "prejuizo";

/** Margem estimada de uma linha (sobre a venda) comparada com a margem pretendida; só para a tela. */
export function analiseLinha(db: DB, l: Orcamento["linhas"][number], forma?: Parameters<typeof subtotal>[2]) {
  const venda = subtotal(db, l, forma);
  const custo = round2((l.congelado?.custo ?? custoLinha(db, l)) * (l.quant || 0));
  const terceiro = ehTerceiro(db, l);
  const t = regraTerceiro(db);
  const ded = terceiro ? t.nota + t.comissao : percentualImposto(db) + percentualCustoFixo(db) + percentualVariaveis(db)
    + Math.max(0, db.empresa.comissao ?? 0) / 100 + taxaCredito(db, forma) / 100;
  const lucro = round2(venda - custo - venda * ded);
  const margem = venda > 0 ? round2(lucro / venda * 100) : null;
  const m = terceiro ? t.margem * 100 : Math.max(0, db.empresa.margem);
  // No acréscimo sobre custo, as deduções reduzem também a margem líquida esperada.
  const referencia = round2(terceiro || !db.empresa.margemSobreVenda ? m / (100 + m) * (1 - ded) * 100 : m);
  const alerta: AlertaLinha = venda <= 0 ? "ok" : lucro < 0 ? "prejuizo" : (margem ?? 0) < referencia - 1 ? "baixa" : "ok";
  return { venda, custo, deducoes: round2(venda * ded), lucro, margem, referencia, alerta };
}
