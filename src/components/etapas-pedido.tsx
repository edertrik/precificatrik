import { Check, CheckCircle2, Factory, FilePen, PackageCheck, Send, ThumbsUp, Truck, XCircle } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { update, useDB, type Orcamento } from "@/lib/store";
import { enviarAvisoPronto } from "@/lib/aviso-pronto";
import { situacaoCobranca } from "@/lib/cobranca";
import { Button } from "@/components/ui/button";

type Etapa = { k: string; label: string; icon: LucideIcon };
export const ETAPAS_PEDIDO: Etapa[] = [
  { k: "rascunho", label: "Salvo (rascunho)", icon: FilePen },
  { k: "enviado", label: "Aguardando", icon: Send },
  { k: "aprovado", label: "Aprovado", icon: ThumbsUp },
  { k: "producao", label: "Em produção", icon: Factory },
  { k: "pronto", label: "Aguardando retirada", icon: PackageCheck },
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
  const atualE = ETAPAS_PEDIDO[atual];
  const situacao = situacaoCobranca(o);
  const editavel = o.status === "aprovado";
  const db = useDB();
  const [perguntar, setPerguntar] = useState(false);
  const clicar = (i: number) => {
    marcar(o.id, i);
    if (i === 4 && atual < 4) setPerguntar(true);
  };
  const avisar = () => {
    setPerguntar(false);
    const canal = enviarAvisoPronto(db, { ...o, avisadoEm: o.avisadoEm ?? "x" });
    if (canal === "nenhum") toast.error("Cliente sem WhatsApp ou e-mail cadastrado.");
    else toast.success(canal === "whatsapp" ? "Aviso aberto no WhatsApp" : "Aviso aberto no e-mail");
  };
  return (
    <div className="flex items-center gap-1">
      {ETAPAS_PEDIDO.map((e, i) => {
        const feito = i < atual, ativo = i === atual;
        const I = o.status === "recusado" && i === 1 ? XCircle : e.icon;
        const cor = o.status === "recusado" && i === 1 ? "bg-destructive/15 text-destructive ring-1 ring-destructive" : i === 5 && o.entregueEm && !o.pago ? (situacao === "cobrado" ? "bg-destructive/15 text-destructive ring-1 ring-destructive hover:bg-destructive/25 hover:text-destructive" : "bg-warning/20 text-warning ring-1 ring-warning hover:bg-warning/30 hover:text-warning") : ativo ? (o.pago ? "bg-success/20 text-success ring-1 ring-success" : "bg-primary text-primary-foreground") : feito ? "bg-success/15 text-success" : "bg-muted text-muted-foreground/50";
        const podeClicar = editavel && i >= 2 && i <= 5;
        const titulo = `${e.label}${podeClicar ? " — clique para marcar" : ""}`;
        return (
          <span key={e.k} className="flex items-center gap-1">
            {i > 0 && <span className={`h-0.5 w-2 ${i <= atual ? "bg-success" : "bg-muted"}`} />}
            <Button variant="ghost" size="icon" type="button" title={titulo} aria-label={titulo} disabled={!podeClicar} onClick={() => clicar(i)}
              className={`relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${cor} ${podeClicar ? "cursor-pointer hover:ring-2 hover:ring-primary/50" : "cursor-default"}`}>
              <I size={13} />
              {feito && <Check size={8} className="absolute -right-0.5 -top-0.5 rounded-full bg-success/20 text-success" />}
            </Button>
          </span>
        );
      })}
      <span className="ml-2 whitespace-nowrap text-xs font-semibold">{o.status === "recusado" ? "Recusado" : atualE?.label.split(" (")[0]}</span>
      {perguntar && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4" role="dialog" aria-modal="true" aria-label="Avisar cliente">
          <div className="w-full max-w-sm rounded-lg bg-card p-5 text-card-foreground shadow-lg">
            <h3 className="text-base font-semibold">Quer avisar o cliente?</h3>
            <p className="mt-2 text-sm text-muted-foreground">Vamos enviar pelo WhatsApp (ou e-mail, se não tiver telefone) que o pedido #{o.numero} está pronto para retirada, com valor, forma de pagamento, endereço e horário.</p>
            <div className="mt-4 flex justify-end gap-2">
              <button type="button" className="btn btn-ghost" onClick={() => setPerguntar(false)}>Não</button>
              <button type="button" className="btn btn-primary" onClick={avisar}>Sim, avisar</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
