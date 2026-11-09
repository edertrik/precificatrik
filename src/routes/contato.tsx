import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { MessageCircle } from "lucide-react";
import { Field, PageHeader } from "@/components/kit";
import { contatoSchema, enviarContato } from "@/lib/contato.functions";

const WHATS = "5547984041001";

export const Route = createFileRoute("/contato")({
  head: () => ({
    meta: [
      { title: "Fale comigo — Gestão Gráfica" },
      { name: "description", content: "Interessado no sistema de orçamentos para gráficas? Fale pelo WhatsApp ou envie uma mensagem." },
      { property: "og:title", content: "Fale comigo — Gestão Gráfica" },
      { property: "og:description", content: "Contato pelo WhatsApp ou formulário." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Contato,
});

function Contato() {
  const [f, setF] = useState({ nome: "", contato: "", empresa: "", mensagem: "" });
  const [busy, setBusy] = useState(false);
  const [ok, setOk] = useState(false);
  const set = (k: keyof typeof f, v: string) => setF({ ...f, [k]: v });

  const enviar = async () => {
    const p = contatoSchema.safeParse(f);
    if (!p.success) { toast.error(p.error.issues[0]?.message ?? "Verifique os campos"); return; }
    setBusy(true);
    try { await enviarContato({ data: p.data }); setOk(true); setF({ nome: "", contato: "", empresa: "", mensagem: "" }); }
    catch (e) { toast.error((e as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <div className="max-w-xl">
      <PageHeader title="Fale comigo" sub="Quer usar este sistema na sua gráfica? Entre em contato." />
      <a className="btn btn-primary mb-6" target="_blank" rel="noreferrer"
        href={`https://wa.me/${WHATS}?text=${encodeURIComponent("Olá! Vi o sistema Gestão Gráfica e quero saber mais.")}`}>
        <MessageCircle size={16} />Conversar no WhatsApp (47) 98404-1001
      </a>
      <div className="card-glow grid gap-3 p-5">
        <h2 className="font-semibold">Ou deixe uma mensagem</h2>
        {ok && <p className="text-sm">Mensagem enviada! Retorno o contato em breve.</p>}
        <Field label="Nome"><input className="field" maxLength={100} value={f.nome} onChange={(e) => set("nome", e.target.value)} /></Field>
        <Field label="WhatsApp ou e-mail"><input className="field" maxLength={150} value={f.contato} onChange={(e) => set("contato", e.target.value)} /></Field>
        <Field label="Empresa (opcional)"><input className="field" maxLength={120} value={f.empresa} onChange={(e) => set("empresa", e.target.value)} /></Field>
        <Field label="Mensagem"><textarea className="field min-h-28" maxLength={1000} value={f.mensagem} onChange={(e) => set("mensagem", e.target.value)} /></Field>
        <button className="btn btn-primary" disabled={busy} onClick={enviar}>{busy ? "Enviando..." : "Enviar mensagem"}</button>
      </div>
    </div>
  );
}
