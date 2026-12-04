import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, Trash2, ListRestart, Pencil, ArrowDownLeft, ArrowUpRight, Repeat, Receipt, CalendarDays, CheckCircle2, Clock, ChevronLeft, LayoutList, Wallet, ChevronRight } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { EtapasPedido } from "@/components/etapas-pedido";
import { Badge, Field, Modal, PageHeader, Search, match } from "@/components/kit";
import { NovoClienteModal } from "@/components/cliente-form";
import { importarVariaveisTrik, DESPESAS_VARIAVEIS_TRIK } from "@/lib/planilha-trik";
import { aplicarModeloDespesasFixas } from "@/lib/modelo-despesas-fixas";
import { dataValida, desfazerPagamento, deslocarMes, editarConta, excluirConta, mesValido, pagarFatura, receitasDoMes, receberPedido, resumoDespesasDoMes, type Fatura } from "@/lib/financeiro";
import { camposBuscaPessoa, brl, dataBR, gerarParcelasEmDatas, totalOrc, uid, update, useDB, type CentroDespesa, type ContaPagar } from "@/lib/store";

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
  const [vista, setVista] = useState<"todos" | "apagar" | "pagas" | "areceber" | "recebidos" | "calendario">("todos");
  const [nova, setNova] = useState(false);
  const [novoFornecedor, setNovoFornecedor] = useState(false);
  const [editarId, setEditarId] = useState<string | null>(null);
  const novoForm = (centro: CentroDespesa = "fixa") => ({ descricao: "", fornecedorId: "", centro, total: 0, parcelas: 1, primeiro: `${mes}-14`, vencimentos: [`${mes}-14`] });
  const [form, setForm] = useState(() => novoForm());
  const contaEditada = db.contas.find((c) => c.id === editarId);
  const temParcelasPagas = contaEditada?.parcelas.some((p) => p.paga) ?? false;
  const [pagamento, setPagamento] = useState<{ fatura?: Fatura; pedidoId?: string } | null>(null);
  const [dataPagamento, setDataPagamento] = useState(hoje);
  const nome = (id: string) => db.pessoas.find((p) => p.id === id)?.nome ?? "";
  const contas = db.contas.filter((c) => match(q, c.descricao, ...camposBuscaPessoa(db.pessoas.find((p) => p.id === c.fornecedorId))));
  const { faturas, pagamentos, total, pago: quitado, aberto } = resumoDespesasDoMes(contas, mes);
  const fixasSemVencimento = contas.filter((c) => c.centro === "fixa" && !c.recorrencia && !c.parcelas.length);
  const receitasMes = receitasDoMes(db.orcamentos, mes).filter((o) => match(q, o.numero, ...camposBuscaPessoa(db.pessoas.find((p) => p.id === o.clienteId))));
  const receitas = q.trim()
    ? db.orcamentos.filter((o) => o.status === "aprovado" && match(q, o.numero, ...camposBuscaPessoa(db.pessoas.find((p) => p.id === o.clienteId)))).sort((a, b) => (b.dataPagamento ?? b.data).localeCompare(a.dataPagamento ?? a.data))
    : receitasMes;
  const abrirNova = (centro: CentroDespesa) => { setEditarId(null); setForm(novoForm(centro)); setNova(true); };
  const editar = (c: ContaPagar) => {
    setEditarId(c.id);
    setForm({ ...novoForm(c.centro ?? "variavel"), descricao: c.descricao, fornecedorId: c.fornecedorId,
      total: c.centro === "fixa" ? c.valorMensal ?? c.parcelas[0]?.valor ?? 0 : Math.round(c.parcelas.reduce((s, p) => s + p.valor, 0) * 100) / 100,
      parcelas: c.centro === "fixa" ? 1 : Math.max(1, c.parcelas.length),
      vencimentos: c.parcelas.length ? c.parcelas.map((p) => p.vencimento) : [`${mes}-14`],
      primeiro: c.recorrencia?.inicio ?? c.parcelas[0]?.vencimento ?? `${mes}-14` });
    setNova(true);
  };
  const salvar = () => {
    const vencimentosValidos = form.centro === "fixa"
      ? dataValida(form.primeiro)
      : form.vencimentos.length === form.parcelas && form.vencimentos.every(dataValida);
    if (!form.descricao.trim() || !Number.isFinite(form.total) || form.total <= 0 || !vencimentosValidos || form.parcelas < 1 || form.parcelas > 48) { toast.error("Preencha descrição, valor e a data de cada parcela"); return; }
    try { update((d) => {
      const existente = d.contas.find((c) => c.id === editarId);
      const conta: ContaPagar = existente ? editarConta(existente, form) : { id: uid(), descricao: form.descricao.trim(), fornecedorId: form.fornecedorId,
        centro: form.centro, valorMensal: form.centro === "fixa" ? form.total : 0,
        parcelas: form.centro === "fixa" ? [] : gerarParcelasEmDatas(form.total, form.vencimentos),
        ...(form.centro === "fixa" ? { recorrencia: { inicio: form.primeiro, dia: Number(form.primeiro.slice(8, 10)) } } : {}),
      };
      return { ...d, empresa: { ...d.empresa, custoFixoAutomatico: form.centro === "fixa" || (d.empresa.custoFixoAutomatico ?? false) }, contas: existente ? d.contas.map((c) => c.id === existente.id ? conta : c) : [...d.contas, conta] };
    }); } catch (erro) { toast.error(erro instanceof Error ? erro.message : "Não foi possível salvar a despesa"); return; }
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
      <div className="flex items-end gap-1">
        <Button variant="outline" size="icon" aria-label="Mês anterior" title="Mês anterior" onClick={() => setMes(deslocarMes(mes, -1))}><ChevronLeft size={16} /></Button>
        <Field label="Mês de referência"><input className="field" type="month" value={mes} onChange={(e) => { if (mesValido(e.target.value)) setMes(e.target.value); }} /></Field>
        <Button variant="outline" size="icon" aria-label="Próximo mês" title="Próximo mês" onClick={() => setMes(deslocarMes(mes, 1))}><ChevronRight size={16} /></Button>
      </div>
      <Search value={q} onChange={setQ} />
    </PageHeader>
    <div className="mb-6 flex flex-wrap gap-2" role="group" aria-label="Filtro do financeiro">
      {([
        { k: "todos", label: "Todos", icon: <LayoutList size={16} /> },
        { k: "apagar", label: "Contas a pagar", icon: <ArrowUpRight size={16} className="text-destructive" /> },
        { k: "pagas", label: "Contas pagas", icon: <CheckCircle2 size={16} className="text-success" /> },
        { k: "areceber", label: "Pedidos a receber", icon: <Clock size={16} className="text-warning" /> },
        { k: "recebidos", label: "Pedidos pagos", icon: <Wallet size={16} className="text-success" /> },
        { k: "calendario", label: "Calendário", icon: <CalendarDays size={16} /> },
      ] as const).map((b) => <Button key={b.k} type="button" variant={vista === b.k ? "default" : "outline"} aria-pressed={vista === b.k} onClick={() => setVista(b.k)} className={vista === b.k ? "[&_svg]:text-current" : ""}>{b.icon}{b.label}</Button>)}
    </div>
    {(vista === "todos" || vista === "apagar" || vista === "pagas") && <section className="mb-10">
        <section className="mb-6 grid grid-cols-1 gap-4 border-b pb-6 sm:grid-cols-3" aria-label="Resumo das despesas">
          <div><p className="text-sm text-muted-foreground">Vencimentos do mês</p><p className="text-2xl font-semibold">{brl(total)}</p></div>
          <div><p className="text-sm text-muted-foreground">Total pago no mês</p><p className="text-2xl font-semibold text-success">{brl(quitado)}</p></div>
          <div><p className="text-sm text-muted-foreground">Em aberto por vencimento</p><p className="text-2xl font-semibold text-destructive">{brl(aberto)}</p></div>
        </section>
        <div className="mb-6 flex flex-wrap justify-end gap-2"><Button variant="outline" title="Comissão, embalagem, inadimplência… Materiais ficam de fora: já são cobrados em cada item." onClick={() => {
          if (!confirm(`Importar ${DESPESAS_VARIAVEIS_TRIK.length} despesas variáveis da planilha? Elas entram no preço dos itens (orçamentos aprovados não mudam).`)) return;
          update((d) => importarVariaveisTrik(d, mes)); toast.success("Despesas variáveis importadas");
        }}><Receipt size={16} />Importar despesas variáveis da planilha</Button><Button variant="outline" onClick={() => {
          if (!confirm("Aplicar as 26 despesas do modelo (R$ 21.734,44/mês)? Outras despesas, parcelas, vencimentos e meses salvos serão preservados.")) return;
          update(aplicarModeloDespesasFixas); toast.success("Modelo de despesas fixas aplicado");
        }}><ListRestart size={16} />Aplicar modelo de despesas fixas</Button></div>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">Contas por vencimento</h2><div className="flex items-center gap-3 text-xs text-muted-foreground"><span className="flex items-center gap-1"><Repeat size={14} className="text-primary" />Fixa</span><span className="flex items-center gap-1"><Receipt size={14} className="text-warning" />Variável</span><Button onClick={() => abrirNova("fixa")}><Plus size={16} />Nova despesa</Button></div></div>
        <div className="overflow-x-auto"><table className="tbl"><thead><tr><th /><th>Vencimento</th><th>Despesa</th><th>Valor</th><th>Situação</th><th /></tr></thead><tbody>
          {faturas.filter((f) => vista === "pagas" ? f.parcela.paga : vista === "apagar" ? !f.parcela.paga : true).map((f) => { const fixa = f.conta.centro === "fixa"; return <tr key={`${f.conta.id}-${f.parcela.vencimento}-${f.indice}`}>
            <td className="w-8">{(() => { const cor = f.parcela.paga ? "bg-success/15 text-success" : f.parcela.vencimento < hoje ? "bg-destructive/15 text-destructive" : "bg-warning/20 text-warning"; return <span className={`inline-flex h-8 w-8 items-center justify-center rounded-full ${cor}`}>{fixa ? <Repeat size={16} aria-label="Conta fixa" /> : <Receipt size={16} aria-label="Conta variável" />}</span>; })()}</td>
            <td className="whitespace-nowrap">{dataBR(f.parcela.vencimento)}</td>
            <td><div className="font-medium">{f.conta.descricao}</div><div className="text-xs text-muted-foreground">{nome(f.conta.fornecedorId)}{f.parcela.paga && f.parcela.dataPagamento ? ` · Pago em ${dataBR(f.parcela.dataPagamento)}` : ""}</div></td>
            <td className="whitespace-nowrap font-semibold">{brl(f.parcela.valor)}</td>
            <td><Badge tone={f.parcela.paga ? "success" : f.parcela.vencimento < hoje ? "danger" : "muted"}>{f.parcela.paga ? "Paga" : f.parcela.vencimento < hoje ? "Vencida" : "Aberta"}</Badge></td>
            <td><div className="flex justify-end gap-1">
              <Button size="sm" variant={f.parcela.paga ? "ghost" : "outline"} onClick={() => {
                if (f.parcela.paga) { if (confirm("Desfazer este pagamento?")) update((d) => desfazerPagamento(d, f)); }
                else { setDataPagamento(hoje); setPagamento({ fatura: f }); }
              }}>{f.parcela.paga ? "Desfazer" : "Pagar"}</Button>
              <Button variant="ghost" size="icon" aria-label={`Editar ${f.conta.descricao}`} title="Editar despesa" onClick={() => editar(f.conta)}><Pencil size={14} /></Button>
              <Button variant="ghost" size="icon" aria-label={`Excluir ${f.conta.descricao}`} title="Excluir despesa" onClick={() => confirm("Excluir esta despesa e seu histórico de pagamentos?") && update((d) => ({ ...d, contas: d.contas.filter((c) => c.id !== f.conta.id) }))}><Trash2 size={14} /></Button>
            </div></td></tr>; })}
          {!faturas.length && <tr><td colSpan={6} className="text-muted-foreground">Nenhuma conta neste mês.</td></tr>}
        </tbody></table></div>
        {fixasSemVencimento.length > 0 && <section className="mt-6"><h3 className="mb-2 font-semibold">Fixas sem vencimento definido</h3>
          {fixasSemVencimento.map((c) => <div key={c.id} className="flex items-center justify-between gap-3 border-b py-2"><div className="flex min-w-0 items-center gap-2"><Repeat size={16} className="text-primary" /><span className="break-words">{c.descricao}</span><span className="text-sm text-muted-foreground">{brl(c.valorMensal ?? 0)}/mês</span></div><div className="flex shrink-0 items-center gap-1"><Button size="sm" variant="outline" onClick={() => editar(c)}>Definir vencimento</Button><Button size="sm" variant="ghost" aria-label={`Excluir ${c.descricao}`} title="Excluir esta conta que não existe mais" onClick={() => { if (confirm(`Excluir a despesa fixa “${c.descricao}”?`)) update((d) => excluirConta(d, c.id)); }}><Trash2 size={14} />Excluir</Button></div></div>)}
        </section>}
    </section>}
    {(vista === "todos" || vista === "areceber" || vista === "recebidos") && <section>
        <div className="mb-6 grid gap-4 border-b pb-6 sm:grid-cols-2"><div><p className="text-sm text-muted-foreground">Recebido no mês</p><p className="text-2xl font-semibold text-success">{brl(receitasMes.filter((o) => o.pago).reduce((s, o) => s + totalOrc(db, o), 0))}</p></div><div><p className="text-sm text-muted-foreground">Pedidos do mês em aberto</p><p className="text-2xl font-semibold">{brl(receitasMes.filter((o) => !o.pago).reduce((s, o) => s + totalOrc(db, o), 0))}</p></div></div>
        <h2 className="mb-4 text-lg font-semibold">{q.trim() ? `Todos os pedidos encontrados para “${q}”` : "Pedidos e recebimentos"}</h2>
        <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>Pedido / cliente</th><th>Etapas</th><th>Data</th><th>Valor</th><th>Situação</th><th /></tr></thead><tbody>
          {receitas.filter((o) => vista === "recebidos" ? o.pago : vista === "areceber" ? !o.pago : true).map((o) => <tr key={o.id}><td>#{o.numero} · {nome(o.clienteId)}</td><td><EtapasPedido o={o} /></td><td>{dataBR(o.pago ? o.dataPagamento : o.data)}{o.pago && <div className="text-xs text-muted-foreground">Baixa registrada</div>}</td><td>{brl(totalOrc(db, o))}</td><td><Badge tone={o.pago ? "success" : o.cobradoEm ? "danger" : "warning"}>{o.pago ? "Recebido" : o.cobradoEm ? "Cobrado · Em aberto" : "Em aberto"}</Badge></td><td>{!o.pago && <Button variant="outline" onClick={() => { setDataPagamento(hoje); setPagamento({ pedidoId: o.id }); }}>Receber</Button>}</td></tr>)}
          {!receitas.length && <tr><td colSpan={6} className="text-muted-foreground">{q.trim() ? "Nenhum pedido encontrado." : "Nenhuma receita neste mês."}</td></tr>}
        </tbody></table></div>
    </section>}
    {vista === "calendario" && <Calendario mes={mes} hoje={hoje} faturas={faturas.filter((f) => !f.parcela.paga)} pagamentos={pagamentos} pago={quitado} receitas={receitasMes} total={(o) => totalOrc(db, o)} nome={nome} />}
    <Modal open={nova && !novoFornecedor} onClose={() => setNova(false)} title={editarId ? `Editar despesa ${form.centro === "fixa" ? "fixa" : "variável"}` : "Nova despesa"}>
      <div className="grid grid-cols-2 gap-3">
        {!editarId && <Field label="Tipo de conta" className="col-span-2"><div className="grid grid-cols-2 gap-2">{(["fixa", "variavel"] as const).map((c) => <Button key={c} type="button" variant={form.centro === c ? "default" : "outline"} onClick={() => setForm({ ...form, centro: c })}>{c === "fixa" ? <><Repeat size={16} />Fixa (todo mês)</> : <><Receipt size={16} />Variável</>}</Button>)}</div></Field>}
        <Field label="Descrição" className="col-span-2"><input className="field" value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} /></Field>
        <div className="col-span-2 flex items-end gap-2"><Field label="Fornecedor" className="min-w-0 flex-1"><select className="field" value={form.fornecedorId} onChange={(e) => setForm({ ...form, fornecedorId: e.target.value })}><option value="">—</option>{db.pessoas.filter((p) => p.tipo === "fornecedor" || p.id === form.fornecedorId).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></Field><Button variant="outline" size="icon" aria-label="Cadastrar novo fornecedor" title="Cadastrar novo fornecedor" onClick={() => setNovoFornecedor(true)}><Plus size={16} /></Button></div>
        <Field label={form.centro === "fixa" ? "Valor mensal (R$)" : "Valor total (R$)"}><input className="field" type="number" min={0} step="0.01" value={form.total} onChange={(e) => setForm({ ...form, total: +e.target.value })} /></Field>
        {form.centro === "fixa" ? <Field label="Primeiro vencimento mensal"><input className="field" type="date" value={form.primeiro} onChange={(e) => setForm({ ...form, primeiro: e.target.value })} /></Field> : <>
          <Field label="Número de parcelas" className="col-span-2"><input className="field" type="number" min={1} max={48} disabled={temParcelasPagas} value={form.parcelas} onChange={(e) => {
            const parcelas = Math.max(1, Math.min(48, Math.floor(+e.target.value || 1)));
            setForm({ ...form, parcelas, vencimentos: Array.from({ length: parcelas }, (_, i) => form.vencimentos[i] ?? "") });
          }} /></Field>
          <div className="col-span-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
            {form.vencimentos.map((vencimento, i) => <Field key={i} label={`Vencimento da ${i + 1}ª parcela${contaEditada?.parcelas[i]?.paga ? " (paga)" : ""}`}><input className="field" type="date" disabled={contaEditada?.parcelas[i]?.paga ?? false} value={vencimento} onChange={(e) => setForm({ ...form, vencimentos: form.vencimentos.map((data, indice) => indice === i ? e.target.value : data) })} /></Field>)}
          </div>
          <p className="col-span-2 text-xs text-muted-foreground">Escolha cada data separadamente; não há intervalo automático entre as parcelas.</p>
        </>}
        {editarId && <p className="col-span-2 text-xs text-muted-foreground">Pagamentos registrados são preservados. Alterações de valor e vencimento se aplicam às parcelas em aberto{form.centro === "fixa" ? " e às próximas cobranças mensais" : ""}.</p>}
        <div className="col-span-2 flex justify-end"><Button onClick={salvar}>Salvar</Button></div>
      </div>
    </Modal>
    <NovoClienteModal open={novoFornecedor} tipo="fornecedor" onClose={() => setNovoFornecedor(false)} onSalvo={(p) => setForm((atual) => ({ ...atual, fornecedorId: p.id }))} />
    <Modal open={pagamento !== null} onClose={() => setPagamento(null)} title={pagamento?.pedidoId ? "Registrar recebimento" : "Registrar pagamento"}>
      {pagamento?.fatura && <p className="mb-4 font-semibold">{pagamento.fatura.conta.descricao} · {brl(pagamento.fatura.parcela.valor)}</p>}
      <Field label={pagamento?.pedidoId ? "Data do recebimento" : "Data do pagamento"}><input className="field" type="date" value={dataPagamento} onChange={(e) => setDataPagamento(e.target.value)} /></Field>
      <div className="mt-4 flex justify-end"><Button onClick={confirmarPagamento}>Salvar</Button></div>
    </Modal>
  </div>;
}

type Evento = { id: string; tipo: "pagar" | "receber"; titulo: string; valor: number; feito: boolean; atrasado: boolean };
function Calendario({ mes, hoje, faturas, pagamentos, pago, receitas, total, nome }: { mes: string; hoje: string; faturas: Fatura[]; pagamentos: Fatura[]; pago: number; receitas: ReturnType<typeof receitasDoMes>; total: (o: ReturnType<typeof receitasDoMes>[number]) => number; nome: (id: string) => string }) {
  const [ano, m] = mes.split("-").map(Number);
  const dias = new Date(Date.UTC(ano ?? 0, m ?? 0, 0)).getUTCDate();
  const inicio = new Date(Date.UTC(ano ?? 0, (m ?? 1) - 1, 1)).getUTCDay();
  const porDia = new Map<string, Evento[]>();
  const add = (data: string, e: Evento) => porDia.set(data, [...(porDia.get(data) ?? []), e]);
  faturas.forEach((f, i) => add(f.parcela.vencimento, { id: `f${i}`, tipo: "pagar", titulo: f.conta.descricao, valor: f.parcela.valor, feito: f.parcela.paga, atrasado: !f.parcela.paga && f.parcela.vencimento < hoje }));
  pagamentos.forEach((f, i) => add((f.parcela.dataPagamento || f.parcela.vencimento).slice(0, 10), { id: `p${i}`, tipo: "pagar", titulo: f.conta.descricao, valor: f.parcela.valor, feito: true, atrasado: false }));
  receitas.forEach((o) => { const d = (o.pago ? o.dataPagamento || o.data : o.data); add(d.slice(0, 10), { id: o.id, tipo: "receber", titulo: `#${o.numero} ${nome(o.clienteId)}`, valor: total(o), feito: !!o.pago, atrasado: false }); });
  const celulas = [...Array(inicio).fill(null), ...Array.from({ length: dias }, (_, i) => i + 1)];
  const recebido = receitas.filter((o) => o.pago).reduce((s, o) => s + total(o), 0);
  return <div>
    <div className="mb-3 flex flex-wrap gap-4 text-xs text-muted-foreground">
      <span className="flex items-center gap-1"><ArrowUpRight size={14} className="text-destructive" />A pagar</span>
      <span className="flex items-center gap-1"><ArrowDownLeft size={14} className="text-success" />A receber</span>
      <span className="flex items-center gap-1"><CheckCircle2 size={14} />Pago / recebido</span>
      <span className="flex items-center gap-1"><Clock size={14} />Pendente</span>
    </div>
    <div className="grid grid-cols-7 gap-1 text-xs">
      {["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"].map((d) => <div key={d} className="p-1 text-center font-semibold text-muted-foreground">{d}</div>)}
      {celulas.map((dia, i) => {
        if (dia === null) return <div key={`v${i}`} />;
        const data = `${mes}-${String(dia).padStart(2, "0")}`;
        const evs = porDia.get(data) ?? [];
        return <div key={data} className={`min-h-24 min-w-0 rounded-md border p-1 ${data === hoje ? "border-primary" : ""}`}>
          <div className="mb-1 font-semibold">{dia}</div>
          {evs.map((e) => <div key={e.id} title={`${e.titulo} · ${brl(e.valor)}`} className={`mb-1 flex items-center gap-1 truncate rounded px-1 py-0.5 ${e.feito ? "bg-muted text-muted-foreground line-through" : e.tipo === "receber" ? "bg-success/15 text-success" : e.atrasado ? "bg-destructive/15 text-destructive" : "bg-warning/15 text-foreground"}`}>
            {e.feito ? <CheckCircle2 size={12} className="shrink-0" /> : e.tipo === "receber" ? <ArrowDownLeft size={12} className="shrink-0" /> : <ArrowUpRight size={12} className="shrink-0" />}
            <span className="truncate">{e.titulo}</span><span className="ml-auto shrink-0 font-semibold">{brl(e.valor)}</span>
          </div>)}
        </div>;
      })}
    </div>
    <div className="mt-4 grid gap-4 border-t pt-4 sm:grid-cols-2" aria-label="Resumo do mês">
      <div><p className="text-sm text-muted-foreground">Total pago no mês</p><p className="text-2xl font-semibold text-success">{brl(pago)}</p></div>
      <div><p className="text-sm text-muted-foreground">Total recebido no mês</p><p className="text-2xl font-semibold text-success">{brl(recebido)}</p></div>
    </div>
  </div>;
}
