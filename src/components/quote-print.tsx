import { companyDetails } from "@/lib/company";
import { materiaisLinha, brl, dataBR, precoUnit, saldoOrc, subtotal, totalOrc, type DB, type Orcamento } from "@/lib/store";

export function QuotePrint({ db, orc }: { db: DB; orc: Orcamento }) {
  const e = companyDetails(db.empresa);
  const customer = db.pessoas.find((p) => p.id === orc.clienteId);
  const name = (rows: { id: string; nome: string }[], id: string) => rows.find((r) => r.id === id)?.nome ?? "—";
  return <article className="quote-print hidden print:block">
    <header className="quote-print-header">
      {e.logo && <img src={e.logo} alt={`Logo de ${e.nome}`} />}
      <div className="quote-company">
        <h1>{e.nome}</h1>
        {e.nomeFantasia && <p>{e.nomeFantasia}</p>}
        {e.registros.map((r) => <p key={r}>{r}</p>)}
        {e.endereco && <p>{e.endereco}</p>}
        {e.contatos && <p>{e.contatos}</p>}
      </div>
      <div className="quote-number"><h2>Orçamento #{orc.numero}</h2><p>{dataBR(orc.data)}</p></div>
    </header>
    {customer && <section className="quote-customer"><h2>Cliente</h2><strong>{customer.nome}</strong>
      {customer.documento && <p>{customer.pf ? "CPF" : "CNPJ"}: {customer.documento}</p>}
      {customer.endereco && <p>{customer.endereco}</p>}
      <p>{[customer.contato, customer.telefone, customer.email].filter(Boolean).join(" · ")}</p>
    </section>}
    {orc.descricao && <section className="quote-customer"><h2>Descrição do serviço</h2><p style={{ whiteSpace: "pre-line" }}>{orc.descricao}</p></section>}
    <table><thead><tr><th>Item</th><th>Qtd.</th><th>Descrição</th><th>Dimensões (m)</th><th>Unitário</th><th>Subtotal</th></tr></thead>
      <tbody>{orc.linhas.map((l, i) => <tr key={l.id}><td>{i + 1}</td><td>{l.quant}</td><td>
        <strong>{name(db.produtos, l.produtoId)}</strong><p>{materiaisLinha(l).map((m) => name(db.materiais, m)).join(" + ")}</p><p>{name(db.processos, l.processoId)}</p>
        {l.acabamentoIds.length > 0 && <p>{l.acabamentoIds.map((a) => name(db.acabamentos, a)).join(", ")}</p>}
      </td><td>{l.altura} × {l.largura}</td><td>{brl(precoUnit(db, l, orc.pagamento?.forma))}</td><td>{brl(subtotal(db, l, orc.pagamento?.forma))}</td></tr>)}</tbody>
    </table>
    {!!orc.criacao && <p>Criação de arte: {brl(orc.criacao)}</p>}
    {orc.entrega?.tipo && <p>Entrega: {orc.entrega.tipo}{orc.entrega.valor ? ` — ${brl(orc.entrega.valor)}` : ""}</p>}
    {orc.pagamento?.forma && <p>Forma de pagamento: {orc.pagamento.forma}{orc.pagamento.forma === "Boleto parcelado" && orc.pagamento.parcelas ? ` em ${orc.pagamento.parcelas}x` : ""}</p>}
    <div className="quote-total">Total: <strong>{brl(totalOrc(db, orc))}</strong></div>
    {!!orc.pagamento?.entrada && <div className="quote-total">Entrada: {brl(orc.pagamento.entrada)} · Saldo a pagar: <strong>{brl(saldoOrc(db, orc))}</strong></div>}
    <div className="quote-layouts">{orc.linhas.map((l, i) => l.layout && <figure key={l.id}><img src={l.layout} alt={`Layout item ${i + 1}`} /><figcaption>Item {i + 1}</figcaption></figure>)}</div>
    <footer className="quote-signature"><p>Aprovação do orçamento</p><div /><p>Nome e assinatura do responsável · Data: ____/____/________</p></footer>
  </article>;
}