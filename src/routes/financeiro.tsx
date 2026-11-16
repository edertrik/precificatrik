import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, Trash2, ListRestart } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, Field, Modal, PageHeader, Search, match } from "@/components/kit";
import { CustosMensais } from "@/components/custos-mensais";
import { aplicarModeloDespesasFixas } from "@/lib/modelo-despesas-fixas";
import { brl, dataBR, despesasFixasMensais, gerarParcelas, totalOrc, uid, update, useDB, type CentroDespesa } from "@/lib/store";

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
  const novoForm = () => ({ descricao: "", fornecedorId: "", centro: "variavel" as CentroDespesa, valorMensal: 0, total: 0, parcelas: 1, primeiro: new Date().toISOString().slice(0, 10), intervalo: 30 });
  const [form, setForm] = useState(novoForm);
  const nome = (id: string) => db.pessoas.find((p) => p.id === id)?.nome ?? "";
  const pagos = db.orcamentos.filter((o) => o.status === "aprovado" && o.pago && match(q, o.numero, nome(o.clienteId)));
  const contas = db.contas.filter((c) => match(q, c.descricao, nome(c.fornecedorId)));
  const prev = form.total > 0 && form.parcelas > 0 && form.primeiro ? gerarParcelas(form.total, form.parcelas, form.primeiro, form.intervalo) : [];

  const salvar = () => {
    if (!form.descricao.trim() || !Number.isFinite(form.total) || form.total <= 0 || !form.primeiro || form.intervalo < 1 || form.parcelas < 1 || form.parcelas > 48) { toast.error("Preencha descrição, valor e vencimentos válidos"); return; }
    if (form.centro === "fixa" && (!Number.isFinite(form.valorMensal) || form.valorMensal <= 0)) { toast.error("Informe o valor mensal da despesa fixa"); return; }
    update((d) => ({ ...d, empresa: { ...d.empresa, custoFixoAutomatico: form.centro === "fixa" || (d.empresa.custoFixoAutomatico ?? false) }, contas: [...d.contas, { id: uid(), descricao: form.descricao.trim(), fornecedorId: form.fornecedorId, centro: form.centro, valorMensal: form.centro === "fixa" ? form.valorMensal : 0, parcelas: prev }] }));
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
        <Button variant="outline" onClick={() => {
          if (!confirm("Aplicar as 26 despesas do modelo (R$ 21.734,44/mês)? Os valores mensais de despesas com o mesmo nome serão atualizados. Outras despesas, parcelas e meses lançados serão preservados.")) return;
          update(aplicarModeloDespesasFixas);
          toast.success("Modelo de despesas fixas aplicado");
        }}><ListRestart size={16} />Aplicar modelo de despesas fixas</Button>
        <Button className="btn btn-primary" onClick={() => { setForm(novoForm()); setNova(true); }}><Plus size={16} />Lançar despesa</Button>
      </PageHeader>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="min-w-0 p-4">
          <h2 className="mb-2 font-semibold">Pedidos pagos</h2>
          <table className="tbl"><tbody>
            {pagos.map((o) => <tr key={o.id}><td>{dataBR(o.dataPagamento)}</td><td>#{o.numero} · {nome(o.clienteId)}</td><td className="text-right font-semibold text-success">{brl(totalOrc(db, o))}</td></tr>)}
            {!pagos.length && <tr><td className="text-muted-foreground">Nenhum recebimento.</td></tr>}
          </tbody></table>
        </section>
        <section className="min-w-0 p-4">
          {(["fixa", "variavel"] as const).map((centro) => <section key={centro} className="mb-8">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-semibold">{centro === "fixa" ? "Despesas fixas" : "Despesas variáveis"}</h2>
            <span className="text-sm text-muted-foreground">{centro === "fixa" ? `${brl(despesasFixasMensais(db))}/mês` : `${brl(db.contas.filter((c) => (c.centro ?? "variavel") === centro).flatMap((c) => c.parcelas).filter((p) => !p.paga).reduce((s, p) => s + p.valor, 0))} em aberto`}</span>
          </div>
          {!contas.some((c) => (c.centro ?? "variavel") === centro) && <p className="text-sm text-muted-foreground">Nenhuma despesa.</p>}
          {contas.filter((c) => (c.centro ?? "variavel") === centro).map((c) => (
            <div key={c.id} className="mb-3 rounded-lg border p-3">
              <div className="mb-1 flex items-center justify-between">
                <div><span className="font-semibold">{c.descricao}</span> <span className="text-xs text-muted-foreground">{nome(c.fornecedorId)}</span></div>
                 <Button className="btn btn-danger px-2" aria-label="Excluir conta" onClick={() => confirm("Excluir conta?") && update((d) => ({ ...d, contas: d.contas.filter((x) => x.id !== c.id) }))}><Trash2 size={14} /></Button>
              </div>
               <div className="mb-3 grid gap-2 sm:grid-cols-2">
                 <Field label={`Tipo de despesa · ${c.descricao}`}><select className="field" value={c.centro ?? "variavel"} onChange={(e) => {
                   const novoCentro = e.target.value as CentroDespesa;
                   update((d) => ({ ...d, empresa: { ...d.empresa, custoFixoAutomatico: novoCentro === "fixa" || (d.empresa.custoFixoAutomatico ?? false) }, contas: d.contas.map((x) => x.id === c.id ? { ...x, centro: novoCentro, valorMensal: x.valorMensal ?? x.parcelas[0]?.valor ?? 0 } : x) }));
                 }}><option value="fixa">Despesa fixa</option><option value="variavel">Despesa variável</option></select></Field>
                 {centro === "fixa" && <Field label={`Valor mensal (R$) · ${c.descricao}`}><input className="field" type="number" min={0} step="0.01" value={c.valorMensal ?? 0} onChange={(e) => update((d) => ({ ...d, contas: d.contas.map((x) => x.id === c.id ? { ...x, valorMensal: Math.max(0, +e.target.value) } : x) }))} /></Field>}
               </div>
               <div className="overflow-x-auto"><table className="tbl"><tbody>
                {c.parcelas.map((p, i) => (
                  <tr key={i}>
                    <td className="w-12">{i + 1}/{c.parcelas.length}</td><td>{dataBR(p.vencimento)}</td><td>{brl(p.valor)}</td>
                    <td>{p.paga ? <Badge tone="success">Paga</Badge> : p.vencimento < hoje ? <Badge tone="danger">Vencida</Badge> : <Badge>Aberta</Badge>}</td>
                     <td className="text-right"><Button className="btn btn-ghost py-1 text-xs" onClick={() => togglePaga(c.id, i)}>{p.paga ? "Desfazer" : "Pagar"}</Button></td>
                  </tr>
                ))}
               </tbody></table></div>
            </div>
          ))}</section>)}
        </section>
      </div>

      <Modal open={nova} onClose={() => setNova(false)} title="Lançar despesa">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Descrição" className="col-span-2"><input className="field" value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} /></Field>
           <Field label="Tipo de despesa" className="col-span-2"><select className="field" value={form.centro} onChange={(e) => setForm({ ...form, centro: e.target.value as CentroDespesa })}><option value="fixa">Despesa fixa</option><option value="variavel">Despesa variável</option></select></Field>
           {form.centro === "fixa" && <Field label="Valor mensal recorrente (R$)" className="col-span-2"><input className="field" type="number" min={0} step="0.01" value={form.valorMensal} onChange={(e) => setForm({ ...form, valorMensal: +e.target.value })} /></Field>}
          <Field label="Fornecedor" className="col-span-2"><select className="field" value={form.fornecedorId} onChange={(e) => setForm({ ...form, fornecedorId: e.target.value })}>
            <option value="">—</option>{db.pessoas.filter((p) => p.tipo === "fornecedor").map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Field>
          <Field label="Valor total (R$)"><input className="field" type="number" step="0.01" value={form.total} onChange={(e) => setForm({ ...form, total: +e.target.value })} /></Field>
           <Field label="Parcelas"><input className="field" type="number" min={1} max={48} value={form.parcelas} onChange={(e) => setForm({ ...form, parcelas: Math.min(48, Math.max(1, Math.trunc(+e.target.value))) })} /></Field>
          <Field label="1º vencimento"><input className="field" type="date" value={form.primeiro} onChange={(e) => setForm({ ...form, primeiro: e.target.value })} /></Field>
          <Field label="Intervalo (dias)"><input className="field" type="number" value={form.intervalo} onChange={(e) => setForm({ ...form, intervalo: +e.target.value })} /></Field>
          {prev.length > 0 && <div className="col-span-2 text-xs text-muted-foreground">{prev.map((p, i) => <div key={i}>{i + 1}ª — {dataBR(p.vencimento)} — {brl(p.valor)}</div>)}</div>}
           <div className="col-span-2 flex justify-end"><Button className="btn btn-primary" onClick={salvar}>Salvar</Button></div>
        </div>
      </Modal>
      <div id="custos-reais" className="mt-10 border-t pt-6"><CustosMensais /></div>
    </div>
  );
}
