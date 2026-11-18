import { createFileRoute, Link } from "@tanstack/react-router";
import { ClipboardList, CheckCircle2, Receipt, Target } from "lucide-react";
import { PageHeader } from "@/components/kit";
import { SaudeFinanceira } from "@/components/saude-financeira";
import { DiagnosticoMarkup } from "@/components/diagnostico-markup";
import { brl, dataBR, totalOrc, useDB } from "@/lib/store";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Painel — Gestão Gráfica" },
      { name: "description", content: "Resumo de pedidos, contas a pagar e ponto de equilíbrio da gráfica." },
      { property: "og:title", content: "Painel — Gestão Gráfica" },
      { property: "og:description", content: "Resumo de pedidos, contas a pagar e ponto de equilíbrio." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Painel,
});

function Painel() {
  const db = useDB();
  const aprovados = db.orcamentos.filter((o) => o.status === "aprovado");
  const abertos = aprovados.filter((o) => !o.pago);
  const pagos = aprovados.filter((o) => o.pago);
  const tAbertos = abertos.reduce((s, o) => s + totalOrc(db, o), 0);
  const tPagos = pagos.reduce((s, o) => s + totalOrc(db, o), 0);
  const parcelasAbertas = db.contas.flatMap((c) => c.parcelas.filter((p) => !p.paga).map((p) => ({ ...p, desc: c.descricao })));
  const tPagar = parcelasAbertas.reduce((s, p) => s + p.valor, 0);
  const m = db.empresa.margem;
  const mc = m / (100 + m);
  const equilibrio = mc > 0 ? db.empresa.custoFixoMensal / mc : 0;
  const mes = new Date().toISOString().slice(0, 7);
  const recebidoMes = pagos.filter((o) => o.dataPagamento?.startsWith(mes)).reduce((s, o) => s + totalOrc(db, o), 0);
  const pct = equilibrio ? Math.min(100, (recebidoMes / equilibrio) * 100) : 0;

  const movs = [
    ...pagos.map((o) => ({ data: o.dataPagamento ?? o.data, desc: `Pedido #${o.numero} recebido`, valor: totalOrc(db, o) })),
    ...db.contas.flatMap((c) => c.parcelas.filter((p) => p.paga).map((p) => ({ data: p.vencimento, desc: `Pago: ${c.descricao}`, valor: -p.valor }))),
  ].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 8);

  const cards = [
    { label: "Pedidos em aberto", valor: brl(tAbertos), sub: `${abertos.length} pedidos`, icon: ClipboardList },
    { label: "Pedidos pagos", valor: brl(tPagos), sub: `${pagos.length} pedidos`, icon: CheckCircle2 },
    { label: "Contas a pagar", valor: brl(tPagar), sub: `${parcelasAbertas.length} parcelas`, icon: Receipt },
    { label: "Ponto de equilíbrio", valor: brl(equilibrio), sub: `${pct.toFixed(0)}% atingido no mês`, icon: Target },
  ];

  return (
    <div>
      <PageHeader title={`Olá, ${db.empresa.nome}`} sub="Resumo do seu negócio">
        <Link to="/orcamentos/$id" params={{ id: "novo" }} className="btn btn-primary">Novo orçamento</Link>
      </PageHeader>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((c) => (
          <div key={c.label} className="card-glow p-5">
            <div className="flex items-center justify-between text-muted-foreground">
              <span className="text-sm font-medium">{c.label}</span><c.icon size={18} className="text-primary" />
            </div>
            <div className="mt-2 font-display text-2xl font-bold">{c.valor}</div>
            <div className="text-xs text-muted-foreground">{c.sub}</div>
          </div>
        ))}
      </div>
      <div className="mt-6 grid gap-4 lg:grid-cols-3">
        <div className="card-glow p-5 lg:col-span-2">
          <h2 className="mb-3 font-semibold">Últimas movimentações</h2>
          <table className="tbl"><tbody>
            {movs.map((mv, i) => (
              <tr key={i}><td className="w-28 text-muted-foreground">{dataBR(mv.data)}</td><td>{mv.desc}</td>
                <td className={`text-right font-semibold ${mv.valor < 0 ? "text-destructive" : "text-success"}`}>{brl(mv.valor)}</td></tr>
            ))}
            {!movs.length && <tr><td className="text-muted-foreground">Nenhuma movimentação ainda.</td></tr>}
          </tbody></table>
        </div>
        <div className="card-glow p-5">
          <h2 className="mb-1 font-semibold">Meta do mês</h2>
          <p className="text-xs text-muted-foreground">Recebido {brl(recebidoMes)} de {brl(equilibrio)}</p>
          <div className="mt-3 h-3 overflow-hidden rounded-full bg-muted"><div className="hero-bg h-full" style={{ width: `${pct}%` }} /></div>
          <p className="mt-3 text-xs text-muted-foreground">Calculado com custo fixo mensal e margem definidos em Configurações.</p>
        </div>
      </div>
      <div className="mt-10 border-t pt-6"><DiagnosticoMarkup /></div>
      <div className="mt-6"><SaudeFinanceira /></div>
    </div>
  );
}
