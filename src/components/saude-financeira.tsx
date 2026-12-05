import { Fragment, useEffect, useState } from "react";
import { AlertTriangle, Thermometer } from "lucide-react";
import { Field, PageHeader } from "@/components/kit";
import { brl, recalcularCustoPedido, update, useDB } from "@/lib/store";
import { alertasMensais, custoPorPedido, custosDoMes, pedidosCustoAcimaDoPreco, saudeFinanceira, termometroMargem } from "@/lib/custos-mensais";

export function SaudeFinanceira() {
  const db = useDB();
  const [mes, setMes] = useState("2026-01");
  useEffect(() => { setMes(new Date().toISOString().slice(0, 7)); }, []);
  const custo = custosDoMes(db, mes);
  const s = saudeFinanceira(custo);
  const termometro = termometroMargem(s.margem);
  const suspeitos = pedidosCustoAcimaDoPreco(db, mes);
  const porPedido = custoPorPedido(db, mes);
  const [ano, m] = mes.split("-");
  const nomeMes = new Date(Number(ano), Number(m) - 1, 1).toLocaleDateString("pt-BR", { month: "long", year: "numeric" });
  const pct = s.pontoEquilibrio !== null && s.pontoEquilibrio > 0 ? Math.min(100, (s.faturamento / s.pontoEquilibrio) * 100) : s.faturamento > 0 ? 100 : 0;
  const card = (label: string, valor: string, tom = "", detalhe?: string) => <div className="card-glow p-4"><p className="text-sm text-muted-foreground">{label}</p><p className={`text-2xl font-semibold ${tom}`}>{valor}</p>{detalhe && <p className="mt-1 text-xs text-muted-foreground">{detalhe}</p>}</div>;
  const tomTermometro = termometro.faixa === "prejuizo" ? "text-destructive" : termometro.faixa === "lucro" ? "text-success" : "text-warning";
  const corMarcador = termometro.faixa === "prejuizo" ? "bg-destructive" : termometro.faixa === "lucro" ? "bg-success" : "bg-warning";
  const mensagem = s.margem === null ? "Aprove pedidos para o termômetro começar a medir a margem."
    : s.falta !== null && s.falta > 0 ? `Faltam ${brl(s.falta)} em vendas, mantendo a mesma relação entre vendas e custos, para atingir o ponto de equilíbrio.`
    : s.lucro < 0 ? "Com a relação atual entre vendas e custos, não há ponto de equilíbrio possível: revise preços e despesas."
    : s.falta !== null && s.falta < 0 ? `O ponto de equilíbrio foi superado em ${brl(Math.abs(s.falta))}. A margem atual é ${s.margem.toLocaleString("pt-BR")}%.`
    : "O equilíbrio foi alcançado; a partir de 1% de margem o termômetro fica verde.";
  return <div>
    <PageHeader title="Saúde financeira" sub="Calculada com os pedidos aprovados e as contas do mês">
      <Field label="Mês"><input className="field" type="month" value={mes} onChange={(e) => { if (/^\d{4}-(0[1-9]|1[0-2])$/.test(e.target.value)) setMes(e.target.value); }} /></Field>
    </PageHeader>
    <section className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {card("Faturamento", brl(s.faturamento))}
      {card("Despesas fixas", brl(s.fixos))}
      {card("Despesas variáveis", brl(s.variaveis))}
      {card("Despesas totais", brl(s.despesasTotais), "", `Fixas + variáveis · pagas ${brl(s.contasPagas)} · em aberto ${brl(s.contasAbertas)}`)}
      {card("Custo dos itens dos pedidos", brl(s.custoDireto), s.custoDireto > s.faturamento ? "text-destructive" : "", "Materiais, processos e acabamentos dos pedidos aprovados")}
      {card("Impostos sobre as vendas", brl(s.impostos))}
      {card("Margem real", s.margem === null ? "—" : `${s.margem.toLocaleString("pt-BR")}%`, s.lucro < 0 ? "text-destructive" : "text-success")}
      {card("Falta para o ponto de equilíbrio", s.falta === null ? "—" : brl(s.falta), s.falta !== null && s.falta > 0 ? "text-destructive" : "text-success", s.falta !== null && s.falta < 0 ? "Valor negativo: equilíbrio já superado" : undefined)}
    </section>
    <section aria-label="Termômetro da margem real" className="card-glow mb-6 p-5">
      <div className="mb-6 flex items-start gap-3">
        <span className={`grid size-11 shrink-0 place-items-center rounded-xl bg-secondary ${tomTermometro}`}><Thermometer size={22} /></span>
        <div>
          <h3 className={`font-semibold ${tomTermometro}`}>{termometro.titulo}</h3>
          <p className="mt-1 text-sm text-muted-foreground">Margem real de <strong className="text-foreground">{nomeMes}</strong>: <strong className={tomTermometro}>{s.margem === null ? "—" : `${s.margem.toLocaleString("pt-BR")}%`}</strong>{s.lucro !== 0 && <> · {s.lucro > 0 ? "lucro" : "prejuízo"} de {brl(Math.abs(s.lucro))}</>}</p>
        </div>
      </div>
      <div className="mx-3 pt-2">
        <div role="meter" aria-label="Margem real no termômetro" aria-valuemin={-20} aria-valuemax={40} aria-valuenow={s.margem ?? -20} aria-valuetext={termometro.titulo} className="relative h-4 rounded-full bg-gradient-to-r from-destructive via-warning to-success">
          <span className={`absolute top-1/2 size-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-card ${corMarcador} shadow-md`} style={{ left: `${termometro.posicao}%` }} />
        </div>
        <div className="mt-2 flex justify-between gap-2 text-[11px] text-muted-foreground"><span>−20% ou menos</span><span>0% · equilíbrio</span><span>+40% ou mais</span></div>
      </div>
      <p className="mt-4 text-sm">{mensagem}</p>
      <p className="mt-2 text-xs text-muted-foreground">Conta usada: {brl(s.faturamento)} em vendas − {brl(s.custoDireto)} de custo dos itens − {brl(s.fixos)} de fixos − {brl(s.variaveis)} de variáveis − {brl(s.impostos)} de impostos = {brl(s.lucro)}.</p>
    </section>
    <section className="card-glow mb-6 p-4">
      <p className="mb-2 text-sm">Ponto de equilíbrio de <strong>{nomeMes}</strong>: <strong>{s.pontoEquilibrio === null ? "—" : brl(s.pontoEquilibrio)}</strong></p>
      <div className="h-3 overflow-hidden rounded-full bg-muted"><div className={`h-full ${s.falta ? "bg-destructive" : "bg-primary"}`} style={{ width: `${pct}%` }} /></div>
      <p className="mt-2 text-xs text-muted-foreground">{pct.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}% do ponto de equilíbrio alcançado</p>
      <p className="mt-1 text-xs text-muted-foreground">Calculado com os orçamentos aprovados do mês e as despesas registradas no Financeiro.</p>
    </section>
    {suspeitos.length > 0 && <div role="alert" className="mb-4 rounded-md border border-destructive bg-destructive/10 p-3 text-sm text-destructive"><p className="flex items-start gap-2 font-medium"><AlertTriangle size={16} className="mt-0.5 shrink-0" />Pedidos com custo dos itens maior que o preço de venda — confira os cadastros desses pedidos:</p>
      <ul className="mt-2 list-disc pl-8">{suspeitos.map((p) => <li key={p.id}>Pedido {p.numero}: custo {brl(p.custo)} · venda {brl(p.total)}</li>)}</ul></div>}
    {porPedido.length > 0 && <section aria-label="Custo dos itens por pedido" className="card-glow mb-6 p-4">
      <h3 className="mb-1 font-semibold">Custo dos itens por pedido</h3>
      <p className="mb-3 text-xs text-muted-foreground">Do mais caro para o mais barato. "Custo pelos cadastros de hoje" mostra quanto daria com os preços atuais dos itens.</p>
      <div className="overflow-x-auto"><table className="w-full text-sm">
        <thead><tr className="text-left text-muted-foreground"><th className="py-1 pr-3">Pedido / item</th><th className="py-1 pr-3 text-right">Qtd.</th><th className="py-1 pr-3 text-right">Venda</th><th className="py-1 pr-3 text-right">Custo guardado</th><th className="py-1 pr-3 text-right">Custo pelos cadastros de hoje</th><th /></tr></thead>
        <tbody>{porPedido.map((p) => <Fragment key={p.id}>
          <tr className={`border-t font-medium ${p.custo > p.total ? "text-destructive" : ""}`}>
            <td className="py-2 pr-3">Pedido {p.numero}</td><td /><td className="py-2 pr-3 text-right">{brl(p.total)}</td><td className="py-2 pr-3 text-right">{brl(p.custo)}</td><td className="py-2 pr-3 text-right">{brl(p.custoAtual)}</td>
            <td className="py-2 text-right">{Math.abs(p.custoAtual - p.custo) >= 0.01 && <button type="button" className="btn btn-ghost text-xs" onClick={() => { if (confirm(`Atualizar o custo do pedido ${p.numero} de ${brl(p.custo)} para ${brl(p.custoAtual)}? O preço de venda não muda.`)) update((d) => recalcularCustoPedido(d, p.id)); }}>Atualizar custo</button>}</td>
          </tr>
          {p.linhas.map((l) => <tr key={l.id} className="text-muted-foreground"><td className="py-1 pl-4 pr-3">{l.nome}</td><td className="py-1 pr-3 text-right">{l.quant}</td><td /><td className="py-1 pr-3 text-right">{brl(l.custo)}</td><td className="py-1 pr-3 text-right">{brl(l.custoAtual)}</td><td /></tr>)}
        </Fragment>)}</tbody>
      </table></div>
    </section>}
    {s.faturamento <= 0 && <p className="text-sm text-muted-foreground">Nenhum pedido aprovado neste mês: o faturamento vem dos orçamentos aprovados.</p>}
    {alertasMensais(custo).map((a) => <p key={a.tipo} role="alert" className="mb-2 flex items-start gap-2 rounded-md border border-destructive bg-destructive/10 p-3 text-sm text-destructive"><AlertTriangle size={16} className="mt-0.5 shrink-0" />{a.mensagem}</p>)}
  </div>;
}
