import { Check, CheckCircle2, Factory, FilePen, PackageCheck, Send, ThumbsUp, Truck, XCircle } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { update, type Orcamento } from "@/lib/store";

type Etapa = { k: string; label: string; icon: LucideIcon };
export const ETAPAS_PEDIDO: Etapa[] = [
  { k: "rascunho", label: "Salvo (rascunho)", icon: FilePen },
  { k: "enviado", label: "Enviado ao cliente", icon: Send },
  { k: "aprovado", label: "Aprovado", icon: ThumbsUp },
  { k: "producao", label: "Em produção", icon: Factory },
  { k: "pronto", label: "Pronto / aguardando retirada", icon: PackageCheck },
  { k: "entregue", label: "Entregue", icon: Truck },
  { k: "finalizado", label: "Finalizado (entregue e pago)", icon: CheckCircle2 },
];

/** Índice da etapa atual do orçamento/pedido. */
export function etapaAtual(o: Orcamento): number {
  if (o.status === "rascunho") return 0;
  if (o.status === "enviado" || o.status === "recusado") return 1;
  if (o.entregueEm) return o.pago ? 6 : 5;
  if (o.avisadoEm) return 4;
  if (o.producaoEm) return 3;
  return 2;
}

const hojeISO = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

/** Marca a etapa de produção escolhida (só pedidos aprovados). */
function marcar(id: string, idx: number) {
  const h = hojeISO();
  update((d) => ({ ...d, orcamentos: d.orcamentos.map((o) => {
    if (o.id !== id || o.status !== "aprovado") return o;
    const { producaoEm: _p, avisadoEm: _a, entregueEm: _e, ...base } = o;
    const r: Orcamento = { ...base };
    if (idx >= 3) r.producaoEm = o.producaoEm ?? h;
    if (idx >= 4) r.avisadoEm = o.avisadoEm ?? h;
    if (idx >= 5) r.entregueEm = o.entregueEm ?? h;
    return r;
  }) }));
}

export function EtapasPedido({ o }: { o: Orcamento }) {
  const atual = etapaAtual(o);
  const atualE = ETAPAS_PEDIDO[atual]!;
  const editavel = o.status === "aprovado";
  return (
    <div className="flex items-center gap-1">
      {ETAPAS_PEDIDO.map((e, i) => {
        const feito = i < atual, ativo = i === atual;
        const I = o.status === "recusado" && i === 1 ? XCircle : e.icon;
        const cor = o.status === "recusado" && i === 1 ? "bg-destructive/15 text-destructive ring-1 ring-destructive" : ativo ? (i === 6 ? "bg-success text-white" : "bg-primary text-primary-foreground") : feito ? "bg-success/15 text-success" : "bg-muted text-muted-foreground/50";
        const podeClicar = editavel && i >= 2 && i <= 5;
        const titulo = `${e.label}${podeClicar ? " — clique para marcar" : ""}`;
        return (
          <span key={e.k} className="flex items-center gap-1">
            {i > 0 && <span className={`h-0.5 w-2 ${i <= atual ? "bg-success" : "bg-muted"}`} />}
            <button type="button" title={titulo} aria-label={titulo} disabled={!podeClicar} onClick={() => marcar(o.id, i)}
              className={`relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${cor} ${podeClicar ? "cursor-pointer hover:ring-2 hover:ring-primary/50" : "cursor-default"}`}>
              <I size={13} />
              {feito && <Check size={8} className="absolute -right-0.5 -top-0.5 rounded-full bg-success text-white" />}
            </button>
          </span>
        );
      })}
      <span className="ml-2 whitespace-nowrap text-xs font-semibold">{o.status === "recusado" ? "Recusado" : atualE.label.split(" (")[0]}</span>
    </div>
  );
}
