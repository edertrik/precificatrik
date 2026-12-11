import { brl, saldoOrc, totalOrc, type DB, type Orcamento } from "./store";
import { companyDetails } from "./company";
import { chavePixCobranca } from "./cobranca";

export const HORARIO_ATENDIMENTO = "Segunda a sexta, das 8h às 12h e das 13h30 às 17h30";

/** Mensagem "pedido pronto para retirada": valor, forma de pagamento, endereço e horário. */
export function mensagemPronto(db: DB, o: Orcamento): string {
  const cli = db.pessoas.find((c) => c.id === o.clienteId);
  const emp = companyDetails(db.empresa);
  const total = totalOrc(db, o);
  const linhas = [
    `Olá${cli?.nome ? ", " + cli.nome : ""}! Seu pedido #${o.numero} está pronto para retirada.`,
    "",
    `Valor do pedido: ${brl(total)}`,
  ];
  if (o.pagamento?.forma) linhas.push(`Forma de pagamento: ${o.pagamento.forma}`);
  if (o.pagamento?.forma === "Pix") linhas.push(`Chave PIX (CNPJ): ${chavePixCobranca(db)}`);
  if (o.pago) linhas.push("Pagamento: já recebido");
  else if (o.pagamento?.entrada) linhas.push(`Entrada paga: ${brl(o.pagamento.entrada)} · Saldo a pagar: ${brl(saldoOrc(db, o))}`);
  linhas.push("", `Retire em: ${emp.nomeFantasia || emp.nome}`);
  if (emp.endereco) linhas.push(emp.endereco);
  linhas.push(`Horário de atendimento: ${HORARIO_ATENDIMENTO}`);
  return linhas.join("\n");
}

/** Abre WhatsApp (preferência) ou e-mail do cliente. Retorna o canal usado. */
export function enviarAvisoPronto(db: DB, o: Orcamento): "whatsapp" | "email" | "nenhum" {
  const cli = db.pessoas.find((c) => c.id === o.clienteId);
  const txt = mensagemPronto(db, o);
  const tel = (cli?.celular || cli?.telefone || "").replace(/\D/g, "");
  if (tel) { window.open(`https://wa.me/${tel.startsWith("55") && tel.length > 11 ? tel : "55" + tel}?text=${encodeURIComponent(txt)}`, "_blank"); return "whatsapp"; }
  if (cli?.email) { window.open(`mailto:${cli.email}?subject=${encodeURIComponent(`Pedido #${o.numero} pronto para retirada`)}&body=${encodeURIComponent(txt)}`, "_blank"); return "email"; }
  return "nenhum";
}
