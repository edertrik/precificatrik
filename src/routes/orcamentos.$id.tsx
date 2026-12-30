import { enviarAvisoPronto } from "@/lib/aviso-pronto";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ImagePlus, Trash2, Plus, Printer, Download, CheckCircle2, MessageCircle, Save, Link2, Search as SearchIcon, UserPlus, Pencil, X } from "lucide-react";
import { useServerFn } from "@tanstack/react-start";
import { companyDetails } from "@/lib/company";
import { compartilharOrcamento, verOrcamento } from "@/lib/orcamento-online.functions";
import { toast } from "sonner";
import { Field, PageHeader, match } from "@/components/kit";
import { NovoClienteModal } from "@/components/cliente-form";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { analiseLinha, rentabilidadeOrc } from "@/lib/rentabilidade";
import { QuotePrint } from "@/components/quote-print";
import { baixarPdfOrcamento } from "@/lib/pdf-orcamento";
import { ComposicaoPreco } from "@/components/composicao-preco";
import { ConsumoMaterial } from "@/components/consumo-material";
import { camposBuscaPessoa, ativo, materiaisLinha, brl, dataBR, precoUnit, precoBase, cobraPorM2, ajustarSubtotal, subtotal, totalItens, totalOrc, saldoOrc, FORMAS_PAGAMENTO, TIPOS_ENTREGA, congelarOrcamento, revisarOrcamento, liberarEdicaoPedido, salvarAlteracaoPedido, proximoNumeroOrcamento, uid, update, compactarLayouts, useDB, type LinhaOrc, type Orcamento } from "@/lib/store";

