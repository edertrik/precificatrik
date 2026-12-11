import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ChevronLeft, ChevronRight, Pencil, Phone, Plus, Trash2 } from "lucide-react";
import { Field, Modal, PageHeader } from "@/components/kit";
import { ETAPAS_CRM, uid, update, useDB, type EtapaCrm, type Lead } from "@/lib/store";

export const Route = createFileRoute("/crm")({
  staticData: { sitemap: false },
  head: () => ({ meta: [{ title: "CRM — Gestão Gráfica" }, { name: "description", content: "Acompanhe cada atendimento do contato até o pronto." }, { property: "og:title", content: "CRM — Gestão Gráfica" }, { property: "og:description", content: "Acompanhe os atendimentos, a criação de arte, aprovação e produção." }, { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" }] }),
  component: Crm,
});

const vazio = (): Lead => ({ id: "", nome: "", telefone: "", descricao: "", etapa: "Contato", criadoEm: "" });
const mover = (id: string, etapa: EtapaCrm) => update((d) => ({ ...d, leads: (d.leads ?? []).map((l) => (l.id === id ? { ...l, etapa } : l)) }));

function Crm() {
  const leads = useDB().leads ?? [];
  const [edit, setEdit] = useState<Lead | null>(null);
  const [sobre, setSobre] = useState<EtapaCrm | null>(null);
  const salvar = () => {
    if (!edit || !edit.nome.trim()) return;
    update((d) => {
      const lista = d.leads ?? [];
      return { ...d, leads: edit.id ? lista.map((l) => (l.id === edit.id ? edit : l)) : [...lista, { ...edit, id: uid(), criadoEm: new Date().toISOString() }] };
    });
    setEdit(null);
  };
  return (
    <div>
      <PageHeader title="CRM" sub="Arraste o atendimento de uma etapa para a outra">
        <button className="btn btn-primary" onClick={() => setEdit(vazio())}><Plus size={16} />Novo atendimento</button>
      </PageHeader>
      <div className="grid gap-3 overflow-x-auto pb-2 md:grid-cols-5">
        {ETAPAS_CRM.map((etapa, i) => {
          const daEtapa = leads.filter((l) => l.etapa === etapa);
          return (
            <section key={etapa} aria-label={etapa}
              onDragOver={(e) => { e.preventDefault(); setSobre(etapa); }}
              onDragLeave={() => setSobre(null)}
              onDrop={(e) => { e.preventDefault(); const id = e.dataTransfer.getData("text/plain"); if (id) mover(id, etapa); setSobre(null); }}
              className={`flex min-h-64 min-w-0 flex-col gap-2 rounded-lg border p-2 transition-colors ${sobre === etapa ? "border-primary bg-primary/10" : "bg-muted/40"}`}>
              <h2 className="flex items-center justify-between px-1 text-sm font-semibold">{etapa}<span className="rounded-full bg-background px-2 text-xs">{daEtapa.length}</span></h2>
              {daEtapa.map((l) => (
                <article key={l.id} draggable onDragStart={(e) => e.dataTransfer.setData("text/plain", l.id)}
                  className="cursor-grab rounded-md border bg-card p-3 text-sm shadow-xs active:cursor-grabbing">
                  <div className="font-semibold break-words">{l.nome}</div>
                  {l.telefone && <a href={`https://wa.me/55${l.telefone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer" className="mt-1 flex items-center gap-1 text-xs text-primary"><Phone size={12} />{l.telefone}</a>}
                  {l.descricao && <p className="mt-1 whitespace-pre-wrap break-words text-xs text-muted-foreground">{l.descricao}</p>}
                  <div className="mt-2 flex items-center justify-between">
                    <button className="btn btn-ghost px-1 py-0.5" aria-label="Voltar etapa" disabled={i === 0} onClick={() => { const e = ETAPAS_CRM[i - 1]; if (e) mover(l.id, e); }}><ChevronLeft size={14} /></button>
                    <span className="flex gap-1">
                      <button className="btn btn-ghost px-1 py-0.5" aria-label="Editar" onClick={() => setEdit(l)}><Pencil size={14} /></button>
                      <button className="btn btn-ghost px-1 py-0.5" aria-label="Excluir" onClick={() => confirm("Excluir este atendimento?") && update((d) => ({ ...d, leads: (d.leads ?? []).filter((x) => x.id !== l.id) }))}><Trash2 size={14} /></button>
                    </span>
                    <button className="btn btn-ghost px-1 py-0.5" aria-label="Avançar etapa" disabled={i === ETAPAS_CRM.length - 1} onClick={() => { const e = ETAPAS_CRM[i + 1]; if (e) mover(l.id, e); }}><ChevronRight size={14} /></button>
                  </div>
                </article>
              ))}
            </section>
          );
        })}
      </div>
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Editar atendimento" : "Novo atendimento"}>
        {edit && (
          <div className="grid gap-3">
            <Field label="Nome"><input className="field" value={edit.nome} onChange={(e) => setEdit({ ...edit, nome: e.target.value })} /></Field>
            <Field label="Telefone"><input className="field" type="tel" value={edit.telefone} onChange={(e) => setEdit({ ...edit, telefone: e.target.value })} /></Field>
            <Field label="Descrição"><textarea className="field min-h-24" value={edit.descricao} onChange={(e) => setEdit({ ...edit, descricao: e.target.value })} /></Field>
            <Field label="Etapa"><select className="field" value={edit.etapa} onChange={(e) => setEdit({ ...edit, etapa: e.target.value as EtapaCrm })}>{ETAPAS_CRM.map((e) => <option key={e}>{e}</option>)}</select></Field>
            <div className="flex justify-end gap-2">
              <button className="btn btn-ghost" onClick={() => setEdit(null)}>Cancelar</button>
              <button className="btn btn-primary" disabled={!edit.nome.trim()} onClick={salvar}>Salvar</button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
