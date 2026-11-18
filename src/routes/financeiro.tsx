import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, Trash2, ListRestart, Pencil, ArrowDownLeft, ArrowUpRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge, Field, Modal, PageHeader, Search, match } from "@/components/kit";
import { CustosMensais } from "@/components/custos-mensais";
import { NovoClienteModal } from "@/components/cliente-form";
import { aplicarModeloDespesasFixas } from "@/lib/modelo-despesas-fixas";
import { dataValida, desfazerPagamento, faturasDoMes, mesValido, pagarFatura, receitasDoMes, receberPedido, type Fatura } from "@/lib/financeiro";
import { brl, dataBR, gerarParcelas, totalOrc, uid, update, useDB, type CentroDespesa, type ContaPagar } from "@/lib/store";

export const Route = createFileRoute("/financeiro")({
  head: () => ({ meta: [
    { title: "Financeiro mensal — Gestão Gráfica" },
    { name: "description", content: "Despesas fixas recorrentes, contas variáveis e receitas organizadas por mês com data de pagamento." },
    { property: "og:title", content: "Financeiro mensal — Gestão Gráfica" },
    { property: "og:description", content: "Controle mensal de vencimentos, pagamentos e recebimentos da gráfica." },
    { property: "og:type", content: "website" }, { name: "twitter:card", content: "summary" },
  ] }), component: Financeiro,
});

