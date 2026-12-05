import { useEffect, useState } from "react";
import { brl, useDB } from "@/lib/store";
import { compararRateios } from "@/lib/rateio";

export function ComparativoRateio() {
  const db = useDB();
  const [mes, setMes] = useState("2026-01");
  useEffect(() => { setMes(new Date().toISOString().slice(0, 7)); }, []);
  const r = compararRateios(db, mes);
  const card = (titulo: string, valor: number, detalhe: string) => <div className="rounded-lg border bg-background p-3"><p className="text-xs font-semibold text-muted-foreground">{titulo}</p><p className="mt-1 text-lg font-semibold">{brl(valor)}</p><p className="mt-1 text-xs text-muted-foreground">{detalhe}</p></div>;
  return <section aria-label="Comparativo de rateio" className="rounded-lg border p-4">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div><h3 className="font-semibold">Comparativo de rateio</h3><p className="mt-1 text-xs text-muted-foreground">Somente simulação com pedidos próprios aprovados. Nada aqui muda seus preços.</p></div>
      <label className="text-xs">Mês<input aria-label="Mês do comparativo de rateio" className="field mt-1" type="month" value={mes} onChange={(e) => { if (e.target.value) setMes(e.target.value); }} /></label>
    </div>
    {r.quantidadePedidos === 0 ? <p className="mt-4 text-sm text-muted-foreground">Não há pedidos próprios aprovados neste mês para comparar.</p> : <>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {card("Atual · percentual sobre vendas", r.totalAtual, `${(r.pAtual * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}% sobre as vendas próprias do mês.`)}
        {card("Por pedido", r.totalPorPedido, `${brl(r.porPedido)} para cada um dos ${r.quantidadePedidos} pedidos.`)}
        {card("Por pontos de produção", r.totalPorPontos, "Produtos com mais pontos recebem uma parte maior das despesas.")}
      </div>
      <details className="mt-4"><summary className="cursor-pointer text-sm font-semibold text-primary">Ver a simulação por pedido</summary><div className="mt-2 overflow-x-auto"><table className="tbl"><thead><tr><th>Pedido</th><th>Atual</th><th>Por pedido</th><th>Por pontos</th></tr></thead><tbody>{r.porOrcamento.map((p) => <tr key={p.id}><td>#{p.numero}</td><td>{brl(p.atual)}</td><td>{brl(p.porPedido)}</td><td>{brl(p.porPontos)}</td></tr>)}</tbody></table></div></details>
    </>}
  </section>;
}
