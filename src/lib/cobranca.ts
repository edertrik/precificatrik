import { brl, materiaisLinha, saldoOrc, totalOrc, type DB, type Orcamento } from "./store";

export const chavePixCobranca = (db: DB): string => {
  const cnpj = db.empresa.cnpj.trim();
  return !cnpj || cnpj.replace(/\D/g, "") === "00000000000100" ? "27.701.458/0001-24" : cnpj;
};

export function situacaoCobranca(o: Orcamento): "pago" | "cobrado" | "entregue" | "aberto" {
  if (o.pago) return "pago";
  if (o.cobradoEm) return "cobrado";
  return o.entregueEm ? "entregue" : "aberto";
}

export function registrarCobranca(db: DB, id: string, em: string): DB {
  return { ...db, orcamentos: db.orcamentos.map((o) => o.id === id && !o.pago ? { ...o, cobradoEm: em } : o) };
}

/** Texto da cobrança de um pedido aprovado, sem alterar sua situação de pagamento. */
export function mensagemCobranca(db: DB, o: Orcamento): string {
  const cli = db.pessoas.find((p) => p.id === o.clienteId);
  const total = totalOrc(db, o);
  const entrada = o.pagamento?.entrada || 0;
  const saldo = saldoOrc(db, o);
  const forma = o.pagamento?.forma
    ? `${o.pagamento.forma}${o.pagamento.forma === "Boleto parcelado" && o.pagamento.parcelas ? ` em ${o.pagamento.parcelas}x` : ""}`
    : "A combinar";
  const linhas = [
    `Olá${cli?.nome ? `, ${cli.nome}` : ""}! Tudo bem?`,
    "",
    `*Cobrança do pedido #${o.numero}*`,
  ];
  if (o.descricao?.trim()) linhas.push(`Serviço: ${o.descricao.trim()}`);
  linhas.push("", "*Itens do pedido:*");
  for (const l of o.linhas) {
    const produto = db.produtos.find((p) => p.id === l.produtoId)?.nome;
    const materiais = materiaisLinha(l).map((id) => db.materiais.find((m) => m.id === id)?.nome).filter(Boolean).join(" + ");
    const descricao = [produto, materiais].filter(Boolean).join(" — ") || "Item do pedido";
    linhas.push(`• ${l.quant}x ${descricao}`);
  }
  linhas.push("", `*Valor do pedido: ${brl(total)}*`);
  if (entrada > 0) linhas.push(`Entrada já paga: ${brl(entrada)}`, `*Saldo a pagar: ${brl(saldo)}*`);
  linhas.push(`Forma de pagamento: ${forma}`);
  if (o.pagamento?.forma === "Pix") linhas.push(`Chave PIX (CNPJ): ${chavePixCobranca(db)}`);
  linhas.push(
    "",
    "Aguardamos o seu pagamento. Assim que tiver feito o pagamento, envie o comprovante para darmos baixa no pedido.",
    "Caso já tenha pago, por favor desconsidere esta mensagem.",
  );
  return linhas.join("\n");
}

/** Abre a cobrança pronta no WhatsApp; o envio continua sendo confirmado pelo usuário. */
export function enviarCobranca(db: DB, o: Orcamento): boolean {
  const cli = db.pessoas.find((p) => p.id === o.clienteId);
  const tel = (cli?.celular || cli?.telefone || cli?.telefoneFixo || "").replace(/\D/g, "");
  if (!tel) return false;
  const numero = tel.startsWith("55") && tel.length > 11 ? tel : `55${tel}`;
  window.open(`https://wa.me/${numero}?text=${encodeURIComponent(mensagemCobranca(db, o))}`, "_blank");
  return true;
}
