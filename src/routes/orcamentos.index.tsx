import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Badge, PageHeader, Search, match } from "@/components/kit";
import { brl, dataBR, totalOrc, update, useDB } from "@/lib/store";

export const Route = createFileRoute("/orcamentos/")({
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

function Lista() {
  const db = useDB();
  const [q, setQ] = useState("");
  const [st, setSt] = useState("todos");
  const nome = (id: string) => db.pessoas.find((p) => p.id === id)?.nome ?? "—";
  const lista = db.orcamentos
    .filter((o) => (st === "todos" || o.status === st) && match(q, o.numero, nome(o.clienteId)))
    .sort((a, b) => b.numero - a.numero);
  return (
    <div>
      <PageHeader title="Orçamentos" sub={`${db.orcamentos.length} orçamentos`}>
        <Link to="/orcamentos/$id" params={{ id: "novo" }} className="btn btn-primary"><Plus size={16} />Novo orçamento</Link>
      </PageHeader>
      <div className="card-glow p-4">
        <div className="mb-3 flex flex-wrap gap-2">
          <Search value={q} onChange={setQ} placeholder="Buscar número ou cliente" />
          <select className="field w-auto" value={st} onChange={(e) => setSt(e.target.value)}>
            <option value="todos">Todos</option><option value="rascunho">Rascunho</option><option value="enviado">Enviado</option><option value="aprovado">Aprovado</option><option value="recusado">Recusado</option>
          </select>
        </div>
        <table className="tbl">
          <thead><tr><th>Nº</th><th>Cliente</th><th>Data</th><th>Status</th><th className="text-right">Total</th><th /></tr></thead>
          <tbody>
            {lista.map((o) => (
              <tr key={o.id}>
                <td><Link to="/orcamentos/$id" params={{ id: o.id }} className="font-semibold text-primary">#{o.numero}</Link></td>
                <td>{nome(o.clienteId)}</td><td>{dataBR(o.data)}</td>
                <td><Badge tone={o.status === "aprovado" ? "success" : o.status === "enviado" ? "primary" : o.status === "recusado" ? "danger" : "muted"}>{o.status}</Badge></td>
                <td className="text-right font-semibold">{brl(totalOrc(db, o))}</td>
                <td className="text-right"><button className="btn btn-danger px-2" aria-label="Excluir" onClick={() => confirm("Excluir orçamento?") && update((d) => ({ ...d, orcamentos: d.orcamentos.filter((x) => x.id !== o.id) }))}><Trash2 size={14} /></button></td>
              </tr>
            ))}
            {!lista.length && <tr><td colSpan={6} className="text-center text-muted-foreground">Nenhum orçamento.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
