import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { AlertTriangle, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, PageHeader } from "@/components/kit";
import { brl, custoLinha, precoUnit, subtotal, totalOrc, uid, update, useDB, type CustoMensal, type CentroDespesa } from "@/lib/store";
import { importarVariaveisTrik, DESPESAS_VARIAVEIS_TRIK } from "@/lib/planilha-trik";
import { toast } from "sonner";
import { alertasMensais, impactoMensal, margemReal, pontoEquilibrio, novoCustoMensal, resultadoMensal, salvarCustoMensal } from "@/lib/custos-mensais";

export const Route = createFileRoute("/custos-mensais")({
  head: () => ({ meta: [
    { title: "Custos mensais — Gestão Gráfica" },
    { name: "description", content: "Lançamentos de custos reais, faturamento e margem de lucro mensal da gráfica." },
    { property: "og:title", content: "Custos mensais — Gestão Gráfica" },
    { property: "og:description", content: "Controle dos custos reais e do resultado mensal da empresa." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ] }),
  component: CustosMensais,
});

function CustosMensais() {
  const db = useDB();
  const [mes, setMes] = useState(new Date().toISOString().slice(0, 7));
  const [orcamentoId, setOrcamentoId] = useState("");
  const custo = db.custosMensais?.find((c) => c.mes === mes) ?? novoCustoMensal(db, mes);
  const resultado = resultadoMensal(custo);
  const orcamento = db.orcamentos.find((o) => o.id === orcamentoId) ?? db.orcamentos[0];
  const impactoTotal = orcamento ? impactoMensal(custo, totalOrc(db, orcamento)) : null;
  const salvar = (valor: CustoMensal) => update((d) => salvarCustoMensal(d, valor));
  const valorNumero = (v: string) => Math.max(0, Number(v) || 0);
  return <div>
    <PageHeader title="Custos mensais" sub="Valores reais · Salvos automaticamente">
      <Field label="Mês de referência"><input className="field" type="month" value={mes} onChange={(e) => { if (/^\d{4}-(0[1-9]|1[0-2])$/.test(e.target.value)) setMes(e.target.value); }} /></Field>
    </PageHeader>
    <section className="mb-6 grid gap-4 border-b pb-6 sm:grid-cols-2">
      <Field label="Faturamento real do mês (R$)"><input className="field" type="number" min={0} step="0.01" value={custo.faturamento} onChange={(e) => salvar({ ...custo, faturamento: valorNumero(e.target.value) })} /></Field>
      <Field label="Impostos reais do mês (R$)"><input className="field" type="number" min={0} step="0.01" value={custo.impostos} onChange={(e) => salvar({ ...custo, impostos: valorNumero(e.target.value) })} /></Field>
    </section>
    {alertasMensais(custo).length > 0 && <section aria-label="Alertas" className="mb-6 grid gap-2">
      {alertasMensais(custo).map((a) => <p key={a.tipo} role="alert" className="flex items-start gap-2 rounded-md border border-destructive bg-destructive/10 p-3 text-sm text-destructive"><AlertTriangle size={16} className="mt-0.5 shrink-0" />{a.mensagem}</p>)}
    </section>}
    {pontoEquilibrio(custo) !== null && <p className="mb-4 text-sm text-muted-foreground">Ponto de equilíbrio do mês: <strong>{brl(pontoEquilibrio(custo) ?? 0)}</strong></p>}
    <section className="mb-8 grid gap-4 border-b pb-6 sm:grid-cols-2 lg:grid-cols-4" aria-label="Resultado mensal">
      <div><p className="text-sm text-muted-foreground">Custos fixos</p><p className="text-xl font-semibold">{brl(resultado.fixos)}</p></div>
      <div><p className="text-sm text-muted-foreground">Custos variáveis + impostos</p><p className="text-xl font-semibold">{brl(resultado.variaveis + custo.impostos)}</p></div>
      <div><p className="text-sm text-muted-foreground">{resultado.lucro < 0 ? "Prejuízo do mês" : "Lucro restante"}</p><p data-testid="lucro-mensal" className={`text-xl font-semibold ${resultado.lucro < 0 ? "text-destructive" : "text-success"}`}>{brl(resultado.lucro)}</p></div>
      <div><p className="text-sm text-muted-foreground">Margem real</p><p data-testid="margem-mensal" className={`text-xl font-semibold ${resultado.lucro < 0 ? "text-destructive" : "text-primary"}`}>{resultado.margem === null ? "—" : `${resultado.margem.toLocaleString("pt-BR")}%`}</p></div>
    </section>
    <div className="grid gap-8 lg:grid-cols-2">
      {(["fixa", "variavel"] as CentroDespesa[]).map((centro) => <section key={centro} className="min-w-0">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2"><h2 className="font-semibold">{centro === "fixa" ? "Custos fixos" : "Custos variáveis"}</h2>{centro === "variavel" && <Button variant="secondary" title="Comissão, embalagem, inadimplência… Materiais ficam de fora: já são cobrados em cada item." onClick={() => { if (!confirm(`Importar ${DESPESAS_VARIAVEIS_TRIK.length} despesas variáveis da planilha para este mês? Elas também passam a entrar no preço dos itens (orçamentos aprovados não mudam).`)) return; update((d) => importarVariaveisTrik(d, mes)); toast.success("Despesas variáveis importadas e preços atualizados"); }}>Importar da planilha</Button>}<Button variant="outline" onClick={() => salvar({ ...custo, itens: [...custo.itens, { id: uid(), descricao: "", centro, valor: 0 }] })}><Plus size={16} />Adicionar item</Button></div>
        {!custo.itens.some((i) => i.centro === centro) && <p className="text-sm text-muted-foreground">Nenhum item neste mês.</p>}
        {custo.itens.filter((i) => i.centro === centro).map((item) => <div key={item.id} className="mb-4 flex items-end gap-2 border-b pb-4">
          <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
            <Field label="Item"><input aria-label={`Item ${item.descricao || "novo"}`} className="field" value={item.descricao} onChange={(e) => salvar({ ...custo, itens: custo.itens.map((i) => i.id === item.id ? { ...i, descricao: e.target.value } : i) })} /></Field>
            <Field label="Valor real (R$)"><input aria-label={`Valor real de ${item.descricao || "novo item"}`} className="field" type="number" min={0} step="0.01" value={item.valor} onChange={(e) => salvar({ ...custo, itens: custo.itens.map((i) => i.id === item.id ? { ...i, valor: valorNumero(e.target.value) } : i) })} /></Field>
          </div>
          <Button variant="ghost" size="icon" title="Remover item" aria-label={`Remover ${item.descricao || "item"}`} onClick={() => salvar({ ...custo, itens: custo.itens.filter((i) => i.id !== item.id) })}><Trash2 size={16} /></Button>
        </div>)}
      </section>)}
    </div>
    <section className="mt-8 border-t pt-6">
      <h2 className="mb-4 text-lg font-semibold">Impacto nos itens e orçamentos</h2>
      <div className="mb-5 grid gap-4 sm:grid-cols-2">
        <div><p className="text-sm text-muted-foreground">Custo mensal total · Fixos + variáveis</p><p className="text-xl font-semibold">{brl(resultado.fixos + resultado.variaveis)}</p></div>
        <div><p className="text-sm text-muted-foreground">Despesas sobre o faturamento</p><p className="text-xl font-semibold">{custo.faturamento > 0 ? `${((resultado.fixos + resultado.variaveis) / custo.faturamento * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%` : "—"}</p></div>
      </div>
      <Field label="Orçamento"><select className="field mb-4 max-w-lg" value={orcamento?.id ?? ""} onChange={(e) => setOrcamentoId(e.target.value)}>
        {!db.orcamentos.length && <option value="">Nenhum orçamento</option>}
        {db.orcamentos.map((o) => <option key={o.id} value={o.id}>#{o.numero} · {db.pessoas.find((p) => p.id === o.clienteId)?.nome ?? "Sem cliente"}</option>)}
      </select></Field>
      {custo.faturamento <= 0 && <p role="status" className="mb-4 text-sm text-muted-foreground">Informe o faturamento real do mês para calcular o impacto.</p>}
      {orcamento && <div className="overflow-x-auto"><table className="tbl"><thead><tr><th>Item</th><th>Quantidade</th><th>Preço fixo</th><th>Preço real</th><th>Despesas / un.</th><th>Impostos / un.</th><th>Restante / un.</th><th>Margem real</th><th>Total do item</th></tr></thead><tbody>
        {orcamento.linhas.map((linha) => {
          const fixo = precoUnit(db, linha);
          const preco = custo.precosReais?.[linha.id] ?? fixo;
          const impacto = impactoMensal(custo, preco);
          const margem = margemReal(custo, preco, custoLinha(db, linha));
          const nome = db.produtos.find((p) => p.id === linha.produtoId)?.nome ?? "Item";
          return <tr key={linha.id}><td>{nome}</td><td>{linha.quant}</td><td>{brl(fixo)}</td><td><input aria-label={`Preço real de ${nome}`} className="field w-28" type="number" min={0} step="0.01" value={preco} onChange={(e) => salvar({ ...custo, precosReais: { ...custo.precosReais, [linha.id]: valorNumero(e.target.value) } })} /></td><td>{impacto ? brl(impacto.despesas) : "—"}</td><td>{impacto ? brl(impacto.impostos) : "—"}</td><td className={impacto && impacto.restante < 0 ? "text-destructive" : "text-success"}>{impacto ? brl(impacto.restante) : "—"}</td><td data-testid="margem-real" className={margem !== null && margem < 0 ? "text-destructive" : ""}>{margem === null ? "—" : `${margem.toLocaleString("pt-BR")}%`}</td><td>{brl(subtotal(db, linha))}</td></tr>;
        })}
      </tbody></table></div>}
      {orcamento && <dl className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div><dt className="text-sm text-muted-foreground">Total do orçamento, com entrega</dt><dd className="font-semibold">{brl(totalOrc(db, orcamento))}</dd></div>
        <div><dt className="text-sm text-muted-foreground">Despesas proporcionais</dt><dd className="font-semibold">{impactoTotal ? brl(impactoTotal.despesas) : "—"}</dd></div>
        <div><dt className="text-sm text-muted-foreground">Impostos proporcionais</dt><dd className="font-semibold">{impactoTotal ? brl(impactoTotal.impostos) : "—"}</dd></div>
        <div><dt className="text-sm text-muted-foreground">Restante estimado do orçamento</dt><dd className="font-semibold">{impactoTotal ? brl(impactoTotal.restante) : "—"}</dd></div>
      </dl>}
    </section>
  </div>;
}