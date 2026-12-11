import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useState } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/kit";
import { brl } from "@/lib/store";
import { decidirOrcamento, verOrcamento } from "@/lib/orcamento-online.functions";

export const Route = createFileRoute("/aprovar/$token")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Revisar orçamento" },
      { name: "description", content: "Revise o orçamento e aprove ou recuse online." },
      { property: "og:title", content: "Revisar orçamento" },
      { property: "og:description", content: "Aprove ou recuse o orçamento online." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: Aprovar,
});

type Dados = Awaited<ReturnType<typeof verOrcamento>>;

function Aprovar() {
  const { token } = Route.useParams();
  const ver = useServerFn(verOrcamento);
  const decidir = useServerFn(decidirOrcamento);
  const [d, setD] = useState<Dados | undefined>(undefined);
  const [nome, setNome] = useState("");
  const [comentario, setComentario] = useState("");
  const [enviando, setEnviando] = useState(false);
  const carregar = () => ver({ data: { token } }).then(setD).catch(() => setD(null));
  useEffect(() => { carregar(); }, [token]); // eslint-disable-line react-hooks/exhaustive-deps

  if (d === undefined) return <p className="text-muted-foreground">Carregando...</p>;
  if (d === null) return <p>Orçamento não encontrado. Confira o link recebido.</p>;
  const s = d.snapshot;

  const responder = async (decisao: "aprovado" | "recusado") => {
    if (nome.trim().length < 2) { toast.error("Informe seu nome"); return; }
    if (decisao === "recusado" && !confirm("Confirmar a recusa do orçamento?")) return;
    setEnviando(true);
    try { await decidir({ data: { token, decisao, nome, comentario } }); toast.success("Resposta registrada. Obrigado!"); await carregar(); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível registrar."); }
    finally { setEnviando(false); }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <header className="card-glow flex flex-wrap items-start gap-4 p-5">
        {s.empresa.logo && <img src={s.empresa.logo} alt={`Logo de ${s.empresa.nome}`} className="h-16 w-28 object-contain" />}
        <div className="flex-1 text-sm"><h1 className="font-display text-xl font-bold">{s.empresa.nome}</h1>{s.empresa.linhas.map((l) => <p key={l} className="text-muted-foreground">{l}</p>)}</div>
        <div className="text-right"><h2 className="font-semibold">Orçamento #{s.numero}</h2><p className="text-sm text-muted-foreground">{s.data}</p></div>
      </header>
      <section className="card-glow p-5">
        {s.cliente && <p className="mb-2 text-sm">Cliente: <strong>{s.cliente}</strong></p>}
        {s.descricao && <p className="mb-4 whitespace-pre-line">{s.descricao}</p>}
        <div className="overflow-x-auto"><table className="w-full text-sm">
          <thead><tr className="text-left text-xs text-muted-foreground"><th className="p-1">Qtd.</th><th className="p-1">Descrição</th><th className="p-1">Dimensões</th><th className="p-1 text-right">Unitário</th><th className="p-1 text-right">Subtotal</th></tr></thead>
          <tbody>{s.linhas.map((l, i) => <tr key={i} className="border-t"><td className="p-1">{l.quant}</td><td className="p-1">{l.descricao}</td><td className="p-1">{l.dimensoes}</td><td className="p-1 text-right">{brl(l.unitario)}</td><td className="p-1 text-right">{brl(l.subtotal)}</td></tr>)}</tbody>
        </table></div>
        {s.extras?.map((x) => <p key={x} className="mt-2 text-right text-sm">{x}</p>)}
        <p className="mt-4 text-right font-display text-2xl font-bold text-primary">Total: {brl(s.total)}</p>
      </section>
      {d.decisao ? (
        <section className="card-glow p-5">
          <strong>Orçamento {d.decisao} </strong>{d.nome && <>por {d.nome} </>}em {d.decididoEm && new Date(d.decididoEm).toLocaleString("pt-BR")}.
          {d.comentario && <p className="mt-1 text-sm text-muted-foreground">“{d.comentario}”</p>}
        </section>
      ) : (
        <section className="card-glow grid gap-3 p-5">
          <h2 className="font-semibold">Sua resposta</h2>
          <Field label="Seu nome"><input className="field" value={nome} maxLength={120} onChange={(e) => setNome(e.target.value)} /></Field>
          <Field label="Comentário (opcional)"><textarea className="field" value={comentario} maxLength={1000} onChange={(e) => setComentario(e.target.value)} /></Field>
          <div className="flex flex-wrap gap-2">
            <Button disabled={enviando} onClick={() => responder("aprovado")}><CheckCircle2 size={16} />Aprovar orçamento</Button>
            <Button variant="outline" disabled={enviando} onClick={() => responder("recusado")}><XCircle size={16} />Recusar</Button>
          </div>
        </section>
      )}
    </div>
  );
}
