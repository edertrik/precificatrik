import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Badge, PageHeader, Search, match } from "@/components/kit";
import { brl, dataBR, totalOrc, update, useDB } from "@/lib/store";

export const Route = createFileRoute("/pedidos")({
  head: () => ({
    meta: [
      { title: "Pedidos aprovados — Gestão Gráfica" },
      { name: "description", content: "Pedidos aprovados em contas a receber até a confirmação do pagamento." },
      { property: "og:title", content: "Pedidos aprovados — Gestão Gráfica" },
      { property: "og:description", content: "Contas a receber da gráfica." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Pedidos,
});

function Pedidos() {
  const db = useDB();
  const [q, setQ] = useState("");
  const [f, setF] = useState("abertos");
  const nome = (id: string) => db.pessoas.find((p) => p.id === id)?.nome ?? "—";
  const lista = db.orcamentos.filter((o) => o.status === "aprovado" && (f === "todos" || (f === "pagos" ? o.pago : !o.pago)) && match(q, o.numero, nome(o.clienteId)));
  const confirmar = (id: string) => {
    update((d) => ({ ...d, orcamentos: d.orcamentos.map((o) => (o.id === id ? { ...o, pago: true, dataPagamento: new Date().toISOString().slice(0, 10) } : o)) }));
    toast.success("Pagamento confirmado — lançado no financeiro");
  };
  return (
    <div>
      <PageHeader title="Pedidos aprovados" sub="Contas a receber: entram no financeiro após confirmar o pagamento" />
      <div className="card-glow p-4">
        <div className="mb-3 flex flex-wrap gap-2">
          <Search value={q} onChange={setQ} placeholder="Buscar pedido ou cliente" />
          <select className="field w-auto" value={f} onChange={(e) => setF(e.target.value)}><option value="abertos">A receber</option><option value="pagos">Pagos</option><option value="todos">Todos</option></select>
        </div>
        <table className="tbl">
          <thead><tr><th>Pedido</th><th>Cliente</th><th>Aprovado em</th><th>Situação</th><th className="text-right">Valor</th><th /></tr></thead>
          <tbody>
            {lista.map((o) => (
              <tr key={o.id}>
                <td><Link to="/orcamentos/$id" params={{ id: o.id }} className="font-semibold text-primary">#{o.numero}</Link></td>
                <td>{nome(o.clienteId)}</td><td>{dataBR(o.data)}</td>
                <td>{o.pago ? <Badge tone="success">Pago {dataBR(o.dataPagamento)}</Badge> : <Badge tone="warning">A receber</Badge>}</td>
                <td className="text-right font-semibold">{brl(totalOrc(db, o))}</td>
                <td className="text-right">{!o.pago && <button className="btn btn-primary py-1 text-xs" onClick={() => confirmar(o.id)}>Confirmar pagamento</button>}</td>
              </tr>
            ))}
            {!lista.length && <tr><td colSpan={6} className="text-center text-muted-foreground">Nenhum pedido.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
