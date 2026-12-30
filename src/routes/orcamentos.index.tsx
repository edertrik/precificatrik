import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { revogarOrcamento } from "@/lib/orcamento-online.functions";
import { Plus, Trash2 } from "lucide-react";
import { Badge, PageHeader, Search, match } from "@/components/kit";
import { Th, useOrdem } from "@/components/ordenar";
import { EtapasPedido, etapaAtual } from "@/components/etapas-pedido";
import { camposBuscaPessoa, brl, dataBR, totalOrc, update, useDB } from "@/lib/store";

export const Route = createFileRoute("/orcamentos/")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Orçamentos — Gestão Gráfica" },
      { name: "description", content: "Crie e acompanhe orçamentos de comunicação visual." },
      { property: "og:title", content: "Orçamentos — Gestão Gráfica" },
      { property: "og:description", content: "Gerador de orçamentos para gráfica rápida." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Lista,
});

const FILTROS: { k: string; label: string; etapas: number[] }[] = [
  { k: "todos", label: "Todos", etapas: [] },
  { k: "rascunho", label: "Salvo", etapas: [0] },
  { k: "enviado", label: "Aguardando", etapas: [1] },
  { k: "aprovado", label: "Aprovado", etapas: [2] },
  { k: "producao", label: "Em produção", etapas: [3] },
  { k: "pronto", label: "Aguardando retirada", etapas: [4] },
  { k: "entregue", label: "Entregue", etapas: [5, 6] },
  { k: "recusado", label: "Recusado", etapas: [] },
];

function Lista() {
  const db = useDB();
  const [q, setQ] = useState("");
  const [st, setSt] = useState("todos");
  const revogar = useServerFn(revogarOrcamento);
  const [excluindo, setExcluindo] = useState<string | null>(null);
  const excluir = async (o: (typeof db.orcamentos)[number]) => {
    if (excluindo || !confirm(o.linkToken ? "Excluir orçamento e desativar o link enviado ao cliente?" : "Excluir orçamento?")) return;
    setExcluindo(o.id);
    try {
      if (o.linkToken) {
        if (!o.linkChave) { toast.error("Este orçamento antigo não tem a chave necessária para desativar o link. Ele não foi excluído."); return; }
        await revogar({ data: { token: o.linkToken, chave: o.linkChave } });
      }
      update((d) => ({ ...d, orcamentos: d.orcamentos.filter((x) => x.id !== o.id) }));
      toast.success("Orçamento excluído");
    } catch { toast.error("Não foi possível excluir o orçamento com segurança. Tente novamente."); }
    finally { setExcluindo(null); }
  };
  const nome = (id: string) => db.pessoas.find((p) => p.id === id)?.nome ?? "—";
  const ord = useOrdem<"numero" | "cliente" | "data" | "status" | "pagamento" | "total">("numero");
  const pagto = (o: (typeof db.orcamentos)[number]) =>
    o.status !== "aprovado" ? "" : o.pago ? "Pago" : o.pagamento?.forma?.startsWith("Boleto") ? "Boleto" : "Em aberto";
  const lista = ord.ordenar(
    db.orcamentos.filter((o) => (st === "todos" || (st === "recusado" ? o.status === "recusado" : o.status !== "recusado" && FILTROS.find((f) => f.k === st)?.etapas.includes(etapaAtual(o)))) && match(q, o.numero, ...camposBuscaPessoa(db.pessoas.find((p) => p.id === o.clienteId)))),
    (o, k) => (k === "numero" ? o.numero : k === "cliente" ? nome(o.clienteId) : k === "data" ? o.data : k === "status" ? etapaAtual(o) : k === "pagamento" ? pagto(o) : totalOrc(db, o)),
  );
  return (
    <div>
      <PageHeader title="Orçamentos" sub={`${db.orcamentos.length} orçamentos`}>
        <Link to="/orcamentos/$id" params={{ id: "novo" }} className="btn btn-primary"><Plus size={16} />Novo orçamento</Link>
      </PageHeader>
      <div className="card-glow p-4">
        <div className="mb-3 flex flex-wrap gap-2">
          <Search value={q} onChange={setQ} placeholder="Buscar número ou cliente" />
          <div className="flex flex-wrap gap-1" role="group" aria-label="Filtrar por status">
            {FILTROS.map((f) => <button key={f.k} type="button" aria-pressed={st === f.k} onClick={() => setSt(f.k)} className={`btn px-3 ${st === f.k ? "btn-primary" : "btn-ghost border"}`}>{f.label}</button>)}
          </div>
        </div>
        <table className="tbl">
          <thead><tr><Th k="numero" o={ord}>Nº</Th><Th k="cliente" o={ord}>Cliente</Th><Th k="data" o={ord}>Data</Th><Th k="status" o={ord}>Status</Th><Th k="pagamento" o={ord}>Pagamento</Th><Th k="total" o={ord} right>Total</Th><th /></tr></thead>
          <tbody>
            {lista.map((o) => (
              <tr key={o.id}>
                <td><Link to="/orcamentos/$id" params={{ id: o.id }} className="font-semibold text-primary">#{o.numero}</Link></td>
                <td><Link to="/orcamentos/$id" params={{ id: o.id }} className="font-semibold text-primary hover:underline">{nome(o.clienteId)}</Link></td><td>{dataBR(o.data)}</td>
                <td><EtapasPedido o={o} /></td>
                <td>{pagto(o) ? <Badge tone={pagto(o) === "Pago" ? "success" : pagto(o) === "Boleto" ? "primary" : "warning"}>{pagto(o) === "Pago" && o.dataPagamento ? `Pago ${dataBR(o.dataPagamento)}` : pagto(o)}</Badge> : <span className="text-muted-foreground">—</span>}</td>
                <td className="text-right font-semibold">{brl(totalOrc(db, o))}</td>
                <td className="text-right"><button className="btn btn-danger px-2" aria-label="Excluir" disabled={excluindo !== null} onClick={() => void excluir(o)}><Trash2 size={14} /></button></td>
              </tr>
            ))}
            {!lista.length && <tr><td colSpan={7} className="text-center text-muted-foreground">Nenhum orçamento.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
