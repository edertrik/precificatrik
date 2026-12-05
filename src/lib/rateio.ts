import { receitasDoMes } from "./financeiro";
import { despesasFixasMensais, ehTerceiro, percentualCustoFixo, round2, subtotal, type DB } from "./store";

/** Simulação mensal: nenhum valor é salvo nos orçamentos nem altera o preço sugerido. */
export function compararRateios(db: DB, mes: string) {
  const fixo = db.empresa.custoFixoAutomatico ? despesasFixasMensais(db) : Math.max(0, db.empresa.custoFixoMensal || 0);
  const pAtual = percentualCustoFixo(db);
  const pedidos = receitasDoMes(db.orcamentos, mes).map((o) => {
    const proprias = o.linhas.filter((l) => !ehTerceiro(db, l));
    const vendaPropria = round2(proprias.reduce((s, l) => s + subtotal(db, l, o.pagamento?.forma), 0));
    const pontos = round2(proprias.reduce((s, l) => {
      const produto = db.produtos.find((p) => p.id === l.produtoId);
      return s + Math.max(0.1, produto?.pontosProducao ?? 1) * Math.max(1, l.quant || 0);
    }, 0));
    return { o, vendaPropria, pontos };
  }).filter((p) => p.vendaPropria > 0);
  const totalPontos = round2(pedidos.reduce((s, p) => s + p.pontos, 0));
  const porPedido = pedidos.length ? round2(fixo / pedidos.length) : 0;
  const porOrcamento = pedidos.map((p) => ({
    id: p.o.id,
    numero: p.o.numero,
    atual: round2(p.vendaPropria * pAtual),
    porPedido,
    porPontos: totalPontos > 0 ? round2(fixo * p.pontos / totalPontos) : 0,
  }));
  return {
    mes, fixo, pAtual, quantidadePedidos: pedidos.length, porPedido,
    totalAtual: round2(porOrcamento.reduce((s, p) => s + p.atual, 0)),
    totalPorPedido: round2(porOrcamento.reduce((s, p) => s + p.porPedido, 0)),
    totalPorPontos: round2(porOrcamento.reduce((s, p) => s + p.porPontos, 0)),
    porOrcamento,
  };
}
