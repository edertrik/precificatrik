import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Badge, PageHeader, Search, match } from "@/components/kit";
import { Th, useOrdem } from "@/components/ordenar";
import { EtapasPedido, etapaAtual } from "@/components/etapas-pedido";
import { receberPedido } from "@/lib/financeiro";
import { camposBuscaPessoa, brl, dataBR, totalOrc, update, useDB } from "@/lib/store";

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
  const ord = useOrdem<"numero" | "cliente" | "data" | "situacao" | "etapa" | "valor">("data");
  const lista = ord.ordenar(
    db.orcamentos.filter((o) => o.status === "aprovado" && (f === "todos" || (f === "pagos" ? o.pago : !o.pago)) && match(q, o.numero, ...camposBuscaPessoa(db.pessoas.find((p) => p.id === o.clienteId)))),
    (o, k) => (k === "numero" ? o.numero : k === "cliente" ? nome(o.clienteId) : k === "data" ? o.data : k === "etapa" ? etapaAtual(o) : k === "situacao" ? (o.pago ? 1 : 0) : totalOrc(db, o)),
  );
  const confirmar = (id: string) => {
    const hoje = new Date();
    const data = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;
    update((d) => receberPedido(d, id, data));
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
          <thead><tr><Th k="numero" o={ord}>Pedido</Th><Th k="cliente" o={ord}>Cliente</Th><Th k="data" o={ord}>Aprovado em</Th><Th k="etapa" o={ord}>Andamento</Th><Th k="situacao" o={ord}>Pagamento</Th><Th k="valor" o={ord} right>Valor</Th><th /></tr></thead>
          <tbody>
            {lista.map((o) => (
              <tr key={o.id}>
                <td><Link to="/orcamentos/$id" params={{ id: o.id }} className="font-semibold text-primary">#{o.numero}</Link></td>
                <td>{nome(o.clienteId)}</td><td>{dataBR(o.data)}</td>
                <td><EtapasPedido o={o} /></td><td>{o.pago ? <Badge tone="success">Pago {dataBR(o.dataPagamento)}</Badge> : <Badge tone="warning">A receber</Badge>}</td>
                <td className="text-right font-semibold">{brl(totalOrc(db, o))}</td>
                <td className="text-right">{!o.pago && <button className="btn btn-primary py-1 text-xs" onClick={() => confirmar(o.id)}>Confirmar pagamento</button>}</td>
              </tr>
            ))}
            {!lista.length && <tr><td colSpan={7} className="text-center text-muted-foreground">Nenhum pedido.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
