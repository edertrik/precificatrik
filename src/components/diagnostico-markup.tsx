import { AlertTriangle } from "lucide-react";
import { brl, useDB } from "@/lib/store";
import { diagnosticoMarkup } from "@/lib/diagnostico-markup";

const pct = (n: number) => `${(n * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;

export function DiagnosticoMarkup({ mostrarFaturamentoMinimo = true }: { mostrarFaturamentoMinimo?: boolean }) {
  const db = useDB();
  const d = diagnosticoMarkup(db);
  const cor = d.semPrevisao ? "border-border bg-muted/30" : d.status === "Saudável" ? "border-primary/40 bg-primary/5" : d.status === "Apertado" ? "border-accent bg-accent/40" : "border-destructive/50 bg-destructive/10";
  return (
    <section aria-label="Diagnóstico do preço" className={`rounded-lg border p-4 ${cor}`}>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-semibold">Diagnóstico do preço: <span className={d.semPrevisao ? "text-muted-foreground" : d.status === "Saudável" ? "text-primary" : d.status === "Apertado" ? "" : "text-destructive"}>{d.status}</span></h3>
        <span className="text-sm">Multiplicador: <b>{d.multiplicador ? `${d.multiplicador.toLocaleString("pt-BR")}x` : "—"}</b></span>
      </div>
      {d.semPrevisao ? <p role="alert" className="mt-1 text-sm">Faturamento previsto mensal a confirmar em Configurações. Sem ele, não é possível avaliar o rateio das despesas fixas.</p> : <p className="mt-1 text-sm">Sobra da venda para cobrir o custo direto: <b>{pct(Math.max(0, d.sobra))}</b>{d.multiplicador && <> — cada R$ 100 de custo vira {brl(100 * d.multiplicador)}</>}.</p>}
      <p className="mt-1 text-xs text-muted-foreground">Despesa fixa {d.semPrevisao ? "a confirmar" : pct(d.pFixo)} + impostos {pct(d.pImp)} + despesas variáveis e comissão {pct(d.pVar)} + margem {pct(d.pMargem)} da venda. Taxa do cartão de crédito entra só quando escolhida no orçamento.</p>
      {mostrarFaturamentoMinimo && <p className="mt-2 text-sm">Faturamento mínimo para essa margem: <b>{d.faturamentoMinimo ? `${brl(d.faturamentoMinimo)}/mês` : "impossível com impostos + margem atuais"}</b></p>}
      {d.duplicadas.length > 0 && (
        <div role="alert" className="mt-3 flex gap-2 rounded-md border border-destructive/50 bg-background p-2 text-sm">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" />
          <span>Fora do rateio para não cobrar em dobro: {d.duplicadas.map((c) => `${c.descricao} (${brl(c.valor)})`).join(", ")} estão nas despesas fixas, mas o sistema não as soma no custo fixo porque o imposto e a taxa de cartão já entram no preço como percentual.</span>
        </div>
      )}
    </section>
  );
}
