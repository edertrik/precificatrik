import { linhasReais } from "@/lib/custos-mensais";
import { materiaisLinha, brl, dataBR, type DB, type Orcamento } from "@/lib/store";

/** PDF interno: preço real e margem real por item. Nunca enviado ao cliente. */
export function QuotePrintInterno({ db, orc }: { db: DB; orc: Orcamento }) {
  const reais = linhasReais(db, orc);
  const nome = (rows: { id: string; nome: string }[], id: string) => rows.find((r) => r.id === id)?.nome ?? "—";
  const cliente = db.pessoas.find((p) => p.id === orc.clienteId);
  const total = reais.reduce((s, r) => s + r.total, 0);
  return <article className="quote-print hidden print:block">
    <header className="quote-print-header"><div className="quote-company"><h1>Uso interno — não enviar ao cliente</h1><p>{db.empresa.nome}</p></div>
      <div className="quote-number"><h2>Orçamento #{orc.numero}</h2><p>{dataBR(orc.data)}</p><p>{cliente?.nome ?? "Sem cliente"}</p></div></header>
    <table><thead><tr><th>Item</th><th>Qtd.</th><th>Descrição</th><th>Preço fixo</th><th>Preço real</th><th>Margem real</th></tr></thead>
      <tbody>{orc.linhas.map((l, i) => { const r = reais[i]!; return <tr key={l.id}><td>{i + 1}</td><td>{l.quant}</td><td><strong>{nome(db.produtos, l.produtoId)}</strong><p>{materiaisLinha(l).map((m) => nome(db.materiais, m)).join(" + ")}</p></td>
        <td>{brl(r.fixo)}</td><td>{brl(r.preco)}</td><td>{r.margem === null ? "—" : `${r.margem.toLocaleString("pt-BR")}%`}</td></tr>; })}</tbody></table>
    <div className="quote-total">Total pelos preços reais (sem entrega): <strong>{brl(total)}</strong></div>
    <p>Margem real calculada com os custos lançados em Custos mensais para {orc.data.slice(5, 7)}/{orc.data.slice(0, 4)}. "—" significa mês sem faturamento lançado.</p>
  </article>;
}
