import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Badge, Field, Modal, PageHeader, Search, match } from "@/components/kit";
import { brl, dataBR, gerarParcelas, totalOrc, uid, update, useDB } from "@/lib/store";

export const Route = createFileRoute("/financeiro")({
  head: () => ({
    meta: [
      { title: "Financeiro — Gestão Gráfica" },
      { name: "description", content: "Pedidos pagos e contas a pagar com parcelamento." },
      { property: "og:title", content: "Financeiro — Gestão Gráfica" },
      { property: "og:description", content: "Recebimentos e contas a pagar parceladas." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Financeiro,
});

function Financeiro() {
  const db = useDB();
  const [q, setQ] = useState("");
  const [nova, setNova] = useState(false);
  const [form, setForm] = useState({ descricao: "", fornecedorId: "", total: 0, parcelas: 1, primeiro: new Date().toISOString().slice(0, 10), intervalo: 30 });
  const nome = (id: string) => db.pessoas.find((p) => p.id === id)?.nome ?? "";
  const pagos = db.orcamentos.filter((o) => o.status === "aprovado" && o.pago && match(q, o.numero, nome(o.clienteId)));
  const contas = db.contas.filter((c) => match(q, c.descricao, nome(c.fornecedorId)));
  const prev = form.total > 0 && form.parcelas > 0 ? gerarParcelas(form.total, form.parcelas, form.primeiro, form.intervalo) : [];

  const salvar = () => {
    if (!form.descricao || form.total <= 0) { toast.error("Preencha descrição e valor"); return; }
    update((d) => ({ ...d, contas: [...d.contas, { id: uid(), descricao: form.descricao, fornecedorId: form.fornecedorId, parcelas: prev }] }));
    setNova(false);
    toast.success("Conta lançada");
  };
  const togglePaga = (cid: string, i: number) =>
    update((d) => ({ ...d, contas: d.contas.map((c) => (c.id === cid ? { ...c, parcelas: c.parcelas.map((p, j) => (j === i ? { ...p, paga: !p.paga } : p)) } : c)) }));
  const hoje = new Date().toISOString().slice(0, 10);

  return (
    <div>
      <PageHeader title="Financeiro" sub="Recebimentos confirmados e contas a pagar">
        <Search value={q} onChange={setQ} />
        <button className="btn btn-primary" onClick={() => setNova(true)}><Plus size={16} />Lançar conta</button>
      </PageHeader>
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="card-glow p-4">
          <h2 className="mb-2 font-semibold">Pedidos pagos</h2>
          <table className="tbl"><tbody>
            {pagos.map((o) => <tr key={o.id}><td>{dataBR(o.dataPagamento)}</td><td>#{o.numero} · {nome(o.clienteId)}</td><td className="text-right font-semibold text-success">{brl(totalOrc(db, o))}</td></tr>)}
            {!pagos.length && <tr><td className="text-muted-foreground">Nenhum recebimento.</td></tr>}
          </tbody></table>
        </div>
        <div className="card-glow p-4">
          <h2 className="mb-2 font-semibold">Contas a pagar</h2>
          {contas.map((c) => (
            <div key={c.id} className="mb-3 rounded-lg border p-3">
              <div className="mb-1 flex items-center justify-between">
                <div><span className="font-semibold">{c.descricao}</span> <span className="text-xs text-muted-foreground">{nome(c.fornecedorId)}</span></div>
                <button className="btn btn-danger px-2" aria-label="Excluir conta" onClick={() => confirm("Excluir conta?") && update((d) => ({ ...d, contas: d.contas.filter((x) => x.id !== c.id) }))}><Trash2 size={14} /></button>
              </div>
              <table className="tbl"><tbody>
                {c.parcelas.map((p, i) => (
                  <tr key={i}>
                    <td className="w-12">{i + 1}/{c.parcelas.length}</td><td>{dataBR(p.vencimento)}</td><td>{brl(p.valor)}</td>
                    <td>{p.paga ? <Badge tone="success">Paga</Badge> : p.vencimento < hoje ? <Badge tone="danger">Vencida</Badge> : <Badge>Aberta</Badge>}</td>
                    <td className="text-right"><button className="btn btn-ghost py-1 text-xs" onClick={() => togglePaga(c.id, i)}>{p.paga ? "Desfazer" : "Pagar"}</button></td>
                  </tr>
                ))}
              </tbody></table>
            </div>
          ))}
        </div>
      </div>

      <Modal open={nova} onClose={() => setNova(false)} title="Lançar conta a pagar">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Descrição" className="col-span-2"><input className="field" value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} /></Field>
          <Field label="Fornecedor" className="col-span-2"><select className="field" value={form.fornecedorId} onChange={(e) => setForm({ ...form, fornecedorId: e.target.value })}>
            <option value="">—</option>{db.pessoas.filter((p) => p.tipo === "fornecedor").map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Field>
          <Field label="Valor total (R$)"><input className="field" type="number" step="0.01" value={form.total} onChange={(e) => setForm({ ...form, total: +e.target.value })} /></Field>
          <Field label="Parcelas"><input className="field" type="number" min={1} max={48} value={form.parcelas} onChange={(e) => setForm({ ...form, parcelas: Math.max(1, +e.target.value) })} /></Field>
          <Field label="1º vencimento"><input className="field" type="date" value={form.primeiro} onChange={(e) => setForm({ ...form, primeiro: e.target.value })} /></Field>
          <Field label="Intervalo (dias)"><input className="field" type="number" value={form.intervalo} onChange={(e) => setForm({ ...form, intervalo: +e.target.value })} /></Field>
          {prev.length > 0 && <div className="col-span-2 text-xs text-muted-foreground">{prev.map((p, i) => <div key={i}>{i + 1}ª — {dataBR(p.vencimento)} — {brl(p.valor)}</div>)}</div>}
          <div className="col-span-2 flex justify-end"><button className="btn btn-primary" onClick={salvar}>Salvar</button></div>
        </div>
      </Modal>
    </div>
  );
}
