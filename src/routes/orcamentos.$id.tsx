import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ImagePlus, Trash2, Plus, Printer, CheckCircle2, MessageCircle, Save, Sparkles, Link2 } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { companyDetails } from "@/lib/company";
import { gerarDescricao, compartilharOrcamento, verOrcamento } from "@/lib/orcamento-online.functions";
import { toast } from "sonner";
import { Field, PageHeader } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { QuotePrint } from "@/components/quote-print";
import { brl, dataBR, precoUnit, subtotal, uid, update, useDB, type LinhaOrc, type Orcamento } from "@/lib/store";

export const Route = createFileRoute("/orcamentos/$id")({
  head: () => ({
    meta: [
      { title: "Orçamento — Gestão Gráfica" },
      { name: "description", content: "Editor de orçamento com produto, material, processo e acabamento." },
      { property: "og:title", content: "Editor de orçamento — Gestão Gráfica" },
      { property: "og:description", content: "Monte orçamentos linha a linha." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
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

  const ver = useServerFn(verOrcamento);
  const gerar = useServerFn(gerarDescricao);
  const compartilhar = useServerFn(compartilharOrcamento);
  const [rascunhoIA, setRascunhoIA] = useState("");
  const [gerando, setGerando] = useState(false);
  const token = orc?.linkToken;
  const decidido = !!orc?.decisao;
  useEffect(() => {
    if (!token || decidido) return;
    ver({ data: { token } }).then((r) => {
      if (!r?.decisao || !r.decididoEm) return;
      const decisao = { status: r.decisao, em: r.decididoEm, nome: r.nome ?? "", comentario: r.comentario ?? undefined };
      setOrc((o) => (o ? { ...o, status: r.decisao!, decisao } : o));
      update((d) => ({ ...d, orcamentos: d.orcamentos.map((x) => (x.linkToken === token ? { ...x, status: r.decisao!, decisao } : x)) }));
      toast.info(`Cliente ${r.decisao === "aprovado" ? "aprovou" : "recusou"} o orçamento`);
    }).catch(() => undefined);
  }, [token, decidido, ver]);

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

  const descreverItens = () => orc.linhas.map((l) => `${l.quant}x ${[nomeDe(db.produtos, l.produtoId), nomeDe(db.materiais, l.materialId), nomeDe(db.processos, l.processoId), ...l.acabamentoIds.map((a) => nomeDe(db.acabamentos, a))].filter(Boolean).join(", ")} ${l.altura}x${l.largura}m`).join("; ");

  const gerarIA = async () => {
    if (rascunhoIA.trim().length < 3) { toast.error("Descreva o serviço em poucas palavras"); return; }
    setGerando(true);
    try {
      const r = await gerar({ data: { texto: rascunhoIA, contexto: descreverItens().slice(0, 2000) } });
      if (r.ok) { setOrc((o) => (o ? { ...o, descricao: r.texto } : o)); toast.success("Descrição gerada — revise e salve"); }
      else toast.error(r.error);
    } catch { toast.error("Não foi possível gerar a descrição agora."); }
    finally { setGerando(false); }
  };

  const linkCliente = async () => {
    if (!salvar(orc.status === "rascunho" ? "enviado" : orc.status)) return;
    const e = companyDetails(db.empresa);
    const snapshot = {
      numero: orc.numero, data: dataBR(orc.data), cliente: cliente?.nome ?? "", descricao: orc.descricao ?? "", total: Math.round(total * 100) / 100,
      empresa: { nome: e.nome, logo: e.logo, linhas: [e.nomeFantasia, ...e.registros, e.endereco, e.contatos].filter(Boolean) },
      linhas: orc.linhas.map((l) => ({ quant: l.quant, unitario: precoUnit(db, l), subtotal: subtotal(db, l), dimensoes: `${l.altura} × ${l.largura} m`,
        descricao: [nomeDe(db.produtos, l.produtoId), nomeDe(db.materiais, l.materialId), nomeDe(db.processos, l.processoId), ...l.acabamentoIds.map((a) => nomeDe(db.acabamentos, a))].filter(Boolean).join(" · ") })),
    };
    try {
      const r = await compartilhar({ data: { token: orc.linkToken, snapshot } });
      const o = { ...orc, status: orc.status === "rascunho" ? ("enviado" as const) : orc.status, linkToken: r.token };
      update((d) => ({ ...d, orcamentos: d.orcamentos.map((x) => (x.id === o.id ? o : x)) }));
      setOrc(o);
      const url = `${window.location.origin}/aprovar/${r.token}`;
      await navigator.clipboard.writeText(url).catch(() => undefined);
      toast.success("Link copiado! Envie ao cliente para aprovar online.");
    } catch { toast.error("Não foi possível gerar o link."); }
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
        <button className="btn btn-ghost" onClick={linkCliente}><Link2 size={16} />Link de aprovação</button>
        <button className="btn btn-ghost" onClick={whatsapp}><MessageCircle size={16} />WhatsApp</button>
        <Button variant="secondary" onClick={async () => {
          if (!salvar()) return;
          await Promise.all(Array.from(document.querySelectorAll<HTMLImageElement>(".quote-print img")).map((img) => img.decode().catch(() => undefined)));
          window.print();
        }}><Printer size={16} />PDF</Button>
        {orc.status !== "aprovado" && !orc.decisao && <button className="btn btn-primary" onClick={() => salvar("aprovado") && toast.success("Aprovado! Virou pedido em contas a receber")}><CheckCircle2 size={16} />Aprovar</button>}
      </PageHeader>

      <QuotePrint db={db} orc={orc} />

      {orc.decisao && <div className={`card-glow no-print mb-4 p-4 ${orc.decisao.status === "aprovado" ? "border-primary" : "border-destructive"}`}>
        <strong>{orc.decisao.status === "aprovado" ? "Aprovado" : "Recusado"} pelo cliente</strong> em {new Date(orc.decisao.em).toLocaleString("pt-BR")} por {orc.decisao.nome}
        {orc.decisao.comentario && <p className="mt-1 text-sm text-muted-foreground">“{orc.decisao.comentario}”</p>}
      </div>}
      {orc.linkToken && !orc.decisao && <p className="no-print mb-4 text-sm text-muted-foreground">Link de aprovação: <a className="underline" href={`/aprovar/${orc.linkToken}`} target="_blank" rel="noreferrer">/aprovar/{orc.linkToken.slice(0, 8)}…</a> — aguardando resposta do cliente.</p>}

      <div className="card-glow no-print mb-4 grid gap-3 p-4">
        <Field label="Descreva o serviço com suas palavras">
          <textarea className="field min-h-[70px]" placeholder="Ex.: adesivo para vitrine da padaria, instalação no sábado, cores da marca" value={rascunhoIA} onChange={(e) => setRascunhoIA(e.target.value)} />
        </Field>
        <div><Button variant="secondary" disabled={gerando} onClick={gerarIA}><Sparkles size={16} />{gerando ? "Gerando..." : "Gerar descrição com IA"}</Button></div>
        <Field label="Descrição que vai no orçamento">
          <textarea className="field min-h-[110px]" value={orc.descricao ?? ""} onChange={(e) => setOrc({ ...orc, descricao: e.target.value })} />
        </Field>
      </div>

      <div className="card-glow no-print mb-4 grid gap-3 p-4 sm:grid-cols-3">
        <Field label="Cliente" className="sm:col-span-2">
          <select className="field" value={orc.clienteId} onChange={(e) => setOrc({ ...orc, clienteId: e.target.value })}>
            <option value="">Selecione...</option>
            {db.pessoas.filter((p) => p.tipo === "cliente").map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
        </Field>
        <Field label="Data"><input type="date" className="field" value={orc.data} onChange={(e) => setOrc({ ...orc, data: e.target.value })} /></Field>
      </div>

      <div className="card-glow no-print overflow-x-auto p-4">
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
