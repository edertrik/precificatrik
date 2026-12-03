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