function Financeiro() {
  const db = useDB();
  const hoje = new Date().toISOString().slice(0, 10);
  const [mes, setMes] = useState(hoje.slice(0, 7));
  const [q, setQ] = useState("");
  const [nova, setNova] = useState(false);
  const [novoFornecedor, setNovoFornecedor] = useState(false);
  const [editarId, setEditarId] = useState<string | null>(null);
  const novoForm = (centro: CentroDespesa = "fixa") => ({ descricao: "", fornecedorId: "", centro, total: 0, parcelas: 1, primeiro: `${mes}-14`, intervalo: 30 });
  const [form, setForm] = useState(() => novoForm());
  const [pagamento, setPagamento] = useState<{ fatura?: Fatura; pedidoId?: string } | null>(null);
  const [dataPagamento, setDataPagamento] = useState(hoje);
  const nome = (id: string) => db.pessoas.find((p) => p.id === id)?.nome ?? "";
  const contas = db.contas.filter((c) => match(q, c.descricao, nome(c.fornecedorId)));
  const faturas = faturasDoMes(contas, mes);
  const receitas = receitasDoMes(db.orcamentos, mes).filter((o) => match(q, o.numero, nome(o.clienteId)));
  const total = faturas.reduce((s, f) => s + f.parcela.valor, 0);
  const quitado = faturas.filter((f) => f.parcela.paga).reduce((s, f) => s + f.parcela.valor, 0);
  const abrirNova = (centro: CentroDespesa) => { setEditarId(null); setForm(novoForm(centro)); setNova(true); };
  const editar = (c: ContaPagar) => {
    setEditarId(c.id);
    setForm({ ...novoForm(c.centro ?? "variavel"), descricao: c.descricao, fornecedorId: c.fornecedorId, total: c.valorMensal ?? c.parcelas[0]?.valor ?? 0, primeiro: c.recorrencia?.inicio ?? c.parcelas[0]?.vencimento ?? `${mes}-14` });
    setNova(true);
  };
  const salvar = () => {
    if (!form.descricao.trim() || !Number.isFinite(form.total) || form.total <= 0 || !dataValida(form.primeiro) || form.intervalo < 1 || form.parcelas < 1 || form.parcelas > 48) { toast.error("Preencha descrição, valor e vencimentos válidos"); return; }
    update((d) => {
      const existente = d.contas.find((c) => c.id === editarId);
      const conta: ContaPagar = { ...existente, id: existente?.id ?? uid(), descricao: form.descricao.trim(), fornecedorId: form.fornecedorId,
        centro: existente?.centro ?? form.centro, valorMensal: form.centro === "fixa" ? form.total : 0,
        parcelas: existente?.parcelas ?? (form.centro === "fixa" ? [] : gerarParcelas(form.total, form.parcelas, form.primeiro, form.intervalo)),
        ...(form.centro === "fixa" ? { recorrencia: { inicio: form.primeiro, dia: Number(form.primeiro.slice(8, 10)) } } : {}),
      };
      return { ...d, empresa: { ...d.empresa, custoFixoAutomatico: form.centro === "fixa" || (d.empresa.custoFixoAutomatico ?? false) }, contas: existente ? d.contas.map((c) => c.id === existente.id ? conta : c) : [...d.contas, conta] };
    });
    setNova(false); toast.success("Despesa salva");
  };
  const confirmarPagamento = () => {
    if (!pagamento) return;
    try {
      if (pagamento.fatura) { const fatura = pagamento.fatura; update((d) => pagarFatura(d, fatura, dataPagamento)); }
      else if (pagamento.pedidoId) { const id = pagamento.pedidoId; update((d) => receberPedido(d, id, dataPagamento)); }
      setPagamento(null); toast.success("Pagamento registrado");
    } catch (erro) { toast.error(erro instanceof Error ? erro.message : "Não foi possível registrar o pagamento"); }
  };
  return <div>
    <PageHeader title="Financeiro" sub="Contas e recebimentos do mês">
      <Field label="Mês de referência"><input className="field" type="month" value={mes} onChange={(e) => { if (mesValido(e.target.value)) setMes(e.target.value); }} /></Field>
      <Search value={q} onChange={setQ} />
    </PageHeader>
    <Tabs defaultValue="despesas">
      <TabsList className="mb-6"><TabsTrigger value="despesas"><ArrowUpRight size={16} className="mr-2" />Despesas</TabsTrigger><TabsTrigger value="receitas"><ArrowDownLeft size={16} className="mr-2" />Receitas</TabsTrigger></TabsList>
      <TabsContent value="despesas">
        <section className="mb-6 grid grid-cols-1 gap-4 border-b pb-6 sm:grid-cols-3" aria-label="Resumo das despesas">
          <div><p className="text-sm text-muted-foreground">Despesas do mês</p><p className="text-2xl font-semibold">{brl(total)}</p></div>
          <div><p className="text-sm text-muted-foreground">Pagas</p><p className="text-2xl font-semibold text-success">{brl(quitado)}</p></div>
          <div><p className="text-sm text-muted-foreground">Em aberto</p><p className="text-2xl font-semibold text-destructive">{brl(total - quitado)}</p></div>
        </section>
        <div className="mb-6 flex flex-wrap justify-end gap-2"><Button variant="outline" onClick={() => {
          if (!confirm("Aplicar as 26 despesas do modelo (R$ 21.734,44/mês)? Outras despesas, parcelas, vencimentos e meses salvos serão preservados.")) return;
          update(aplicarModeloDespesasFixas); toast.success("Modelo de despesas fixas aplicado");
        }}><ListRestart size={16} />Aplicar modelo de despesas fixas</Button></div>
        <div className="grid gap-8 xl:grid-cols-2">
          {(["fixa", "variavel"] as const).map((centro) => <section key={centro} className="min-w-0" aria-label={centro === "fixa" ? "Despesas fixas" : "Despesas variáveis"}>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">{centro === "fixa" ? "Despesas fixas" : "Despesas variáveis"}</h2><Button variant="outline" onClick={() => abrirNova(centro)}><Plus size={16} />{centro === "fixa" ? "Nova fixa" : "Nova variável"}</Button></div>
            {faturas.filter((f) => (f.conta.centro ?? "variavel") === centro).map((f) => <article key={`${f.conta.id}-${f.parcela.vencimento}-${f.indice}`} className="mb-3 rounded-lg border p-4">
              <div className="flex items-start justify-between gap-2"><div className="min-w-0"><h3 className="break-words font-semibold">{f.conta.descricao}</h3><p className="text-xs text-muted-foreground">{nome(f.conta.fornecedorId)}</p></div><div className="flex shrink-0 gap-1">
                {centro === "fixa" && <Button variant="ghost" size="icon" aria-label={`Editar ${f.conta.descricao}`} title="Editar valor e vencimento" onClick={() => editar(f.conta)}><Pencil size={14} /></Button>}
                <Button variant="ghost" size="icon" aria-label={`Excluir ${f.conta.descricao}`} title="Excluir despesa" onClick={() => confirm("Excluir esta despesa e seu histórico de pagamentos?") && update((d) => ({ ...d, contas: d.contas.filter((c) => c.id !== f.conta.id) }))}><Trash2 size={14} /></Button>
              </div></div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-3"><div><p className="text-lg font-semibold">{brl(f.parcela.valor)}</p><p className="text-xs text-muted-foreground">Vence em {dataBR(f.parcela.vencimento)}</p>{f.parcela.paga && <p className="text-xs text-success">{f.parcela.dataPagamento ? `Pago em ${dataBR(f.parcela.dataPagamento)}` : "Pago · data não informada"}</p>}</div>
                <div className="flex items-center gap-2"><Badge tone={f.parcela.paga ? "success" : f.parcela.vencimento < hoje ? "danger" : "muted"}>{f.parcela.paga ? "Paga" : f.parcela.vencimento < hoje ? "Vencida" : "Aberta"}</Badge>
                  <Button variant={f.parcela.paga ? "ghost" : "outline"} onClick={() => {
                    if (f.parcela.paga) { if (confirm("Desfazer este pagamento?")) update((d) => desfazerPagamento(d, f)); }
                    else { setDataPagamento(hoje); setPagamento({ fatura: f }); }
                  }}>{f.parcela.paga ? "Desfazer" : "Pagar"}</Button></div>
              </div>
            </article>)}
            {centro === "fixa" && contas.filter((c) => c.centro === "fixa" && !c.recorrencia && !c.parcelas.length).map((c) => <article key={c.id} className="mb-3 flex items-center justify-between gap-3 rounded-lg border p-4"><div className="min-w-0"><h3 className="break-words font-semibold">{c.descricao}</h3><p className="text-sm">{brl(c.valorMensal ?? 0)}/mês</p><p className="text-xs text-muted-foreground">Vencimento não definido</p></div><Button variant="outline" onClick={() => editar(c)}>Definir vencimento</Button></article>)}
            {!faturas.some((f) => (f.conta.centro ?? "variavel") === centro) && <p className="text-sm text-muted-foreground">Nenhuma fatura neste mês.</p>}
          </section>)}
        </div>
      </TabsContent>
      <TabsContent value="receitas">
        <div className="mb-6 grid gap-4 border-b pb-6 sm:grid-cols-2"><div><p className="text-sm text-muted-foreground">Recebido no mês</p><p className="text-2xl font-semibold text-success">{brl(receitas.filter((o) => o.pago).reduce((s, o) => s + totalOrc(db, o), 0))}</p></div><div><p className="text-sm text-muted-foreground">Pedidos do mês em aberto</p><p className="text-2xl font-semibold">{brl(receitas.filter((o) => !o.pago).reduce((s, o) => s + totalOrc(db, o), 0))}</p></div></div>
        <h2 className="mb-4 text-lg font-semibold">Pedidos e recebimentos</h2>
        <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>Pedido / cliente</th><th>Data</th><th>Valor</th><th>Situação</th><th /></tr></thead><tbody>
          {receitas.map((o) => <tr key={o.id}><td>#{o.numero} · {nome(o.clienteId)}</td><td>{dataBR(o.pago ? o.dataPagamento : o.data)}</td><td>{brl(totalOrc(db, o))}</td><td><Badge tone={o.pago ? "success" : "warning"}>{o.pago ? "Recebido" : "Em aberto"}</Badge></td><td>{!o.pago && <Button variant="outline" onClick={() => { setDataPagamento(hoje); setPagamento({ pedidoId: o.id }); }}>Receber</Button>}</td></tr>)}
          {!receitas.length && <tr><td colSpan={5} className="text-muted-foreground">Nenhuma receita neste mês.</td></tr>}
        </tbody></table></div>
      </TabsContent>
    </Tabs>
    <Modal open={nova && !novoFornecedor} onClose={() => setNova(false)} title={editarId ? "Editar despesa fixa" : form.centro === "fixa" ? "Nova despesa fixa" : "Nova despesa variável"}>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Descrição" className="col-span-2"><input className="field" value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} /></Field>
        <div className="col-span-2 flex items-end gap-2"><Field label="Fornecedor" className="min-w-0 flex-1"><select className="field" value={form.fornecedorId} onChange={(e) => setForm({ ...form, fornecedorId: e.target.value })}><option value="">—</option>{db.pessoas.filter((p) => p.tipo === "fornecedor").map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Field><Button variant="outline" size="icon" aria-label="Cadastrar novo fornecedor" title="Cadastrar novo fornecedor" onClick={() => setNovoFornecedor(true)}><Plus size={16} /></Button></div>
        <Field label={form.centro === "fixa" ? "Valor mensal (R$)" : "Valor total (R$)"}><input className="field" type="number" min={0} step="0.01" value={form.total} onChange={(e) => setForm({ ...form, total: +e.target.value })} /></Field>
        <Field label={form.centro === "fixa" ? "Primeiro vencimento mensal" : "1º vencimento"}><input className="field" type="date" value={form.primeiro} onChange={(e) => setForm({ ...form, primeiro: e.target.value })} /></Field>
        {form.centro === "variavel" && <><Field label="Parcelas"><input className="field" type="number" min={1} max={48} value={form.parcelas} onChange={(e) => setForm({ ...form, parcelas: +e.target.value })} /></Field><Field label="Intervalo (dias)"><input className="field" type="number" min={1} value={form.intervalo} onChange={(e) => setForm({ ...form, intervalo: +e.target.value })} /></Field></>}
        <div className="col-span-2 flex justify-end"><Button onClick={salvar}>Salvar</Button></div>
      </div>
    </Modal>
    <NovoClienteModal open={novoFornecedor} tipo="fornecedor" onClose={() => setNovoFornecedor(false)} onSalvo={(p) => setForm((atual) => ({ ...atual, fornecedorId: p.id }))} />
    <Modal open={pagamento !== null} onClose={() => setPagamento(null)} title={pagamento?.pedidoId ? "Registrar recebimento" : "Registrar pagamento"}>
      {pagamento?.fatura && <p className="mb-4 font-semibold">{pagamento.fatura.conta.descricao} · {brl(pagamento.fatura.parcela.valor)}</p>}
      <Field label={pagamento?.pedidoId ? "Data do recebimento" : "Data do pagamento"}><input className="field" type="date" value={dataPagamento} onChange={(e) => setDataPagamento(e.target.value)} /></Field>
      <div className="mt-4 flex justify-end"><Button onClick={confirmarPagamento}>Salvar</Button></div>
    </Modal>
    <details id="custos-reais" className="mt-10 border-t pt-6"><summary className="cursor-pointer font-semibold">Análise de custos e margem do mês</summary><div className="mt-6"><CustosMensais mesSelecionado={mes} /></div></details>
  </div>;
}