export const Route = createFileRoute("/orcamentos/$id")({
  staticData: { sitemap: false },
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
  const [buscaCliente, setBuscaCliente] = useState("");
  const [novoCliente, setNovoCliente] = useState<{ aberto: boolean; nome: string }>({ aberto: false, nome: "" });
  /** Versão aprovada guardada enquanto o pedido está aberto pelo botão Editar. */
  const [edicao, setEdicao] = useState<Orcamento | null>(null);

  useEffect(() => {
    if (orc) return;
    const ex = db.orcamentos.find((o) => o.id === id);
    if (ex) setOrc(structuredClone(ex));
    else if (id === "novo") {
      const numero = proximoNumeroOrcamento(db);
      setOrc({ id: uid(), numero, clienteId: "", data: new Date().toISOString().slice(0, 10), status: "rascunho", linhas: [novaLinha()], pago: false });
    }
  }, [db, id, orc]);

  const ver = useServerFn(verOrcamento);
  const compartilhar = useServerFn(compartilharOrcamento);
  const token = orc?.linkToken;
  const decidido = !!orc?.decisao;
  useEffect(() => {
    if (!token || decidido) return;
    ver({ data: { token } }).then((r) => {
      if (!r?.decisao || !r.decididoEm) return;
      const decisao = { status: r.decisao, em: r.decididoEm, nome: r.nome ?? "", comentario: r.comentario ?? undefined };
      const fix = (d: typeof db, x: Orcamento) => { const n = { ...x, status: r.decisao!, decisao }; return r.decisao === "aprovado" ? congelarOrcamento(d, n) : n; };
      setOrc((o) => (o ? fix(db, o) : o));
      update((d) => ({ ...d, orcamentos: d.orcamentos.map((x) => (x.linkToken === token ? fix(d, x) : x)) }));
      toast.info(`Cliente ${r.decisao === "aprovado" ? "aprovou" : "recusou"} o orçamento`);
    }).catch(() => undefined);
  }, [token, decidido, ver]);

  if (!orc) return <p className="text-muted-foreground">Carregando...</p>;

  const setLinha = (lid: string, patch: Partial<LinhaOrc>) =>
    setOrc({ ...orc, linhas: orc.linhas.map((l) => (l.id === lid ? { ...l, ...patch } : l)) });
  const itens = totalItens(db, orc);
  const total = totalOrc(db, orc);
  const saldo = saldoOrc(db, orc);
  const pag = orc.pagamento ?? { forma: "" as const, entrada: 0 };
  const ent = orc.entrega ?? { tipo: "" as const, valor: 0 };
  const instalacao = ent.tipo === "Instalação Trik";
  const criacao = orc.criacao ?? 0;
  const cliente = db.pessoas.find((p) => p.id === orc.clienteId);
  const clientesFiltrados = db.pessoas
    .filter((p) => p.tipo === "cliente")
    .filter((p) => match(buscaCliente, ...camposBuscaPessoa(p)));

  const ro = orc.status === "aprovado" && !edicao;
  const ultimaAlteracao = orc.alteracoes?.at(-1);
  const salvar = (status = orc.status): Orcamento | null => {
    if (!orc.clienteId) { toast.error("Selecione o cliente"); return null; }
    const o = edicao ? salvarAlteracaoPedido(db, edicao, orc, new Date().toISOString()) : status === "aprovado" ? congelarOrcamento(db, { ...orc, status }) : { ...orc, status };
    const gravar = () => update((d) => ({ ...d, orcamentos: d.orcamentos.some((x) => x.id === o.id) ? d.orcamentos.map((x) => (x.id === o.id ? o : x)) : [...d.orcamentos, o] }));
    try {
      gravar();
    } catch {
      setOrc(o);
      toast.loading("Liberando espaço: diminuindo imagens antigas…", { id: "espaco" });
      void compactarLayouts().then(() => {
        try { gravar(); setEdicao(null); toast.success("Orçamento salvo", { id: "espaco" }); }
        catch { toast.error("Sem espaço para salvar. Exclua (×) algumas imagens de layout de orçamentos antigos e tente de novo.", { id: "espaco", duration: 10000 }); }
      });
      return null;
    }
    if (edicao) { setEdicao(null); if (o === edicao) toast.info("Nenhuma alteração feita no pedido"); else toast.success("Alteração salva com a data de hoje"); }
    setOrc(o);
    if (id === "novo") nav({ to: "/orcamentos/$id", params: { id: o.id }, replace: true });
    return o;
  };


  const linkCliente = async () => {
    const salvo = salvar(orc.status === "rascunho" ? "enviado" : orc.status);
    if (!salvo) return;
    const total = totalOrc(db, salvo), saldo = saldoOrc(db, salvo);
    const pag = salvo.pagamento ?? { forma: "" as const, entrada: 0 };
    const ent = salvo.entrega ?? { tipo: "" as const, valor: 0 };
    const criacao = salvo.criacao ?? 0;
    const e = companyDetails(db.empresa);
    const snapshot = {
      numero: salvo.numero, data: dataBR(salvo.data), cliente: cliente?.nome ?? "", descricao: salvo.descricao ?? "", total: Math.round(total * 100) / 100,
      extras: [criacao > 0 && `Criação de arte: ${brl(criacao)}`, ent.tipo && `Entrega: ${ent.tipo}${ent.valor ? ` — ${brl(ent.valor)}` : ""}`, pag.forma && `Pagamento: ${pag.forma}${pag.forma === "Boleto parcelado" && pag.parcelas ? ` em ${pag.parcelas}x` : ""}`, pag.entrada ? `Entrada: ${brl(pag.entrada)} · Saldo a pagar: ${brl(saldo)}` : ""].filter(Boolean) as string[],
      empresa: { nome: e.nome, logo: e.logo, linhas: [e.nomeFantasia, ...e.registros, e.endereco, e.contatos].filter(Boolean) },
      linhas: salvo.linhas.map((l) => ({ quant: l.quant, unitario: precoUnit(db, l, pag.forma), subtotal: subtotal(db, l, pag.forma), dimensoes: `${l.altura} × ${l.largura} m`,
        descricao: [nomeDe(db.produtos, l.produtoId), materiaisLinha(l).map((m) => nomeDe(db.materiais, m)).join(" + "), nomeDe(db.processos, l.processoId), ...l.acabamentoIds.map((a) => nomeDe(db.acabamentos, a))].filter(Boolean).join(" · ") })),
    };
    try {
      const r = await compartilhar({ data: { token: salvo.linkToken, chave: salvo.linkChave, snapshot } });
      const o = { ...salvo, linkToken: r.token, linkChave: r.chave };
      update((d) => ({ ...d, orcamentos: d.orcamentos.map((x) => (x.id === o.id ? o : x)) }));
      setOrc(o);
      const url = `${window.location.origin}/aprovar/${r.token}`;
      await navigator.clipboard.writeText(url).catch(() => undefined);
      toast.success("Link copiado! Envie ao cliente para aprovar online.");
    } catch { toast.error("Não foi possível gerar o link."); }
  };

  const whatsapp = () => {
    const salvo = salvar(orc.status === "rascunho" ? "enviado" : orc.status);
    if (!salvo) return;
    const total = totalOrc(db, salvo), saldo = saldoOrc(db, salvo);
    const pag = salvo.pagamento ?? { forma: "" as const, entrada: 0 };
    const ent = salvo.entrega ?? { tipo: "" as const, valor: 0 };
    const criacao = salvo.criacao ?? 0;
    const txt = `*${db.empresa.nome}* - Orçamento #${salvo.numero}\n` + salvo.linhas.map((l, i) =>
      `${i + 1}. ${l.quant}x ${nomeDe(db.produtos, l.produtoId)} ${materiaisLinha(l).map((m) => nomeDe(db.materiais, m)).join(" + ")} ${l.altura}x${l.largura}m - ${brl(subtotal(db, l, pag.forma))}`).join("\n") + (criacao > 0 ? `\nCriação de arte: ${brl(criacao)}` : "") + (ent.tipo ? `\nEntrega: ${ent.tipo}${ent.valor ? " - " + brl(ent.valor) : ""}` : "") + (pag.forma ? `\nPagamento: ${pag.forma}` : "") + `\n*Total: ${brl(total)}*` + (pag.entrada ? `\nEntrada: ${brl(pag.entrada)}\n*Saldo: ${brl(saldo)}*` : "");
    const tel = (cliente?.telefone ?? "").replace(/\D/g, "");
    window.open(`https://wa.me/${tel ? "55" + tel : ""}?text=${encodeURIComponent(txt)}`, "_blank");
  };

  const avisarPronto = () => {
    const salvo = salvar();
    if (!salvo) return;
    const o = { ...salvo, avisadoEm: new Date().toISOString() };
    update((d) => ({ ...d, orcamentos: d.orcamentos.map((x) => (x.id === o.id ? { ...x, avisadoEm: o.avisadoEm } : x)) }));
    setOrc(o);
    const canal = enviarAvisoPronto(db, o);
    if (canal === "nenhum") toast.error("Cliente sem WhatsApp ou e-mail cadastrado.");
    else toast.success("Cliente avisado — pedido aguardando retirada");
  };

  const baixarPdf = async () => {
    const salvo = salvar();
    if (!salvo) return;
    try {
      await baixarPdfOrcamento(db, salvo);
    } catch {
      toast.error("Não foi possível gerar o PDF");
    }
  };

  const acoes = (<>
        {ro && <button className="btn btn-primary" title="Libera o pedido aprovado para alterar itens, quantidades ou valores" onClick={() => { setEdicao(orc); setOrc(liberarEdicaoPedido(db, orc)); }}><Pencil size={16} />Editar</button>}
        {edicao && <button className="btn btn-ghost" onClick={() => { setOrc(edicao); setEdicao(null); }}><X size={16} />Cancelar edição</button>}
        {!ro && <button className={`btn ${edicao ? "btn-primary" : "btn-ghost"}`} onClick={() => { const alterou = !!edicao; if (salvar() && !alterou) toast.success("Orçamento salvo"); }}><Save size={16} />{edicao ? "Salvar alteração" : "Salvar"}</button>}
        <button className="btn btn-ghost" onClick={linkCliente}><Link2 size={16} />Link de aprovação</button>
        <button className="btn btn-ghost" onClick={whatsapp}><MessageCircle size={16} />WhatsApp</button>
        <Button variant="secondary" onClick={async () => {
          if (!salvar()) return;
          await Promise.all(Array.from(document.querySelectorAll<HTMLImageElement>(".quote-print img")).map((img) => img.decode().catch(() => undefined)));
          window.print();
        }}><Printer size={16} />PDF</Button>
        <Button variant="outline" title="Salva o PDF do orçamento no computador ou no celular" onClick={baixarPdf}><Download size={16} />Baixar PDF</Button>
        <button className="btn btn-ghost" title="Avisa o cliente pelo WhatsApp que o pedido está pronto" onClick={avisarPronto}><MessageCircle size={16} />Avisar cliente</button>
        {orc.status === "aprovado" && !edicao && <button className="btn btn-ghost" title="Cria uma cópia editável e preserva esta versão" onClick={() => { const r = revisarOrcamento(db, orc); update((d) => ({ ...d, orcamentos: [...d.orcamentos, r] })); nav({ to: "/orcamentos/$id", params: { id: r.id } }); toast.success(`Revisão #${r.numero} criada`); }}><Plus size={16} />Nova revisão</button>}
        {orc.status !== "aprovado" && !orc.decisao && <button className="btn btn-primary" onClick={() => salvar("aprovado") && toast.success("Aprovado! Virou pedido em contas a receber")}><CheckCircle2 size={16} />Aprovar</button>}
  </>);

  return (
    <div>
      <PageHeader title={`Orçamento #${orc.numero}`} sub={`Status: ${orc.status}${ultimaAlteracao ? ` · Alterado em ${new Date(ultimaAlteracao).toLocaleDateString("pt-BR")}` : ""}`}>
        {acoes}
      </PageHeader>

      <QuotePrint db={db} orc={orc} />

      {orc.status === "aprovado" && <div className={`card-glow no-print mb-4 p-3 text-sm ${edicao ? "border-primary" : ""}`} role="status">
        {edicao ? <><strong>Editando pedido aprovado.</strong> Ao salvar, fica registrada a data de hoje como alteração; os itens que você não mexer mantêm o valor aprovado.</>
          : <><strong>Pedido aprovado — travado para edição.</strong> Use <strong>Editar</strong> para alterar itens, quantidades ou valores.</>}
        {!!orc.alteracoes?.length && <p className="mt-1 text-muted-foreground">Data do pedido: {dataBR(orc.data)} · Alterações: {orc.alteracoes.map((a) => new Date(a).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })).join(", ")}</p>}
      </div>}

      {orc.decisao && <div className={`card-glow no-print mb-4 p-4 ${orc.decisao.status === "aprovado" ? "border-primary" : "border-destructive"}`}>
        <strong>{orc.decisao.status === "aprovado" ? "Aprovado" : "Recusado"} pelo cliente</strong> em {new Date(orc.decisao.em).toLocaleString("pt-BR")} por {orc.decisao.nome}
        {orc.decisao.comentario && <p className="mt-1 text-sm text-muted-foreground">“{orc.decisao.comentario}”</p>}
      </div>}
      {orc.linkToken && !orc.decisao && <p className="no-print mb-4 text-sm text-muted-foreground">Link de aprovação: <a className="underline" href={`/aprovar/${orc.linkToken}`} target="_blank" rel="noreferrer">/aprovar/{orc.linkToken.slice(0, 8)}…</a> — aguardando resposta do cliente.</p>}

      <div className="card-glow no-print mb-4 grid gap-3 p-4 sm:grid-cols-3">
        <Field label="Cliente" className="sm:col-span-2">
          <div className="flex flex-wrap gap-2">
            <div className="relative min-w-[200px] flex-1">
              <SearchIcon size={14} className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                className="field pl-8"
                placeholder="Buscar cliente pelo nome..."
                aria-label="Buscar cliente"
                disabled={ro}
                value={buscaCliente}
                onChange={(e) => setBuscaCliente(e.target.value)}
              />
            </div>
            <button className="btn btn-primary whitespace-nowrap" disabled={ro} onClick={() => setNovoCliente({ aberto: true, nome: buscaCliente.trim() })}>
              <UserPlus size={16} />Cadastrar novo cliente
            </button>
          </div>
          {buscaCliente.trim() && <div className="mt-2 max-h-40 overflow-y-auto rounded-md border">
            {clientesFiltrados.map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => { setOrc({ ...orc, clienteId: p.id }); setBuscaCliente(""); }}
                className={`flex w-full items-center justify-between gap-2 px-3 py-1.5 text-left text-sm hover:bg-muted ${p.id === orc.clienteId ? "bg-primary/10 font-semibold text-primary" : ""}`}
              >
                <span>{p.nome}</span>
                <span className="truncate text-xs text-muted-foreground">{p.telefone || p.documento}</span>
              </button>
            ))}
            {!clientesFiltrados.length && (
              <p className="px-3 py-2 text-sm text-muted-foreground">
                {buscaCliente.trim() ? <>Nenhum cliente com “{buscaCliente.trim()}”.</> : "Nenhum cliente cadastrado ainda."} Use <strong>Cadastrar novo cliente</strong>.
              </p>
            )}
          </div>}
          {cliente && <div className="mt-3 space-y-1 border-t pt-3 text-sm" aria-label="Dados do cliente selecionado">
            <p className="font-semibold text-foreground">{cliente.nome}</p>
            {cliente.documento && <p className="text-muted-foreground">{cliente.pf ? "CPF" : "CNPJ"}: {cliente.documento}</p>}
            {cliente.contato && <p>Contato: {cliente.contato}</p>}
            <div className="flex flex-wrap gap-x-4 gap-y-1">
              {cliente.telefone && <a className="break-all text-primary underline" href={`tel:${cliente.telefone.replace(/\D/g, "")}`}>{cliente.telefone}</a>}
              {cliente.email && <a className="break-all text-primary underline" href={`mailto:${cliente.email}`}>{cliente.email}</a>}
            </div>
            {cliente.endereco && <p className="text-muted-foreground">{cliente.endereco}</p>}
          </div>}
        </Field>
        <Field label="Data"><input type="date" className="field" disabled={orc.status === "aprovado"} value={orc.data} onChange={(e) => setOrc({ ...orc, data: e.target.value })} /></Field>
      </div>

      <div className="card-glow no-print overflow-x-auto p-4">
        <table className="w-full min-w-[1100px] text-sm">
          <thead>
            <tr className="text-left text-xs font-semibold text-muted-foreground">
              <th className="p-1">Item</th><th className="p-1">Quant.</th><th className="p-1">Produto</th><th className="p-1">Material</th>
              <th className="p-1">Processo</th><th className="p-1">Acabamento</th><th className="p-1">Valor m² / un.</th><th className="p-1">Altura</th><th /><th className="p-1">Largura</th>
              <th className="p-1 text-right">Preço Unit.</th><th className="p-1 text-right">Sub Total</th><th className="no-print" />
            </tr>
          </thead>
          <tbody>
            {orc.linhas.map((l, i) => {
              const cat = (x?: { categoria?: string }) => (x?.categoria ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
              const catProd = cat(db.produtos.find((p) => p.id === l.produtoId));
              const mesmaCat = (x: { categoria?: string }) => !catProd || !cat(x) || cat(x) === catProd || cat(x).startsWith("tercei") || cat(x).startsWith("terceri");
              const selMats = materiaisLinha(l);
              const doProduto = (x: { produtos?: string[]; categoria?: string }) => (x.produtos?.length ? x.produtos.includes(l.produtoId) : mesmaCat(x));
              const mats = !l.produtoId ? [] : db.materiais.filter((m) => (ativo(m) || selMats.includes(m.id)) && doProduto(m));
              const procs = !l.produtoId ? [] : db.processos.filter((p) => (ativo(p) || p.id === l.processoId) && doProduto(p));
              const acabs = !l.produtoId ? [] : db.acabamentos.filter((a) => (ativo(a) || l.acabamentoIds.includes(a.id)) && doProduto(a));
              return (
                <tr key={l.id} className="align-top">
                  <td className="p-1 pt-3 text-center text-muted-foreground">{i + 1}</td>
                  <td className="w-16 p-1"><input aria-label="Quantidade" className="field" disabled={ro} type="number" min={1} value={l.quant} onChange={(e) => setLinha(l.id, { quant: +e.target.value })} /></td>
                  <td className="p-1"><select aria-label="Produto" className="field" disabled={ro} value={l.produtoId} onChange={(e) => setLinha(l.id, { produtoId: e.target.value, processoId: "", materialId: "", materiaisExtras: [], acabamentoIds: [] })}>
                    <option value="">—</option>{db.produtos.filter((p) => ativo(p) || p.id === l.produtoId).map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></td>
                  <td className="p-1"><Acabs disabled={ro} label="Material" vazio={l.produtoId ? "Nenhum material para este produto" : "Escolha o produto primeiro"} opts={mats} value={selMats} onChange={(v) => setLinha(l.id, { materialId: v[0] ?? "", materiaisExtras: v.slice(1) })} /><ConsumoMaterial db={db} l={l} /></td>
                  <td className="p-1"><select aria-label="Processo" className="field" disabled={ro} value={l.processoId} onChange={(e) => setLinha(l.id, { processoId: e.target.value })}>
                    <option value="">{selMats.length ? "—" : "Escolha o material"}</option>{procs.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}</select></td>
                  <td className="w-48 p-1"><Acabs disabled={ro} label="Acabamento" vazio={selMats.length ? "Nenhum acabamento para o material" : "Escolha o material primeiro"} opts={acabs} value={l.acabamentoIds} onChange={(v) => setLinha(l.id, { acabamentoIds: v })} /></td>
                  <td className="w-32 p-1">
                    <input aria-label="Valor do metro quadrado ou unitário" className={`field text-right ${l.precoManual !== undefined ? "border-primary" : ""}`} type="number" step="0.01" min={0} disabled={ro || !!l.congelado}
                      value={l.precoManual !== undefined ? Math.round(l.precoManual * 100) / 100 : precoBase(db, l, pag.forma)} onChange={(e) => setLinha(l.id, { precoManual: e.target.value === "" ? undefined : Math.max(0, +e.target.value) })} />
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{cobraPorM2(db, l) ? "por m²" : "por unidade · medidas só informativas"}{l.precoManual !== undefined && !l.congelado && <> · <button type="button" className="underline" onClick={() => setLinha(l.id, { precoManual: undefined })}>sugerido {brl(precoBase(db, { ...l, precoManual: undefined }, pag.forma))}</button></>}</p>
                    <ComposicaoPreco linha={l} forma={pag.forma} />
                  </td>
                  <td className="w-20 p-1"><input aria-label="Altura" className="field text-center" disabled={ro} type="number" step="0.01" value={l.altura} onChange={(e) => setLinha(l.id, { altura: +e.target.value })} /></td>
                  <td className="pt-3 text-muted-foreground">x</td>
                  <td className="w-20 p-1"><input aria-label="Largura" className="field text-center" disabled={ro} type="number" step="0.01" value={l.largura} onChange={(e) => setLinha(l.id, { largura: +e.target.value })} /></td>
                  <td className="p-1 pt-3 text-right">{brl(precoUnit(db, l, pag.forma))}</td>
                  <td className="w-32 min-w-32 p-1 text-right font-semibold"><div className="flex items-center gap-1"><SubtotalInput value={subtotal(db, l, pag.forma)} disabled={ro || !!l.congelado || l.quant <= 0 || (cobraPorM2(db, l) && (l.altura <= 0 || l.largura <= 0))} onChange={(valor) => setLinha(l.id, ajustarSubtotal(db, l, valor))} /><AlertaMargem db={db} l={l} forma={pag.forma} /></div></td>
                  <td className="no-print whitespace-nowrap p-1">
                    <LayoutBtn disabled={ro} value={l.layout} onChange={(v) => setLinha(l.id, { layout: v })} />
                    <button className="btn btn-danger px-2" aria-label="Excluir linha" disabled={ro} onClick={() => setOrc({ ...orc, linhas: orc.linhas.filter((x) => x.id !== l.id) })}><Trash2 size={18} /></button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div className="mt-4 flex items-center justify-between">
          <button className="btn btn-ghost no-print" disabled={ro} onClick={() => setOrc({ ...orc, linhas: [...orc.linhas, novaLinha()] })}><Plus size={16} />Adicionar linha</button>
          <div className="text-right"><div className="text-xs text-muted-foreground">Itens</div><div className="font-semibold">{brl(itens)}</div></div>
        </div>
        {orc.linhas.some((l) => l.layout) && (
          <div className="mt-4 flex flex-wrap gap-3">
            {orc.linhas.map((l, i) => l.layout && <figure key={l.id} className="relative text-xs"><button type="button" disabled={ro} aria-label={`Excluir layout item ${i + 1}`} className="no-print absolute -right-2 -top-2 grid h-6 w-6 place-items-center rounded-full bg-destructive text-xs font-bold text-destructive-foreground shadow" onClick={() => setLinha(l.id, { layout: undefined })}>×</button><img src={l.layout} alt={`Layout item ${i + 1}`} className="h-24 rounded border object-contain" /><figcaption>Item {i + 1}</figcaption></figure>)}
          </div>
        )}
      </div>

      <div className="card-glow no-print mt-4 grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Criação de arte (R$)"><input aria-label="Valor da criação de arte" className="field" disabled={ro} type="number" min={0} step="0.01" value={criacao || ""} onChange={(e) => setOrc({ ...orc, criacao: Math.max(0, +e.target.value) })} /></Field>
        <Field label="Entrega">
          <select aria-label="Entrega" className="field" disabled={ro} value={ent.tipo} onChange={(e) => setOrc({ ...orc, entrega: { ...ent, tipo: e.target.value as typeof ent.tipo } })}>
            <option value="">Selecione...</option>{TIPOS_ENTREGA.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
        <Field label={instalacao ? "Valor da instalação (R$)" : "Valor da entrega (R$)"}><input aria-label={instalacao ? "Valor da instalação" : "Valor da entrega"} className="field" disabled={ro} type="number" min={0} step="0.01" value={ent.valor || ""} onChange={(e) => setOrc({ ...orc, entrega: { ...ent, valor: Math.max(0, +e.target.value) } })} /></Field>
        <Field label="Forma de pagamento">
          <select aria-label="Forma de pagamento" className="field" disabled={ro} value={pag.forma} onChange={(e) => setOrc({ ...orc, pagamento: { ...pag, forma: e.target.value as typeof pag.forma } })}>
            <option value="">Selecione...</option>{FORMAS_PAGAMENTO.map((t) => <option key={t}>{t}</option>)}
          </select>
        </Field>
        {pag.forma === "Boleto parcelado" && <Field label="Nº de parcelas"><input aria-label="Nº de parcelas" className="field" disabled={ro} type="number" min={2} max={24} value={pag.parcelas ?? 2} onChange={(e) => setOrc({ ...orc, pagamento: { ...pag, parcelas: +e.target.value } })} /></Field>}
        <Field label="Valor de entrada (R$)"><input aria-label="Valor de entrada" className="field" disabled={ro} type="number" min={0} step="0.01" value={pag.entrada || ""} onChange={(e) => setOrc({ ...orc, pagamento: { ...pag, entrada: Math.max(0, +e.target.value) } })} /></Field>
        <div className="flex flex-col items-end justify-end gap-1 sm:col-span-2 lg:col-span-4">
          {(ent.valor > 0 || criacao > 0) && <span className="text-sm text-muted-foreground">Itens {brl(itens)}{ent.valor > 0 && ` + ${instalacao ? "instalação" : "entrega"} ${brl(ent.valor)}`}{criacao > 0 && ` + criação de arte ${brl(criacao)}`}</span>}
          <span className="text-sm">Total: <strong className="font-display text-2xl text-primary">{brl(total)}</strong></span>
          {pag.entrada > 0 && <span className="text-sm">Entrada {brl(pag.entrada)} · Saldo a pagar <strong>{brl(saldo)}</strong></span>}
        </div>
      </div>
      <Rentabilidade db={db} orc={orc} />

      <NovoClienteModal
        open={novoCliente.aberto}
        nomeInicial={novoCliente.nome}
        onClose={() => setNovoCliente({ aberto: false, nome: "" })}
        onSalvo={(p) => {
          setOrc((o) => (o ? { ...o, clienteId: p.id } : o));
          setBuscaCliente("");
        }}
      />
      <div className="no-print mt-6 flex flex-wrap justify-end gap-2">{acoes}</div>
    </div>
  );
}

const nomeDe = (arr: { id: string; nome: string }[], id: string) => arr.find((x) => x.id === id)?.nome ?? "";

function SubtotalInput({ value, disabled, onChange }: { value: number; disabled: boolean; onChange: (valor: number) => void }) {
  const [digitado, setDigitado] = useState<string | null>(null);
  return <input aria-label="Subtotal do item" className="field text-right" type="number" min={0} step="0.01" disabled={disabled}
    value={digitado ?? value} onFocus={() => setDigitado(String(value))} onBlur={() => setDigitado(null)}
    onChange={(e) => {
      setDigitado(e.target.value);
      if (e.target.value !== "" && Number.isFinite(e.target.valueAsNumber) && e.target.valueAsNumber >= 0) onChange(e.target.valueAsNumber);
    }} />;
}

function Acabs({ opts, value, onChange, label, vazio, disabled }: { opts: { id: string; nome: string }[]; value: string[]; onChange: (v: string[]) => void; label: string; vazio: string; disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  const norm = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const vis = opts.filter((o) => norm(o.nome).includes(norm(q)));
  const sel = opts.filter((o) => value.includes(o.id));
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
      <Button type="button" variant="outline" disabled={disabled} aria-label={label} className="field h-auto min-h-[38px] justify-start whitespace-normal text-left font-normal">
        <span className="min-w-0 break-words">{sel.length === 0 ? <span className="text-muted-foreground">—</span> : sel.length === 1 ? sel[0]?.nome : sel.map((s, i) => <span className="block" key={s.id}>{i + 1}- {s.nome}</span>)}</span>
      </Button>
      </PopoverTrigger>
      <PopoverContent aria-label={`Opções de ${label.toLowerCase()}`} align="start" collisionPadding={12} className="no-print flex max-h-[min(28rem,var(--radix-popover-content-available-height))] w-80 max-w-[calc(100vw-24px)] flex-col gap-2 p-2" onInteractOutside={(e) => e.preventDefault()}>
          <input aria-label={`Buscar ${label.toLowerCase()}`} className="field shrink-0" placeholder="Buscar..." value={q} onChange={(e) => setQ(e.target.value)} />
          <div className="min-h-0 overflow-y-auto overscroll-contain">
          {vis.map((o) => (
            <label key={o.id} className="flex items-start gap-2 rounded px-2 py-2 text-sm hover:bg-muted">
              <input className="mt-1 shrink-0" type="checkbox" checked={value.includes(o.id)} onChange={(e) => onChange(e.target.checked ? [...value, o.id] : value.filter((x) => x !== o.id))} /><span className="min-w-0 break-words">{o.nome}</span>
            </label>
          ))}
          {!vis.length && <p className="text-xs text-muted-foreground">{opts.length ? "Nada encontrado" : vazio}</p>}
          </div>
          <Button type="button" variant="secondary" size="sm" className="w-full shrink-0" onClick={() => setOpen(false)}>OK</Button>
      </PopoverContent>
    </Popover>
  );
}

function LayoutBtn({ value, onChange, disabled }: { value?: string | undefined; onChange: (v: string) => void; disabled?: boolean }) {
  const ref = useRef<HTMLInputElement>(null);
  return (
    <>
      <button className={`btn px-2 ${value ? "text-primary" : "btn-ghost"}`} aria-label="Adicionar layout" disabled={disabled} onClick={() => ref.current?.click()}><ImagePlus size={18} /></button>
      <input ref={ref} type="file" accept="image/*" hidden onChange={(e) => {
        const f = e.target.files?.[0]; if (!f) return;
        e.target.value = "";
        reduzirImagem(f).then(onChange).catch(() => toast.error("Não foi possível ler a imagem"));
      }} />
    </>
  );
}

function Rentabilidade({ db, orc }: { db: Parameters<typeof rentabilidadeOrc>[0]; orc: Orcamento }) {
  const r = rentabilidadeOrc(db, orc);
  const baixo = r.margem !== null && r.margem < db.empresa.margem * (db.empresa.margemSobreVenda ? 1 : 0.5);
  const linhas: [string, number][] = [["Materiais, processos e acabamentos", r.custoDireto], ["Criação de arte", r.criacao], ["Entrega", r.entrega], ["Impostos", r.impostos], ["Rateio do custo fixo", r.custoFixo], [`Taxa ${orc.pagamento?.forma || "de pagamento"} (${r.taxaPct}%)`, r.taxaPagamento], ["Comissão", r.comissao], ["Despesas variáveis sobre a venda", r.despesasVariaveis]];
  return (
    <section aria-label="Lucro estimado" className="card-glow no-print mt-4 p-4">
      <h2 className="mb-1 font-semibold">Lucro estimado deste orçamento</h2>
      <p className="mb-3 text-xs text-muted-foreground">Visível só para você — não aparece no PDF nem para o cliente.</p>
      <dl className="grid gap-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
        {linhas.filter(([, v]) => v > 0).map(([k, v]) => <div key={k} className="flex justify-between gap-2 border-b pb-1"><dt className="text-muted-foreground">{k}</dt><dd>− {brl(v)}</dd></div>)}
      </dl>
      <p className="mt-3 text-sm">Lucro: <strong data-testid="lucro-orc" className={`font-display text-xl ${r.lucro < 0 ? "text-destructive" : "text-success"}`}>{brl(r.lucro)}</strong>{r.margem !== null && <span className="ml-2 text-muted-foreground">({r.margem.toLocaleString("pt-BR")}% do total)</span>}</p>
      {baixo && <p role="alert" className="mt-2 text-sm text-destructive">Atenção: a margem deste orçamento está abaixo do esperado.</p>}
    </section>
  );
}

function AlertaMargem({ db, l, forma }: { db: Parameters<typeof analiseLinha>[0]; l: LinhaOrc; forma: Parameters<typeof analiseLinha>[2] }) {
  const a = analiseLinha(db, l, forma);
  if (a.venda <= 0) return null;
  const cor = a.alerta === "prejuizo" ? "bg-destructive" : a.alerta === "baixa" ? "bg-warning" : "bg-success";
  const titulo = a.alerta === "prejuizo" ? "Venda não cobre os custos" : a.alerta === "baixa" ? "Margem abaixo da pretendida" : "Margem dentro do pretendido";
  return (
    <Popover>
      <PopoverTrigger aria-label={`Conferir margem: ${titulo}`} className="no-print grid size-5 shrink-0 place-items-center rounded-full">
        <span className={`size-2.5 rounded-full ${cor}`} />
      </PopoverTrigger>
      <PopoverContent className="w-72 text-sm">
        <p className="mb-2 font-semibold">{titulo}</p>
        <dl className="space-y-1">
          <div className="flex justify-between"><dt className="text-muted-foreground">Venda da linha</dt><dd>{brl(a.venda)}</dd></div>
          <div className="flex justify-between"><dt className="text-muted-foreground">Custo dos itens ({l.quant} un.)</dt><dd>− {brl(a.custo)}</dd></div>
          <div className="flex justify-between"><dt className="text-muted-foreground">Impostos, rateio e despesas</dt><dd>− {brl(a.deducoes)}</dd></div>
          <div className="flex justify-between border-t pt-1 font-semibold"><dt>Lucro estimado</dt><dd className={a.lucro < 0 ? "text-destructive" : ""}>{brl(a.lucro)}</dd></div>
          <div className="flex justify-between"><dt className="text-muted-foreground">Margem / pretendida</dt><dd>{(a.margem ?? 0).toLocaleString("pt-BR")}% / {a.referencia.toLocaleString("pt-BR")}%</dd></div>
        </dl>
        {a.alerta !== "ok" && <p className="mt-2 text-xs text-muted-foreground">Confira o preço e a forma de cobrança (m², unidade ou por pedido) do material, processo e acabamento desta linha.</p>}
      </PopoverContent>
    </Popover>
  );
}

/** Reduz a imagem para miniatura leve (máx. 480px, JPEG) antes de salvar no orçamento. */
function reduzirImagem(f: File, max = 480, qualidade = 0.6): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(f);
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
      const ctx = c.getContext("2d"); if (!ctx) { URL.revokeObjectURL(url); reject(new Error("canvas")); return; }
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", qualidade));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("img")); };
    img.src = url;
  });
}
