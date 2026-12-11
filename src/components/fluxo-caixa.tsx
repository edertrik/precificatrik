import { useState } from "react";
import { getRouteApi, useNavigate } from "@tanstack/react-router";
import { ArrowDownLeft, ArrowUpRight, Upload } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, Modal } from "@/components/kit";
import { brl, dataBR, update, type DB } from "@/lib/store";
import { candidatosCaixa, CATEGORIAS_CAIXA, conciliarCaixa, FORMAS_CAIXA, importarCaixa, lancarDinheiro, lerExtratoCSV, movimentosCaixa, movimentosSistema, prepararImportacao, resumoCaixa, type LancamentoCaixa, type MovimentoCaixa } from "@/lib/fluxo-caixa";

const meses = ["Janeiro", "Fevereiro", "Março", "Abril", "Maio", "Junho", "Julho", "Agosto", "Setembro", "Outubro", "Novembro", "Dezembro"];
export function FluxoCaixa({ db, mes, setMes, busca }: { db: DB; mes: string; setMes: (mes: string) => void; busca: string }) {
  const ano = mes.slice(0, 4);
  const movimentos = movimentosCaixa(db, ano);
  const anual = resumoCaixa(movimentos);
  const mensais = meses.map((nome, i) => { const referencia = `${ano}-${String(i + 1).padStart(2, "0")}`; return { nome, mes: referencia, ...resumoCaixa(movimentos.filter((l) => l.data.startsWith(referencia))) }; });
  const doMes = movimentos.filter((l) => l.data.startsWith(mes));
  const mensal = resumoCaixa(doMes);
  const maximo = Math.max(1, ...mensais.flatMap((m) => [m.recebido, m.pago]));
  const filtros = getRouteApi("/financeiro").useSearch();
  const navigate = useNavigate({ from: "/financeiro" });
  const categoria = filtros.categoriaCaixa ?? "";
  const forma = filtros.formaCaixa ?? "";
  const limite = Math.max(50, Math.min(10000, Math.floor(filtros.limiteCaixa ?? 50)));
  const setCategoria = (valor: string) => { void navigate({ search: (s) => ({ ...s, categoriaCaixa: valor, limiteCaixa: 50 }), replace: true }); };
  const setForma = (valor: string) => { void navigate({ search: (s) => ({ ...s, formaCaixa: valor, limiteCaixa: 50 }), replace: true }); };
  const setLimite = (valor: number) => { void navigate({ search: (s) => ({ ...s, limiteCaixa: valor }), replace: true }); };
  const [dinheiro, setDinheiro] = useState<1 | -1 | null>(null);
  const [form, setForm] = useState({ data: new Date().toISOString().slice(0, 10), descricao: "", valor: "", categoria: "Dinheiro em caixa" });
  const [previa, setPrevia] = useState<LancamentoCaixa[] | null>(null);
  const [conciliar, setConciliar] = useState<LancamentoCaixa | null>(null);
  const [vinculo, setVinculo] = useState("");
  const [carregando, setCarregando] = useState(false);
  const executar = (acao: () => void) => { try { acao(); } catch (erro) { toast.error(erro instanceof Error ? erro.message : "Não foi possível salvar."); } };
  const alterar = (l: MovimentoCaixa, campo: "categoria" | "forma", valor: string) => executar(() => update((d) => d.lancamentosCaixa?.some((s) => s.id === l.id) ? { ...d, lancamentosCaixa: d.lancamentosCaixa.map((s) => s.id === l.id ? { ...s, [campo]: valor } : s) } : { ...d, ajustesCaixa: { ...d.ajustesCaixa, [l.id]: { ...d.ajustesCaixa?.[l.id], [campo]: valor } } }));
  const ler = async (arquivo: File | undefined, origem: "banco" | "infinitepay") => {
    if (!arquivo) return;
    setCarregando(true);
    try {
      if (arquivo.size > 10 * 1024 * 1024) throw new Error("O CSV deve ter até 10 MB.");
      const bytes = await arquivo.arrayBuffer();
      let texto = new TextDecoder("utf-8").decode(bytes);
      if (texto.includes("\uFFFD")) texto = new TextDecoder("windows-1252").decode(bytes);
      setPrevia(lerExtratoCSV(texto, origem));
    } catch (erro) { toast.error(erro instanceof Error ? erro.message : "Não foi possível ler o CSV."); }
    finally { setCarregando(false); }
  };
  const preparacao = previa ? prepararImportacao(db, previa) : null;
  const filtrados = doMes.filter((l) => (!categoria || l.categoria === categoria) && (!forma || l.forma === forma) && l.descricao.toLocaleLowerCase("pt-BR").includes(busca.toLocaleLowerCase("pt-BR")));
  return <section aria-label="Fluxo de caixa">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-lg font-semibold">Fluxo de caixa · {ano}</h2><div className="flex flex-wrap gap-2">
      <Button variant="outline" onClick={() => { setForm({ data: new Date().toISOString().slice(0, 10), descricao: "", valor: "", categoria: "Dinheiro em caixa" }); setDinheiro(1); }}><ArrowDownLeft size={16} />Entrada em dinheiro</Button>
      <Button variant="outline" onClick={() => { setForm({ data: new Date().toISOString().slice(0, 10), descricao: "", valor: "", categoria: "Outras despesas" }); setDinheiro(-1); }}><ArrowUpRight size={16} />Saída em dinheiro</Button>
      {(["banco", "infinitepay"] as const).map((origem) => <label key={origem} className="btn cursor-pointer border bg-background focus-within:ring-2 focus-within:ring-ring"><Upload size={16} /><span>{origem === "banco" ? "Importar banco CSV" : "Importar InfinitePay CSV"}</span><input aria-label={origem === "banco" ? "Importar banco CSV" : "Importar InfinitePay CSV"} type="file" accept=".csv,text/csv" className="sr-only" disabled={carregando} onChange={(e) => { void ler(e.target.files?.[0], origem); e.target.value = ""; }} /></label>)}
    </div></div>
    <p className="mb-4 text-sm text-muted-foreground">Somente valores efetivamente pagos ou recebidos. Saldo de caixa não é lucro: empréstimos também movimentam dinheiro. Os extratos não alteram preços nem custos dos itens.</p>
    <section className="mb-6 grid gap-4 border-b pb-4 sm:grid-cols-3" aria-label="Resumo anual do caixa">
      <div><p>Recebido no ano</p><b className="text-2xl text-success">{brl(anual.recebido)}</b></div><div><p>Pago no ano</p><b className="text-2xl text-destructive">{brl(anual.pago)}</b></div><div><p>Líquido do ano</p><b className={`text-2xl ${anual.liquido < 0 ? "text-destructive" : "text-success"}`}>{brl(anual.liquido)}</b></div>
    </section>
    <p className="mb-3 text-xs text-muted-foreground">Totais dos registros disponíveis, não um fechamento bancário. {anual.transferencias} transferências excluídas. {anual.pendentes} lançamentos aguardam conciliação e não entram nos totais.</p>
    <div className="mb-6 grid grid-cols-6 gap-2 sm:grid-cols-12" aria-label="Gráfico mensal do caixa">{mensais.map((m) => <button type="button" key={m.mes} onClick={() => setMes(m.mes)} aria-label={`Ver ${m.nome} de ${ano}`} className={`rounded border p-2 ${m.mes === mes ? "border-primary" : ""}`}><span className="flex h-24 items-end justify-center gap-1"><span className="w-3 rounded-t bg-success" style={{ height: `${m.recebido / maximo * 100}%` }} /><span className="w-3 rounded-t bg-destructive" style={{ height: `${m.pago / maximo * 100}%` }} /></span><span className="text-xs">{m.nome.slice(0, 3)}</span></button>)}</div>
    <p className="mb-2 text-xs text-muted-foreground">Verde: recebido · Vermelho: pago. Clique no mês para ver os lançamentos.</p>
    <div className="mb-6 overflow-x-auto"><table className="tbl"><thead><tr><th>Mês</th><th>Recebido</th><th>Pago</th><th>Líquido</th></tr></thead><tbody>{mensais.map((m) => <tr key={m.mes}><td><Button variant="ghost" size="sm" onClick={() => setMes(m.mes)}>{m.nome}</Button></td><td className="text-success">{brl(m.recebido)}</td><td className="text-destructive">{brl(m.pago)}</td><td>{brl(m.liquido)}</td></tr>)}</tbody></table></div>
    <h3 className="mb-3 font-semibold">Detalhe de {meses[Number(mes.slice(5)) - 1]} · {ano}</h3>
    <section aria-label="Resumo mensal do caixa" className="mb-4 grid gap-3 sm:grid-cols-3"><div>Recebido: <b className="text-success">{brl(mensal.recebido)}</b></div><div>Pago: <b className="text-destructive">{brl(mensal.pago)}</b></div><div>Líquido: <b>{brl(mensal.liquido)}</b></div></section>
    <div className="mb-6 overflow-x-auto"><table className="tbl"><thead><tr><th>Forma de pagamento</th><th>Entradas</th><th>Saídas</th></tr></thead><tbody>{FORMAS_CAIXA.map((f) => { const r = resumoCaixa(doMes.filter((l) => l.forma === f)); return <tr key={f}><td>{f}</td><td className="text-success">{brl(r.recebido)}</td><td className="text-destructive">{brl(r.pago)}</td></tr>; })}<tr><td className="font-semibold">Soma</td><td>{brl(mensal.recebido)}</td><td>{brl(mensal.pago)}</td></tr></tbody></table></div>
    <div className="mb-3 grid gap-3 sm:grid-cols-2"><Field label="Categoria do lançamento"><select className="field" value={categoria} onChange={(e) => setCategoria(e.target.value)}><option value="">Todas</option>{CATEGORIAS_CAIXA.map((c) => <option key={c}>{c}</option>)}</select></Field><Field label="Forma do lançamento"><select className="field" value={forma} onChange={(e) => setForma(e.target.value)}><option value="">Todas</option>{FORMAS_CAIXA.map((f) => <option key={f}>{f}</option>)}</select></Field></div>
    <div className="overflow-x-auto"><table className="tbl" aria-label="Lançamentos do caixa"><thead><tr><th>Data</th><th>Descrição / origem</th><th>Categoria</th><th>Forma</th><th>Valor</th><th>Conciliação</th></tr></thead><tbody>{filtrados.slice(0, limite).map((l) => <tr key={l.id}><td className="whitespace-nowrap">{dataBR(l.data)}</td><td><div className="min-w-40">{l.descricao}</div><small className="text-muted-foreground">{l.origem}</small></td><td><select aria-label={`Categoria de ${l.descricao}`} className="field min-w-44" value={l.categoria} onChange={(e) => alterar(l, "categoria", e.target.value)}>{CATEGORIAS_CAIXA.map((c) => <option key={c}>{c}</option>)}</select></td><td><select aria-label={`Forma de ${l.descricao}`} className="field min-w-32" value={l.forma} onChange={(e) => alterar(l, "forma", e.target.value)}>{FORMAS_CAIXA.map((f) => <option key={f}>{f}</option>)}</select></td><td className={`whitespace-nowrap font-semibold ${l.valor > 0 ? "text-success" : "text-destructive"}`}>{brl(l.valor)}</td><td>{l.categoria === "Transferência interna" && <small>Fora dos totais</small>}{["banco", "infinitepay"].includes(l.origem) && <Button variant="outline" size="sm" onClick={() => { const salvo = db.lancamentosCaixa?.find((s) => s.id === l.id); if (salvo) { setConciliar(salvo); setVinculo(salvo.vinculo ?? ""); } }}>{l.pendente ? "Conferir duplicidade" : l.vinculo ? "Vinculado" : "Conciliar"}</Button>}</td></tr>)}{!filtrados.length && <tr><td colSpan={6}>Nenhum lançamento neste mês com esses filtros.</td></tr>}</tbody></table></div>
    {filtrados.length > limite && <Button variant="outline" className="mt-3" onClick={() => setLimite(limite + 50)}>Mostrar mais lançamentos</Button>}
    <Modal open={dinheiro !== null} onClose={() => setDinheiro(null)} title={dinheiro === 1 ? "Entrada em dinheiro" : "Saída em dinheiro"}>
      <div className="grid gap-3"><Field label="Data do movimento"><input className="field" type="date" value={form.data} onChange={(e) => setForm({ ...form, data: e.target.value })} /></Field><Field label="Descrição do movimento"><input className="field" value={form.descricao} onChange={(e) => setForm({ ...form, descricao: e.target.value })} /></Field><Field label="Valor em dinheiro (R$)"><input className="field" type="number" min="0.01" step="0.01" value={form.valor} onChange={(e) => setForm({ ...form, valor: e.target.value })} /></Field><Field label="Categoria do dinheiro"><select className="field" value={form.categoria} onChange={(e) => setForm({ ...form, categoria: e.target.value })}>{CATEGORIAS_CAIXA.map((c) => <option key={c}>{c}</option>)}</select></Field><p className="text-xs text-muted-foreground">Não repita aqui um recebimento já registrado em Pedidos.</p><div className="flex justify-end gap-2"><Button variant="outline" onClick={() => setDinheiro(null)}>Cancelar</Button><Button onClick={() => executar(() => { if (!(Number(form.valor) > 0) || !dinheiro) throw new Error("Informe valor maior que zero."); update((d) => lancarDinheiro(d, { ...form, valor: Number(form.valor) * dinheiro })); setMes(form.data.slice(0, 7)); setDinheiro(null); toast.success("Movimento salvo"); })}>Salvar movimento</Button></div></div>
    </Modal>
    <Modal open={previa !== null} onClose={() => setPrevia(null)} title="Conferir importação do extrato" wide>
      {previa && preparacao && <><p className="mb-3">{previa.length} linhas lidas · {preparacao.novos.length} novas · {preparacao.duplicados} duplicadas ignoradas.</p><p className="mb-3 text-sm">{preparacao.novos.filter((l) => l.pendente).length} possíveis correspondências com pagamentos existentes ficarão pendentes até conciliar.</p><p className="mb-3 text-xs text-muted-foreground">Pix do banco vindos de Ederson Luiz são transferências do caixa, conforme informado. Todos os Pix da InfinitePay ao titular são retiradas e entram nas saídas. Documentos diferentes são preservados, mesmo com data e valor iguais. Revise as demais categorias depois de importar.</p><div className="max-h-72 overflow-auto"><table className="tbl"><thead><tr><th>Data</th><th>Descrição</th><th>Valor</th><th>Categoria</th></tr></thead><tbody>{preparacao.novos.slice(0, 30).map((l) => <tr key={l.id}><td>{dataBR(l.data)}</td><td>{l.descricao}</td><td>{brl(l.valor)}</td><td>{l.categoria}{l.pendente ? " · Pendente" : ""}</td></tr>)}</tbody></table></div><p className="mt-2 text-xs text-muted-foreground">Prévia das primeiras 30 linhas novas. O arquivo não é enviado para serviços externos; fica no mesmo navegador dos seus cadastros atuais.</p><div className="mt-4 flex justify-end gap-2"><Button variant="outline" onClick={() => setPrevia(null)}>Cancelar</Button><Button disabled={!preparacao.novos.length} onClick={() => executar(() => { update((d) => importarCaixa(d, previa)); setPrevia(null); toast.success("Extrato importado sem repetir lançamentos"); })}>Confirmar importação</Button></div></>}
    </Modal>
    <Modal open={conciliar !== null} onClose={() => setConciliar(null)} title="Conciliar movimento">
      {conciliar && <><p className="mb-3">{conciliar.descricao} · {brl(conciliar.valor)} · {dataBR(conciliar.data)}</p><p className="mb-3 text-sm">Vincule ao pagamento já registrado para contar só uma vez no fluxo. Isso não quita pedidos nem altera contas.</p><Field label="Pagamento correspondente"><select className="field" value={vinculo} onChange={(e) => setVinculo(e.target.value)}><option value="">É um movimento separado (sem vínculo)</option>{candidatosCaixa(conciliar, movimentosSistema(db, ano)).map((s) => <option key={s.id} value={s.id}>{s.descricao} · {brl(s.valor)}</option>)}</select></Field><div className="mt-4 flex justify-end gap-2"><Button variant="outline" onClick={() => setConciliar(null)}>Cancelar</Button><Button onClick={() => executar(() => { update((d) => conciliarCaixa(d, conciliar.id, vinculo)); setConciliar(null); toast.success("Conciliação salva"); })}>Salvar conciliação</Button></div></>}
    </Modal>
  </section>;
}