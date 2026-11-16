import { createFileRoute } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, PageHeader } from "@/components/kit";
import { brl, despesasFixasMensais, ETAPAS, update, useDB } from "@/lib/store";

export const Route = createFileRoute("/custos-processo")({
  head: () => ({ meta: [
    { title: "Custos por processo — Gestão Gráfica" },
    { name: "description", content: "Tempo e custo de mão de obra de corte, impressão e acabamento em cada processo." },
    { property: "og:title", content: "Custos por processo — Gestão Gráfica" },
    { property: "og:description", content: "Mão de obra por etapa entrando no preço dos itens." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: CustosProcesso,
});

const FOLHA = /sal[aá]rio|folha|fgts|13/i;

function CustosProcesso() {
  const db = useDB();
  const hora = db.empresa.valorHora ?? 15;
  const fixas = db.contas.filter((c) => c.centro === "fixa");
  const setTempo = (pid: string, etapa: string, v: number) => update((d) => ({ ...d, processos: d.processos.map((p) => p.id === pid ? { ...p, tempos: { ...p.tempos, [etapa]: Math.max(0, v) } } : p) }));
  return <div>
    <PageHeader title="Custos por processo" sub="Mão de obra de cada etapa entra no preço dos itens">
      <Field label="Valor da hora (R$)"><input className="field" type="number" min={0} step="0.01" value={hora} onChange={(e) => update((d) => ({ ...d, empresa: { ...d.empresa, valorHora: Math.max(0, +e.target.value) } }))} /></Field>
    </PageHeader>
    <div className="card-glow mb-8 overflow-x-auto p-4"><table className="tbl"><thead><tr><th>Processo</th><th>Unidade</th>{ETAPAS.map((e) => <th key={e.id}>{e.nome} (min)</th>)}<th>Mão de obra / unidade</th></tr></thead><tbody>
      {db.processos.map((p) => { const min = ETAPAS.reduce((s, e) => s + (p.tempos?.[e.id] ?? 0), 0);
        return <tr key={p.id}><td>{p.nome}</td><td>{p.unidade === "m2" ? "por m²" : "por peça"}</td>
          {ETAPAS.map((e) => <td key={e.id}><input aria-label={`${e.nome} de ${p.nome}`} className="field w-24" type="number" min={0} step="1" value={p.tempos?.[e.id] ?? 0} onChange={(x) => setTempo(p.id, e.id, +x.target.value)} /></td>)}
          <td className="font-semibold">{brl(min / 60 * hora)}</td></tr>; })}
    </tbody></table></div>
    <section className="card-glow p-4">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">Evitar cobrança dupla</h2>
        <Button variant="outline" onClick={() => { update((d) => ({ ...d, contas: d.contas.map((c) => c.centro === "fixa" && FOLHA.test(c.descricao) ? { ...c, apropriada: true } : c) })); toast.success("Folha retirada do rateio fixo"); }}>Marcar folha de pagamento</Button></div>
      <p className="mb-3 text-sm text-muted-foreground">Marque as despesas fixas já cobradas pela mão de obra acima. Elas saem do rateio fixo. Rateio fixo atual: <strong>{brl(despesasFixasMensais(db))}</strong>/mês.</p>
      {!fixas.length && <p className="text-sm text-muted-foreground">Nenhuma despesa fixa cadastrada.</p>}
      <div className="grid gap-1 sm:grid-cols-2">{fixas.map((c) => <label key={c.id} className="flex items-center gap-2 text-sm"><input type="checkbox" checked={!!c.apropriada} onChange={(e) => update((d) => ({ ...d, contas: d.contas.map((x) => x.id === c.id ? { ...x, apropriada: e.target.checked } : x) }))} />{c.descricao} · {brl(c.valorMensal ?? 0)}</label>)}</div>
    </section>
  </div>;
}
