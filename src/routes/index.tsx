import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState, type ComponentType, type ReactNode } from "react";
import {
  AlertTriangle, ArrowDownLeft, ArrowUpRight, BellRing, CalendarDays, CheckCircle2,
  ChevronLeft, ChevronRight, CircleDollarSign, ClipboardList, Clock3, FileText,
  Plus, Receipt, TrendingUp, WalletCards,
} from "lucide-react";
import { PageHeader, Badge } from "@/components/kit";
import { SaudeFinanceira } from "@/components/saude-financeira";
import { DiagnosticoMarkup } from "@/components/diagnostico-markup";
import { EvolucaoFinanceira, TicketMedioMensal } from "@/components/painel-graficos";
import { alertasPainel, deslocarReferencia, evolucaoPainel, PERIODO_PADRAO, resumoPainel, ticketMedioAnual, validarIntervaloPainel, intervaloPainel, type AlertaPainel, type PeriodoPainel } from "@/lib/painel";
import { z } from "zod";
import { dataValida } from "@/lib/financeiro";
import { brl, dataBR, saldoOrc, useDB } from "@/lib/store";

export const Route = createFileRoute("/")({
  staticData: { sitemap: true },
  validateSearch: z.object({ periodo: z.string().optional(), referencia: z.string().optional(), inicio: z.string().optional(), fim: z.string().optional() }),
  head: () => ({
    meta: [
      { title: "Painel gerencial — Gestão Gráfica" },
      { name: "description", content: "Indicadores de vendas, caixa, despesas, orçamentos e vencimentos da gráfica em um painel gerencial completo." },
      { property: "og:title", content: "Painel gerencial — Gestão Gráfica" },
      { property: "og:description", content: "Acompanhe faturamento, recebimentos, despesas, pedidos e vencimentos por período." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Painel,
});

const PERIODOS: { id: PeriodoPainel; label: string }[] = [
  { id: "dia", label: "Dia" },
  { id: "semana", label: "Semana" },
  { id: "mes", label: "Mês" },
  { id: "trimestre", label: "Trimestre" },
  { id: "ano", label: "Ano" },
];

type Icone = ComponentType<{ size?: number; className?: string }>;
type CartaoProps = {
  label: string;
  valor: string;
  sub: string;
  icon: Icone;
  to: "/orcamentos" | "/pedidos" | "/financeiro";
  tom?: "primary" | "success" | "warning" | "danger";
};

function CartaoIndicador({ label, valor, sub, icon: Icon, to, tom = "primary" }: CartaoProps) {
  const tons = {
    primary: "bg-primary/10 text-primary",
    success: "bg-success/15 text-success",
    warning: "bg-warning/20 text-foreground",
    danger: "bg-destructive/10 text-destructive",
  };
  return (
    <Link to={to} className="card-glow group p-5 transition duration-200 hover:-translate-y-0.5 hover:border-primary/40">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-muted-foreground">{label}</p>
          <p className="mt-2 break-words font-display text-2xl font-bold tracking-tight">{valor}</p>
        </div>
        <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${tons[tom]}`}><Icon size={19} /></span>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{sub}</p>
    </Link>
  );
}

function TituloSecao({ eyebrow, title, sub, children }: { eyebrow?: string; title: string; sub?: string; children?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
      <div>
        {eyebrow && <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.16em] text-primary">{eyebrow}</p>}
        <h2 className="text-lg font-semibold tracking-tight">{title}</h2>
        {sub && <p className="mt-1 text-xs text-muted-foreground">{sub}</p>}
      </div>
      {children}
    </div>
  );
}

function AlertaItem({ alerta }: { alerta: AlertaPainel }) {
  const Icon = alerta.tipo === "pagar" ? ArrowUpRight : alerta.tipo === "receber" ? ArrowDownLeft : Clock3;
  const conteudo = (
    <>
      <span className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg ${alerta.nivel === "atrasado" ? "bg-destructive/10 text-destructive" : alerta.nivel === "proximo" ? "bg-warning/20 text-foreground" : "bg-primary/10 text-primary"}`}>
        <Icon size={16} />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-sm font-semibold">{alerta.titulo}</span>
        <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">{alerta.detalhe}</span>
      </span>
      <span className="shrink-0 text-right">
        <span className="block text-sm font-bold">{brl(alerta.valor)}</span>
        <span className="text-[11px] text-muted-foreground">{dataBR(alerta.data)}</span>
      </span>
    </>
  );
  const classes = "flex items-start gap-3 rounded-xl border bg-background/60 p-3 transition hover:border-primary/40";
  if (alerta.tipo === "pagar") return <Link to="/financeiro" className={classes}>{conteudo}</Link>;
  if (alerta.tipo === "receber") return <Link to="/pedidos" className={classes}>{conteudo}</Link>;
  return <Link to="/orcamentos" className={classes}>{conteudo}</Link>;
}

function Painel() {
  const db = useDB();
  const search = Route.useSearch();
  const navigate = Route.useNavigate();
  const personalizado = search.periodo === "personalizado";
  const periodo = PERIODOS.find((p) => p.id === search.periodo)?.id ?? PERIODO_PADRAO;
  // Same fixed date as the server snapshot until hydrated: server clocks differ and broke hydration.
  const [hoje, setHoje] = useState("2026-01-01");
  useEffect(() => { setHoje(new Date().toISOString().slice(0, 10)); }, []);
  const referencia = search.referencia && dataValida(search.referencia) ? search.referencia : hoje;
  const setReferencia = (data: string) => { void navigate({ to: ".", search: (prev) => ({ ...prev, referencia: data }), replace: true }); };
  const [inicioDigitado, setInicioDigitado] = useState("");
  const [fimDigitado, setFimDigitado] = useState("");
  const [erroPeriodo, setErroPeriodo] = useState("");
  const intervaloPadrao = intervaloPainel(periodo, referencia);
  const inicio = search.inicio && dataValida(search.inicio) ? search.inicio : intervaloPadrao.inicio;
  const fim = search.fim && dataValida(search.fim) ? search.fim : intervaloPadrao.fim;
  const intervaloCustom = personalizado && inicio <= fim ? { inicio, fim } : undefined;
  useEffect(() => { setInicioDigitado(inicio); setFimDigitado(fim); setErroPeriodo(""); }, [inicio, fim]);
  const setPeriodo = (valor: PeriodoPainel | "personalizado") => {
    setErroPeriodo("");
    void navigate({ to: ".", search: { periodo: valor, referencia, ...(valor === "personalizado" ? { inicio: intervaloPadrao.inicio, fim: intervaloPadrao.fim } : {}) }, replace: true });
  };
  const aplicarPeriodo = () => {
    try {
      const intervalo = validarIntervaloPainel(inicioDigitado, fimDigitado);
      setErroPeriodo("");
      void navigate({ to: ".", search: { periodo: "personalizado", referencia: intervalo.inicio, ...intervalo }, replace: true });
    } catch (erro) { setErroPeriodo(erro instanceof Error ? erro.message : "Confira as datas."); }
  };
  const [filtroAlerta, setFiltroAlerta] = useState<"todos" | "pagar" | "receber">("todos");
  const resumo = resumoPainel(db, periodo, referencia, intervaloCustom);
  const evolucao = evolucaoPainel(db, periodo, referencia, intervaloCustom);
  const ticket = ticketMedioAnual(db, referencia, intervaloCustom);
  const mesReferencia = ticket.meses[Number(referencia.slice(5, 7)) - 1];
  const nome = (id: string) => db.pessoas.find((p) => p.id === id)?.nome ?? "Cliente não identificado";
  const alertas = alertasPainel(db, hoje, nome).filter((a) => !intervaloCustom || (a.data >= intervaloCustom.inicio && a.data <= intervaloCustom.fim));
  const alertasFiltrados = alertas.filter((a) => filtroAlerta === "todos" || a.tipo === filtroAlerta);
  const intervaloTexto = resumo.intervalo.inicio === resumo.intervalo.fim
    ? dataBR(resumo.intervalo.inicio)
    : `${dataBR(resumo.intervalo.inicio)} — ${dataBR(resumo.intervalo.fim)}`;
  const percentualFixa = resumo.despesas.total > 0 ? resumo.despesas.fixa / resumo.despesas.total * 100 : 0;
  const taxaAprovacao = resumo.criados > 0 ? resumo.aprovados / resumo.criados * 100 : 0;

  return (
    <div>
      <PageHeader title={`Olá, ${db.empresa.nomeFantasia || db.empresa.nome}`} sub="Sua central de vendas, produção e caixa.">
        <Link to="/orcamentos/$id" params={{ id: "novo" }} className="btn btn-primary"><Plus size={16} />Novo orçamento</Link>
      </PageHeader>

      <section className="card-glow mb-6 p-4 md:p-5" aria-label="Filtro do painel">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="flex max-w-full gap-1 overflow-x-auto rounded-xl bg-muted p-1" role="group" aria-label="Período de análise">
            {PERIODOS.map((p) => (
              <button key={p.id} type="button" aria-pressed={!personalizado && periodo === p.id} onClick={() => setPeriodo(p.id)}
                className={`shrink-0 rounded-lg px-4 py-2 text-sm font-semibold transition ${!personalizado && periodo === p.id ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>
                {p.label}
              </button>
            ))}
            <button type="button" aria-pressed={personalizado} onClick={() => setPeriodo("personalizado")} className={`shrink-0 rounded-lg px-4 py-2 text-sm font-semibold transition ${personalizado ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}>Personalizado</button>
          </div>
          {!personalizado && <div className="flex flex-wrap items-center gap-2">
            <button className="btn btn-ghost px-2.5" aria-label="Período anterior" title="Período anterior" onClick={() => setReferencia(deslocarReferencia(referencia, periodo, -1))}><ChevronLeft size={17} /></button>
            <label className="relative min-w-0 flex-1 sm:flex-none">
              <CalendarDays size={15} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input aria-label="Data de referência" className="field w-full pl-9 sm:w-40" type="date" value={referencia} onChange={(e) => { if (e.target.value) setReferencia(e.target.value); }} />
            </label>
            <button className="btn btn-ghost px-2.5" aria-label="Próximo período" title="Próximo período" onClick={() => setReferencia(deslocarReferencia(referencia, periodo, 1))}><ChevronRight size={17} /></button>
            <button className="btn btn-ghost" onClick={() => setReferencia(hoje)}>Hoje</button>
          </div>}
        </div>
        {personalizado && <form className="mt-4" onSubmit={(e) => { e.preventDefault(); aplicarPeriodo(); }} noValidate>
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] sm:items-end">
            <label className="min-w-0 text-xs font-semibold">Data inicial<input className="field mt-1 w-full min-w-0" type="date" value={inicioDigitado} onChange={(e) => setInicioDigitado(e.target.value)} aria-describedby={erroPeriodo ? "erro-periodo" : undefined} /></label>
            <label className="min-w-0 text-xs font-semibold">Data final<input className="field mt-1 w-full min-w-0" type="date" value={fimDigitado} onChange={(e) => setFimDigitado(e.target.value)} aria-describedby={erroPeriodo ? "erro-periodo" : undefined} /></label>
            <button type="submit" className="btn btn-primary"><CalendarDays size={16} />Aplicar período</button>
          </div>
          {erroPeriodo && <p id="erro-periodo" role="alert" className="mt-2 text-sm text-destructive">{erroPeriodo}</p>}
          <p className="mt-2 text-xs text-muted-foreground">Inclui a data inicial e a data final. Clique em Aplicar período para atualizar a análise.</p>
        </form>}
        <p className="mt-3 border-t pt-3 text-xs text-muted-foreground">Exibindo <strong className="text-foreground">{intervaloTexto}</strong> · faturamento pela data do pedido e caixa pela data da baixa.</p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" aria-label="Indicadores principais">
        <CartaoIndicador label="Faturamento realizado" valor={brl(resumo.faturamento)} sub={`${resumo.aprovados} ${resumo.aprovados === 1 ? "pedido aprovado" : "pedidos aprovados"} no período`} icon={TrendingUp} to="/pedidos" />
        <CartaoIndicador label="Orçamentos em aberto" valor={brl(resumo.orcamentosAbertos.valor)} sub={`${resumo.orcamentosAbertos.quantidade} aguardando decisão ou envio`} icon={FileText} to="/orcamentos" />
        <CartaoIndicador label="Pedidos em andamento" valor={String(resumo.pedidosAndamento.quantidade)} sub={`${brl(resumo.pedidosAndamento.valor)} em pedidos não entregues`} icon={ClipboardList} to="/pedidos" />
        <CartaoIndicador label="Valores recebidos" valor={brl(resumo.recebido)} sub={`${resumo.quantidadeRecebimentos} recebimentos no período, incluindo parciais`} icon={CircleDollarSign} to="/financeiro" tom="success" />
        <CartaoIndicador label="Valores a receber" valor={brl(resumo.aReceber)} sub={`${resumo.quantidadeReceber} pedidos com saldo em aberto`} icon={WalletCards} to="/pedidos" tom="warning" />
        <CartaoIndicador label="Valores a pagar" valor={brl(resumo.aPagar)} sub={`${resumo.quantidadePagar} vencimentos em aberto no período`} icon={Receipt} to="/financeiro" tom="danger" />
      </section>

      <section className="mt-6 grid gap-6 xl:grid-cols-[minmax(0,1.65fr)_minmax(340px,1fr)]">
        <div className="card-glow min-w-0 p-5 md:p-6">
          <TituloSecao eyebrow="Financeiro" title="Evolução financeira" sub="Faturamento, recebimentos e pagamentos ao longo do período.">
            <div className="text-right">
              <p className="text-xs text-muted-foreground">Resultado de caixa</p>
              <p className={`font-display text-xl font-bold ${resumo.resultado < 0 ? "text-destructive" : "text-success"}`}>{brl(resumo.resultado)}</p>
            </div>
          </TituloSecao>
          <div className="mb-2 flex flex-wrap gap-4 text-xs text-muted-foreground">
            <span className="flex items-center gap-1.5"><span className="h-0.5 w-4 bg-primary" />Faturamento</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-success" />Recebido</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-warning" />Pago</span>
          </div>
          <EvolucaoFinanceira dados={evolucao} />
        </div>

        <div className="card-glow min-w-0 p-5 md:p-6">
          <TituloSecao eyebrow="Atenção necessária" title="Central de alertas" sub={personalizado ? "Alertas com data dentro do período selecionado." : "Vencidos, próximos 7 dias e recebimentos pendentes."}>
            <span className={`grid size-10 place-items-center rounded-xl ${alertas.length ? "bg-destructive/10 text-destructive" : "bg-success/15 text-success"}`}><BellRing size={19} /></span>
          </TituloSecao>
          <div className="mb-4 flex gap-1 rounded-lg bg-muted p-1" role="group" aria-label="Filtrar alertas">
            {([{ id: "todos", label: "Todos" }, { id: "pagar", label: "A pagar" }, { id: "receber", label: "A receber" }] as const).map((f) => (
              <button key={f.id} onClick={() => setFiltroAlerta(f.id)} aria-pressed={filtroAlerta === f.id} className={`flex-1 rounded-md px-2 py-1.5 text-xs font-semibold ${filtroAlerta === f.id ? "bg-card shadow-sm" : "text-muted-foreground"}`}>{f.label}</button>
            ))}
          </div>
          <div className="space-y-2">
            {alertasFiltrados.slice(0, 6).map((alerta) => <AlertaItem key={alerta.id} alerta={alerta} />)}
            {!alertasFiltrados.length && <div className="grid min-h-48 place-items-center rounded-xl border border-dashed p-6 text-center"><div><CheckCircle2 size={28} className="mx-auto mb-3 text-success" /><p className="font-semibold">Tudo em dia por aqui</p><p className="mt-1 text-xs text-muted-foreground">Nenhum alerta nesta categoria.</p></div></div>}
          </div>
          {alertasFiltrados.length > 6 && <p className="mt-3 text-center text-xs text-muted-foreground">+ {alertasFiltrados.length - 6} outros alertas</p>}
        </div>
      </section>

      <section className="card-glow mt-6 p-5 md:p-6" aria-label="Ticket médio mensal">
        <TituloSecao eyebrow="Comercial" title={personalizado ? "Ticket médio por mês · período selecionado" : `Ticket médio por mês · ${ticket.ano}`} sub="Faturamento dos pedidos aprovados dividido pela quantidade de pedidos, pela data do pedido.">
          <div className="flex flex-wrap gap-5 text-left sm:text-right">
            <div>
              <p className="text-xs text-muted-foreground">{personalizado ? "Ticket médio do período" : `Ticket médio de ${mesReferencia?.nome ?? "mês selecionado"}`}</p>
              <p className="font-display text-xl font-bold text-primary">{brl(personalizado ? ticket.ticketMedio : mesReferencia?.ticketMedio ?? 0)}</p>
              <p className="text-[11px] text-muted-foreground">{personalizado ? ticket.pedidos : mesReferencia?.pedidos ?? 0} pedidos aprovados</p>
            </div>
            {!personalizado && <div>
              <p className="text-xs text-muted-foreground">Média geral do ano</p>
              <p className="font-display text-xl font-bold">{brl(ticket.ticketMedio)}</p>
              <p className="text-[11px] text-muted-foreground">{ticket.pedidos} {ticket.pedidos === 1 ? "pedido aprovado" : "pedidos aprovados"}</p>
            </div>}
          </div>
        </TituloSecao>
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-primary" />Ticket médio mensal</span>
          <span>{personalizado ? intervaloTexto : `Janeiro a dezembro de ${ticket.ano}`}</span>
        </div>
        <div className="overflow-x-auto">
          <TicketMedioMensal dados={ticket.meses} personalizado={personalizado} />
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Passe o cursor ou toque em uma barra para ver o faturamento e a quantidade de pedidos do mês.</p>
      </section>

      <section className="mt-6 grid gap-6 lg:grid-cols-2 2xl:grid-cols-3">
        <div className="card-glow p-5 md:p-6">
          <TituloSecao eyebrow="Despesas" title="Composição por vencimento" sub="Contas fixas e variáveis com vencimento no período." />
          <div className="flex items-center gap-5">
            <div className="relative grid size-32 shrink-0 place-items-center rounded-full" style={{ background: resumo.despesas.total ? `conic-gradient(var(--primary) 0 ${percentualFixa}%, var(--warning) ${percentualFixa}% 100%)` : "var(--muted)" }}>
              <div className="grid size-20 place-items-center rounded-full bg-card text-center"><div><p className="text-[10px] text-muted-foreground">Total</p><p className="text-xs font-bold">{brl(resumo.despesas.total)}</p></div></div>
            </div>
            <div className="min-w-0 flex-1 space-y-3 text-sm">
              <div className="flex items-center justify-between gap-2"><span className="flex items-center gap-2 text-muted-foreground"><span className="size-2.5 rounded-full bg-primary" />Fixas</span><strong>{brl(resumo.despesas.fixa)}</strong></div>
              <div className="flex items-center justify-between gap-2"><span className="flex items-center gap-2 text-muted-foreground"><span className="size-2.5 rounded-full bg-warning" />Variáveis</span><strong>{brl(resumo.despesas.variavel)}</strong></div>
              <p className="border-t pt-3 text-xs text-muted-foreground">{percentualFixa.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}% das despesas são fixas.</p>
            </div>
          </div>
          {resumo.despesas.principais.length > 0 && <div className="mt-5 border-t pt-4"><p className="mb-3 text-xs font-semibold text-muted-foreground">Maiores despesas</p>{resumo.despesas.principais.map((d) => <div key={d.nome} className="flex justify-between gap-3 py-1 text-xs"><span className="truncate">{d.nome}</span><strong className="shrink-0">{brl(d.valor)}</strong></div>)}</div>}
        </div>

        <div className="card-glow p-5 md:p-6">
          <TituloSecao eyebrow="Comercial" title="Funil de orçamentos" sub="Orçamentos criados no período e suas decisões.">
            <div className="text-right"><p className="text-xs text-muted-foreground">Taxa de aprovação</p><p className="font-display text-xl font-bold text-primary">{taxaAprovacao.toLocaleString("pt-BR", { maximumFractionDigits: 0 })}%</p></div>
          </TituloSecao>
          <div className="space-y-4">
            {[
              { label: "Orçamentos criados", valor: resumo.criados, cor: "bg-primary" },
              { label: "Aguardando decisão", valor: resumo.pendentes, cor: "bg-warning" },
              { label: "Aprovados", valor: resumo.aprovados, cor: "bg-success" },
              { label: "Recusados", valor: resumo.recusados, cor: "bg-destructive" },
            ].map((item) => {
              const largura = resumo.criados ? item.valor / resumo.criados * 100 : 0;
              return <div key={item.label}><div className="mb-1.5 flex justify-between text-sm"><span className="text-muted-foreground">{item.label}</span><strong>{item.valor}</strong></div><div className="h-2 overflow-hidden rounded-full bg-muted"><div className={`h-full rounded-full ${item.cor}`} style={{ width: `${largura}%` }} /></div></div>;
            })}
          </div>
          <Link to="/orcamentos" className="btn btn-ghost mt-6 w-full">Ver todos os orçamentos</Link>
        </div>

        <div className="card-glow p-5 md:p-6 lg:col-span-2 2xl:col-span-1">
          <TituloSecao eyebrow="Recebimentos" title="Contas a receber" sub="Saldos dos pedidos aprovados no período.">
            <Badge tone="warning">{resumo.quantidadeReceber} em aberto</Badge>
          </TituloSecao>
          <div className="space-y-1">
            {resumo.contasReceber.slice(0, 5).map((o) => (
              <Link key={o.id} to="/orcamentos/$id" params={{ id: o.id }} className="flex items-center gap-3 rounded-lg px-2 py-2.5 transition hover:bg-muted">
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-warning/15 text-foreground"><ArrowDownLeft size={16} /></span>
                <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{nome(o.clienteId)}</span><span className="text-xs text-muted-foreground">Pedido #{o.numero} · {o.pagamento?.forma || "Forma não informada"}</span></span>
                <strong className="shrink-0 text-sm">{brl(saldoOrc(db, o))}</strong>
              </Link>
            ))}
            {!resumo.contasReceber.length && <div className="grid min-h-40 place-items-center rounded-xl border border-dashed p-5 text-center"><div><CheckCircle2 size={26} className="mx-auto mb-2 text-success" /><p className="text-sm font-semibold">Nenhum saldo em aberto</p><p className="mt-1 text-xs text-muted-foreground">Os pedidos deste período estão recebidos.</p></div></div>}
          </div>
          {resumo.contasReceber.length > 0 && <Link to="/pedidos" className="btn btn-ghost mt-4 w-full">Abrir pedidos aprovados</Link>}
        </div>
      </section>

      <div className="mt-8 border-t pt-8">{personalizado && <p className="mb-4 text-xs text-muted-foreground">Análises independentes abaixo: Saúde financeira usa seu próprio seletor de mês; o diagnóstico usa as configurações de precificação.</p>}<SaudeFinanceira /></div>
      <div className="mt-6"><DiagnosticoMarkup mostrarFaturamentoMinimo={false} /></div>
      {alertas.some((a) => a.nivel === "atrasado") && <p className="mt-4 flex items-center gap-2 text-xs text-muted-foreground"><AlertTriangle size={14} className="text-destructive" />Regularize primeiro os alertas vermelhos para manter o caixa sob controle.</p>}
    </div>
  );
}
