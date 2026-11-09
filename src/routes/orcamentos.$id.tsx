import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ImagePlus, Trash2, Plus, Printer, CheckCircle2, MessageCircle, Save } from "lucide-react";
import { toast } from "sonner";
import { Field, PageHeader } from "@/components/kit";
import { brl, dataBR, precoUnit, subtotal, uid, update, useDB, type LinhaOrc, type Orcamento } from "@/lib/store";

export const Route = createFileRoute("/orcamentos/$id")({
  head: () => ({
    meta: [
      { title: "Orçamento — Gestão Gráfica" },
      { name: "description", content: "Editor de orçamento com produto, material, processo e acabamento." },
      { property: "og:title", content: "Editor de orçamento" },
      { property: "og:description", content: "Monte orçamentos linha a linha." },
    ],
  }),
  component: Editor,
});

const novaLinha = (): LinhaOrc => ({ id: uid(), quant: 1, produtoId: "", materialId: "", processoId: "", acabamentoIds: [], altura: 1, largura: 1 });

function Editor() {
  const { id } = Route.useParams();
  const db = useDB();
  const nav = useNavigate();
  const [orc, setOrc] = useState<Orcamento | null>(null);

  useEffect(() => {
    if (orc) return;
    const ex = db.orcamentos.find((o) => o.id === id);
    if (ex) setOrc(structuredClone(ex));
    else if (id === "novo") {
      const numero = Math.max(0, ...db.orcamentos.map((o) => o.numero)) + 1;
      setOrc({ id: uid(), numero, clienteId: "", data: new Date().toISOString().slice(0, 10), status: "rascunho", linhas: [novaLinha()], pago: false });
    }
  }, [db, id, orc]);

  if (!orc) return <p className="text-muted-foreground">Carregando...</p>;

  const setLinha = (lid: string, patch: Partial<LinhaOrc>) =>
    setOrc({ ...orc, linhas: orc.linhas.map((l) => (l.id === lid ? { ...l, ...patch } : l)) });
  const total = orc.linhas.reduce((s, l) => s + subtotal(db, l), 0);
  const cliente = db.pessoas.find((p) => p.id === orc.clienteId);

  const salvar = (status = orc.status) => {
    if (!orc.clienteId) { toast.error("Selecione o cliente"); return false; }
    const o = { ...orc, status };
    update((d) => ({ ...d, orcamentos: d.orcamentos.some((x) => x.id === o.id) ? d.orcamentos.map((x) => (x.id === o.id ? o : x)) : [...d.orcamentos, o] }));
    setOrc(o);
    if (id === "novo") nav({ to: "/orcamentos/$id", params: { id: o.id }, replace: true });
    return true;
  };

  const whatsapp = () => {
    if (!salvar(orc.status === "rascunho" ? "enviado" : orc.status)) return;
    const txt = `*${db.empresa.nome}* - Orçamento #${orc.numero}\n` + orc.linhas.map((l, i) =>
      `${i + 1}. ${l.quant}x ${nomeDe(db.produtos, l.produtoId)} ${nomeDe(db.materiais, l.materialId)} ${l.altura}x${l.largura}m - ${brl(subtotal(db, l))}`).join("\n") + `\n*Total: ${brl(total)}*`;
    const tel = (cliente?.telefone ?? "").replace(/\D/g, "");
    window.open(`https://wa.me/${tel ? "55" + tel : ""}?text=${encodeURIComponent(txt)}`, "_blank");
  };

  return (
    <div>
      <PageHeader title={`Orçamento #${orc.numero}`} sub={`Status: ${orc.status}`}>
        <button className="btn btn-ghost" onClick={() => salvar() && toast.success("Orçamento salvo")}><Save size={16} />Salvar</button>
        <button className="btn btn-ghost" onClick={whatsapp}><MessageCircle size={16} />WhatsApp</button>
        <button className="btn btn-ghost" onClick={() => window.print()}><Printer size={16} />PDF</button>
        {orc.status !== "aprovado" && <button className="btn btn-primary" onClick={() => salvar("aprovado") && toast.success("Aprovado! Virou pedido em contas a receber")}><CheckCircle2 size={16} />Aprovar</button>}
      </PageHeader>

      {/* Cabeçalho para impressão */}
      <div className="mb-6 hidden items-center gap-4 border-b pb-4 print:flex">
        {db.empresa.logo && <img src={db.empresa.logo} alt="Logo" className="h-16 object-contain" />}
        <div className="text-sm">
          <div className="text-lg font-bold">{db.empresa.nome}</div>
          <div>{db.empresa.cnpj} · {db.empresa.telefone} · {db.empresa.email}</div><div>{db.empresa.endereco}</div>
        </div>
        <div className="ml-auto text-right text-sm"><div className="font-bold">Orçamento #{orc.numero}</div><div>{dataBR(orc.data)}</div></div>
      </div>

      <div className="card-glow mb-4 grid gap-3 p-4 sm:grid-cols-3">
        <Field label="Cliente" className="sm:col-span-2">
          <select className="field" value={orc.clienteId} onChange={(e) => setOrc({ ...orc, clienteId: e.target.value })}>
            <option value="">Selecione...</option>
            {db.pessoas.filter((p) => p.tipo === "cliente").map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
        </Field>
        <Field label="Data"><input type="date" className="field" value={orc.data} onChange={(e) => setOrc({ ...orc, data: e.target.value })} /></Field>
      </div>

      <div className="card-glow overflow-x-auto p-4">
        <table className="w-full min-w-[1100px] text-sm">
          <thead>
            <tr className="text-left text-xs font-semibold text-muted-foreground">
              <th className="p-1">Item</th><th className="p-1">Quant.</th><th className="p-1">Produto</th><th className="p-1">Material</th>
              <th className="p-1">Processo</th><th className="p-1">Acabamento</th><th className="p-1">Altura</th><th /><th className="p-1">Largura</th>
              <th className="p-1 text-right">Preço Unit.</th><th className="p-1 text-right">Sub Total</th><th className="no-print" />
            </tr>
          </thead>
          <tbody>
            {orc.linhas.map((l, i) => {
              const mats = db.materiais.filter((m) => !l.produtoId || m.produtos.includes(l.produtoId));
              const acabs = db.acabamentos.filter((a) => !l.materialId || a.materiais.includes(l.materialId));
              return (
                <tr key={l.id} className="align-top">
                  <td className="p-1 pt-3 text-center text-muted-foreground">{i + 1}</td>
                  <td className="w-16 p-1"><input className="field" type="number" min={1} value={l.quant} onChange={(e) => setLinha(l.id, { quant: +e.target.value })} /></td>
                  <td className="p-1"><select aria-label="Produto" className="field" value={l.produtoId} onChange={(e) => setLinha(l.id, { produtoId: e.target.value, materialId: "", acabamentoIds: [] })}>
                    <option value="">—</option>{db.produtos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></td>
                  <td className="p-1"><select aria-label="Material" className="field" value={l.materialId} onChange={(e) => setLinha(l.id, { materialId: e.target.value, acabamentoIds: [] })}>
                    <option value="">—</option>{mats.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></td>
                  <td className="p-1"><select aria-label="Processo" className="field" value={l.processoId} onChange={(e) => setLinha(l.id, { processoId: e.target.value })}>
                    <option value="">—</option>{db.processos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></td>
                  <td className="w-48 p-1"><Acabs opts={acabs} value={l.acabamentoIds} onChange={(v) => setLinha(l.id, { acabamentoIds: v })} /></td>
                  <td className="w-20 p-1"><input aria-label="Altura" className="field text-center" type="number" step="0.01" value={l.altura} onChange={(e) => setLinha(l.id, { altura: +e.target.value })} /></td>
                  <td className="pt-3 text-muted-foreground">x</td>
                  <td className="w-20 p-1"><input aria-label="Largura" className="field text-center" type="number" step="0.01" value={l.largura} onChange={(e) => setLinha(l.id, { largura: +e.target.value })} /></td>
                  <td className="p-1 pt-3 text-right">{brl(precoUnit(db, l))}</td>
                  <td className="p-1 pt-3 text-right font-semibold">{brl(subtotal(db, l))}</td>
                  <td className="no-print whitespace-nowrap p-1">
                    <LayoutBtn value={l.layout} onChange={(v) => setLinha(l.id, { layout: v })} />
                    <button className="btn btn-danger px-2" aria-label="Excluir linha" onClick={() => setOrc({ ...orc, linhas: orc.linhas.filter((x) => x.id !== l.id) })}><Trash2 size={18} /></button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="mt-4 flex items-center justify-between">
          <button className="btn btn-ghost no-print" onClick={() => setOrc({ ...orc, linhas: [...orc.linhas, novaLinha()] })}><Plus size={16} />Adicionar linha</button>
          <div className="text-right"><div className="text-xs text-muted-foreground">Total</div><div className="font-display text-2xl font-bold text-primary">{brl(total)}</div></div>
        </div>
        {orc.linhas.some((l) => l.layout) && (
          <div className="mt-4 flex flex-wrap gap-3">
            {orc.linhas.map((l, i) => l.layout && <figure key={l.id} className="text-xs"><img src={l.layout} alt={`Layout item ${i + 1}`} className="h-24 rounded border object-contain" /><figcaption>Item {i + 1}</figcaption></figure>)}
          </div>
        )}
      </div>
    </div>
  );
}

const nomeDe = (arr: { id: string; nome: string }[], id: string) => arr.find((x) => x.id === id)?.nome ?? "";

function Acabs({ opts, value, onChange }: { opts: { id: string; nome: string }[]; value: string[]; onChange: (v: string[]) => void }) {
  const [open, setOpen] = useState(false);
  const sel = opts.filter((o) => value.includes(o.id));
  return (
    <div className="relative">
      <button type="button" className="field min-h-[38px] text-left" onClick={() => setOpen(!open)}>
        {sel.length === 0 ? <span className="text-muted-foreground">—</span> : sel.length === 1 ? sel[0]?.nome : sel.map((s, i) => <div key={s.id}>{i + 1}- {s.nome}</div>)}
      </button>
      {open && (
        <div className="absolute z-20 mt-1 max-h-56 w-56 overflow-y-auto rounded-md border bg-popover p-2 shadow-lg">
          {opts.map((o) => (
            <label key={o.id} className="flex items-center gap-2 rounded px-1 py-1 hover:bg-muted">
              <input type="checkbox" checked={value.includes(o.id)} onChange={(e) => onChange(e.target.checked ? [...value, o.id] : value.filter((x) => x !== o.id))} />{o.nome}
            </label>
          ))}
          {!opts.length && <p className="text-xs text-muted-foreground">Escolha o material primeiro</p>}
          <button className="btn btn-ghost mt-1 w-full py-1 text-xs" onClick={() => setOpen(false)}>OK</button>
        </div>
      )}
    </div>
  );
}

function LayoutBtn({ value, onChange }: { value?: string | undefined; onChange: (v: string) => void }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <button className={`btn px-2 ${value ? "text-primary" : "btn-ghost"}`} aria-label="Adicionar layout" onClick={() => ref.current?.click()}><ImagePlus size={18} /></button>
      <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => {
        const f = e.target.files?.[0]; if (!f) return;
        if (f.size > 1.5e6) { toast.error("Imagem muito grande (máx. 1,5 MB)"); return; }
        const r = new FileReader(); r.onload = () => onChange(String(r.result)); r.readAsDataURL(f);
      }} />
    </>
  );
}
