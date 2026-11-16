import { custoLinha, percentualCustoFixo, percentualVariaveis, round2, totalItens, totalOrc, type DB, type Orcamento } from "./store";

/** Lucro estimado de um orçamento: total menos custos diretos, impostos, rateio fixo, taxa de pagamento e comissão. */
export function rentabilidadeOrc(db: DB, o: Orcamento) {
  const total = totalOrc(db, o);
  const itens = totalItens(db, o);
  const custoDireto = round2(o.linhas.reduce((s, l) => s + custoLinha(db, l) * (l.quant || 0), 0));
  const entrega = o.entrega?.valor || 0;
  const criacao = o.criacao || 0;
  const pctImp = db.impostos.reduce((s, i) => s + i.percentual, 0) / 100;
  const impostos = round2(itens * pctImp);
  const custoFixo = round2(itens * percentualCustoFixo(db));
  const forma = o.pagamento?.forma;
  const taxaPct = forma ? Math.max(0, db.empresa.taxasPagamento?.[forma] ?? 0) : 0;
  const taxaPagamento = round2(total * taxaPct / 100);
  const comissao = round2(total * Math.max(0, db.empresa.comissao ?? 0) / 100);
  const despesasVariaveis = round2(itens * percentualVariaveis(db));
  const lucro = round2(total - entrega - criacao - custoDireto - impostos - custoFixo - taxaPagamento - comissao - despesasVariaveis);
  return { total, custoDireto, entrega, criacao, impostos, custoFixo, taxaPagamento, taxaPct, comissao, despesasVariaveis, lucro, margem: total > 0 ? round2(lucro / total * 100) : null };
}
