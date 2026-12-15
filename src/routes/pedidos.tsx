import { createFileRoute, Link } from "@tanstack/react-router";
import { MessageCircle } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { enviarCobranca, registrarCobranca, situacaoCobranca } from "@/lib/cobranca";
import { Button } from "@/components/ui/button";
import { Badge, Field, Modal, PageHeader, Search, match } from "@/components/kit";
import { Th, useOrdem } from "@/components/ordenar";
import { EtapasPedido, etapaAtual } from "@/components/etapas-pedido";
import { receberPedido } from "@/lib/financeiro";
import { camposBuscaPessoa, brl, dataBR, FORMAS_PAGAMENTO, recebimentosOrc, saldoOrc, valorRecebidoOrc, round2, totalOrc, update, useDB, type FormaPagamento, type Orcamento } from "@/lib/store";

export const Route = createFileRoute("/pedidos")({
  staticData: { sitemap: false },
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
  const [pag, setPag] = useState<{ o: Orcamento; forma: FormaPagamento | ""; data: string; entrada: number; recebido: number; desconto: boolean } | null>(null);
  const [historicoId, setHistoricoId] = useState<string | null>(null);
  const historico = db.orcamentos.find((o) => o.id === historicoId);
  const confirmar = (o: Orcamento) => {
    const hoje = new Date();
    const data = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;
    const total = totalOrc(db, { ...o, descontoRecebimento: 0 });
    const entrada = valorRecebidoOrc(db, o);
    setPag({ o, forma: o.pagamento?.forma ?? "", data, entrada, recebido: round2(Math.max(0, total - entrada)), desconto: false });
  };
  const totalPag = pag ? totalOrc(db, { ...pag.o, descontoRecebimento: 0 }) : 0;
  const restante = pag ? round2(totalPag - pag.entrada - pag.recebido) : 0;
  const salvarPag = () => {
    if (!pag) return;
    const { o, data, forma, entrada, recebido, desconto } = pag;
    try { update((d) => receberPedido(d, o.id, data, { forma, entrada, recebido, restanteDesconto: desconto })); }
    catch (e) { toast.error(e instanceof Error ? e.message : "Não foi possível salvar"); return; }
    toast.success(restante > 0 && !desconto ? `Pagamento parcial salvo — falta ${brl(restante)}` : "Pagamento confirmado — lançado no financeiro");
    setPag(null);
  };
  const cobrar = (o: Orcamento) => {
    if (enviarCobranca(db, o)) {
      update((d) => registrarCobranca(d, o.id, new Date().toISOString()));
      toast.success(`Cobrança do pedido #${o.numero} aberta no WhatsApp — confira e envie`);
    }
    else toast.error("Cadastre o WhatsApp do cliente para enviar a cobrança.");
  };
  const num = (v: string) => Math.max(0, Number(v.replace(",", ".")) || 0);
  return (
    <div>
      <PageHeader title="Pedidos aprovados" sub="Contas a receber: entram no financeiro após confirmar o pagamento" />
      <div className="card-glow p-4">
        <div className="mb-3 flex flex-wrap gap-2">
          <Search value={q} onChange={setQ} placeholder="Buscar pedido ou cliente" />
          <div className="flex flex-wrap gap-1" role="group" aria-label="Filtrar por pagamento">
            {[{ k: "abertos", label: "A receber" }, { k: "pagos", label: "Pagos" }, { k: "todos", label: "Todos" }].map((filtro) => (
              <Button key={filtro.k} type="button" variant={f === filtro.k ? "default" : "outline"} aria-pressed={f === filtro.k} onClick={() => setF(filtro.k)}>{filtro.label}</Button>
            ))}
          </div>
        </div>
        <table className="tbl">
          <thead><tr><Th k="numero" o={ord}>Pedido</Th><Th k="cliente" o={ord}>Cliente</Th><Th k="data" o={ord}>Aprovado em</Th><Th k="etapa" o={ord}>Andamento</Th><Th k="situacao" o={ord}>Pagamento</Th><Th k="valor" o={ord} right>Valor</Th><th /></tr></thead>
          <tbody>
            {lista.map((o) => (
              <tr key={o.id}>
                <td><Link to="/orcamentos/$id" params={{ id: o.id }} className="font-semibold text-primary">#{o.numero}</Link></td>
                <td>{nome(o.clienteId)}</td><td>{dataBR(o.data)}{o.alteracoes?.length ? <div className="text-xs text-muted-foreground">Alterado em {new Date(o.alteracoes[o.alteracoes.length - 1] ?? "").toLocaleDateString("pt-BR")}</div> : null}</td>
                <td><EtapasPedido o={o} /></td><td>{o.pago ? <Badge tone="success">Pago {dataBR(o.dataPagamento)}</Badge> : <Badge tone={o.cobradoEm ? "danger" : "warning"}>{o.cobradoEm ? "Cobrado · A receber" : o.pagamento?.entrada ? `Pago ${brl(o.pagamento.entrada)}` : "A receber"}</Badge>}{!!o.descontoRecebimento && <div className="mt-1 text-xs text-muted-foreground">Desconto {brl(o.descontoRecebimento)}</div>}</td>
                <td className="text-right font-semibold">{brl(totalOrc(db, o))}{!o.pago && <div className="text-xs font-normal text-muted-foreground">Saldo {brl(saldoOrc(db, o))}</div>}</td>
                <td className="text-right">{!o.pago && <div className="flex flex-col items-end gap-1">
                  <Button size="sm" onClick={() => confirmar(o)}>Confirmar pagamento</Button>
                  <Button variant="ghost" size="sm" className={situacaoCobranca(o) === "cobrado" ? "bg-destructive/15 text-destructive hover:bg-destructive/25 hover:text-destructive" : ""} title="Abre a cobrança pronta no WhatsApp do cliente" onClick={() => cobrar(o)}><MessageCircle size={14} />Cobrar</Button>
                </div>}{o.pago && <MessageCircle size={16} className="ml-auto text-success" aria-label="Cobrança quitada" />}<Button variant="ghost" size="sm" onClick={() => setHistoricoId(o.id)}>Recebimentos</Button></td>
              </tr>
            ))}
            {!lista.length && <tr><td colSpan={7} className="text-center text-muted-foreground">Nenhum pedido.</td></tr>}
          </tbody>
        </table>
      </div>
      <Modal open={!!pag} onClose={() => setPag(null)} title={pag ? `Confirmar pagamento — pedido #${pag.o.numero}` : ""}>
        {pag && <div className="space-y-3">
          <div className="flex justify-between text-sm"><span>Total do pedido</span><b>{brl(totalPag)}</b></div>
          <Field label="Forma de pagamento"><select className="field" value={pag.forma} onChange={(e) => setPag({ ...pag, forma: e.target.value as FormaPagamento | "" })}><option value="">Selecione</option>{FORMAS_PAGAMENTO.map((f) => <option key={f}>{f}</option>)}</select></Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Entrada já paga (R$)"><input className="field" type="number" min={0} step="0.01" readOnly={!!pag.o.recebimentos} value={pag.entrada} onChange={(e) => setPag({ ...pag, entrada: num(e.target.value) })} /></Field>
            <Field label="Valor recebido agora (R$)"><input className="field" type="number" min={0} step="0.01" value={pag.recebido} onChange={(e) => setPag({ ...pag, recebido: num(e.target.value) })} /></Field>
          </div>
          <Field label="Data do pagamento"><input className="field" type="date" value={pag.data} onChange={(e) => setPag({ ...pag, data: e.target.value })} /></Field>
          <p className="text-xs text-muted-foreground">O valor recebido agora entra no caixa na data informada. Entradas antigas sem data ficam identificadas no histórico, sem somar ao caixa de um mês desconhecido.</p>
          {restante > 0 ? <div className="rounded-md border p-3 text-sm">
            <div className="mb-2 flex justify-between"><span>Restante</span><b>{brl(restante)}</b></div>
            <label className="flex items-center gap-2"><input type="radio" checked={!pag.desconto} onChange={() => setPag({ ...pag, desconto: false })} />Fica em aberto (pagamento parcial)</label>
            <label className="flex items-center gap-2"><input type="radio" checked={pag.desconto} onChange={() => setPag({ ...pag, desconto: true })} />Foi desconto — venda fecha em {brl(totalPag - restante)}</label>
          </div> : restante < 0 && <p className="text-sm text-destructive">Valor pago passa do total em {brl(-restante)}.</p>}
          <div className="flex justify-end gap-2"><button className="btn btn-ghost" onClick={() => setPag(null)}>Cancelar</button><button className="btn btn-primary" onClick={salvarPag}>Salvar</button></div>
        </div>}
      </Modal>
      <Modal open={!!historico} onClose={() => setHistoricoId(null)} title={historico ? `Recebimentos — pedido #${historico.numero}` : ""}>
        {historico && <div className="space-y-3">
          <div className="flex justify-between text-sm"><span>Total do pedido</span><b>{brl(totalOrc(db, historico))}</b></div>
          <div className="flex justify-between text-sm"><span>Total recebido</span><b>{brl(valorRecebidoOrc(db, historico))}</b></div>
          <div className="flex justify-between text-sm"><span>Saldo a receber</span><b>{brl(saldoOrc(db, historico))}</b></div>
          <table className="tbl"><thead><tr><th>Data</th><th>Forma</th><th>Valor recebido</th></tr></thead><tbody>
            {recebimentosOrc(db, historico).map((r) => <tr key={r.id}><td>{r.data ? dataBR(r.data) : "Entrada antiga · sem data"}</td><td>{r.forma || "Não informada"}</td><td>{brl(r.valor)}</td></tr>)}
            {!recebimentosOrc(db, historico).length && <tr><td colSpan={3}>Nenhum recebimento registrado.</td></tr>}
          </tbody></table>
          {recebimentosOrc(db, historico).some((r) => !r.data) && <p className="text-xs text-muted-foreground">Entradas sem data reduzem o saldo, mas não entram no caixa mensal até que a data seja conhecida.</p>}
          <div className="flex justify-end"><Button variant="outline" onClick={() => setHistoricoId(null)}>Fechar</Button></div>
        </div>}
      </Modal>
    </div>
  );
}
