import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Field, PageHeader } from "@/components/kit";
import { brl, useDB } from "@/lib/store";
import { alertasMensais, novoCustoMensal, saudeFinanceira } from "@/lib/custos-mensais";

export const Route = createFileRoute("/saude-financeira")({
  head: () => ({ meta: [
    { title: "Saúde financeira — Gestão Gráfica" },
    { name: "description", content: "Faturamento, custos fixos, margem e quanto falta para o ponto de equilíbrio do mês." },
    { property: "og:title", content: "Saúde financeira — Gestão Gráfica" },
    { property: "og:description", content: "Resumo da saúde financeira mensal da gráfica." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: Saude,
});

function Saude() {
  const db = useDB();
  const [mes, setMes] = useState(new Date().toISOString().slice(0, 7));
  const custo = db.custosMensais?.find((c) => c.mes === mes) ?? novoCustoMensal(db, mes);
  const s = saudeFinanceira(custo);
  const pct = s.pontoEquilibrio ? Math.min(100, (s.faturamento / s.pontoEquilibrio) * 100) : s.faturamento > 0 ? 100 : 0;
  const card = (label: string, valor: string, tom = "") => <div className="card-glow p-4"><p className="text-sm text-muted-foreground">{label}</p><p className={`text-2xl font-semibold ${tom}`}>{valor}</p></div>;
  return <div>
    <PageHeader title="Saúde financeira" sub="Com base nos valores lançados em Custos mensais">
      <Field label="Mês"><input className="field" type="month" value={mes} onChange={(e) => { if (/^\d{4}-(0[1-9]|1[0-2])$/.test(e.target.value)) setMes(e.target.value); }} /></Field>
    </PageHeader>
    <section className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {card("Faturamento", brl(s.faturamento))}
      {card("Custos fixos", brl(s.fixos))}
      {card("Margem real", s.margem === null ? "—" : `${s.margem.toLocaleString("pt-BR")}%`, s.lucro < 0 ? "text-destructive" : "text-success")}
      {card("Falta para o ponto de equilíbrio", s.falta === null ? "—" : s.falta === 0 ? "Atingido" : brl(s.falta), s.falta ? "text-destructive" : "text-success")}
    </section>
    <section className="card-glow mb-6 p-4">
      <p className="mb-2 text-sm">Ponto de equilíbrio: <strong>{s.pontoEquilibrio === null ? "—" : brl(s.pontoEquilibrio)}</strong></p>
      <div className="h-3 overflow-hidden rounded-full bg-muted"><div className={`h-full ${s.falta ? "bg-destructive" : "bg-primary"}`} style={{ width: `${pct}%` }} /></div>
      <p className="mt-2 text-xs text-muted-foreground">{pct.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}% do ponto de equilíbrio alcançado</p>
    </section>
    {s.faturamento <= 0 && <p className="text-sm text-muted-foreground">Lance o faturamento deste mês em Custos mensais para ver o resultado.</p>}
    {alertasMensais(custo).map((a) => <p key={a.tipo} role="alert" className="mb-2 flex items-start gap-2 rounded-md border border-destructive bg-destructive/10 p-3 text-sm text-destructive"><AlertTriangle size={16} className="mt-0.5 shrink-0" />{a.mensagem}</p>)}
  </div>;
}
