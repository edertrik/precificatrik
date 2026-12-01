import type { ContaPagar, DB, Orcamento, Parcela } from "./store";

export type Fatura = { conta: ContaPagar; parcela: Parcela; indice: number | null };
export const mesValido = (mes: string) => /^\d{4}-(0[1-9]|1[0-2])$/.test(mes);
/** Avança ou volta meses em "AAAA-MM", virando o ano quando necessário. */
export function deslocarMes(mes: string, delta: number): string {
  if (!mesValido(mes)) return mes;
  const [ano, numeroMes] = mes.split("-").map(Number);
  const d = new Date(Date.UTC(ano ?? 0, (numeroMes ?? 1) - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}
export function dataValida(data: string): boolean {
  const d = new Date(`${data}T12:00:00Z`);
  return /^\d{4}-\d{2}-\d{2}$/.test(data) && Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === data;
}
export function vencimentoMensal(mes: string, dia: number): string {
  if (!mesValido(mes) || !Number.isInteger(dia) || dia < 1 || dia > 31) throw new Error("Vencimento inválido");
  const [ano, numeroMes] = mes.split("-").map(Number);
  const ultimo = new Date(Date.UTC(ano ?? 0, numeroMes ?? 0, 0)).getUTCDate();
  return `${mes}-${String(Math.min(dia, ultimo)).padStart(2, "0")}`;
}
/** Projeta só o mês solicitado. Faturas existentes têm prioridade sobre a recorrência. */
export function faturasDoMes(contas: ContaPagar[], mes: string): Fatura[] {
  if (!mesValido(mes)) return [];
  return contas.flatMap<Fatura>((conta) => {
    const existentes = conta.parcelas.flatMap((parcela, indice) => parcela.vencimento.slice(0, 7) === mes ? [{ conta, parcela, indice }] : []);
    const inicioAntigo = conta.parcelas.map((p) => p.vencimento).sort()[0];
    const recorrencia = conta.recorrencia ?? (inicioAntigo ? { inicio: inicioAntigo, dia: Number(inicioAntigo.slice(8, 10)) } : undefined);
    if (existentes.length || conta.centro !== "fixa" || !recorrencia || mes < recorrencia.inicio.slice(0, 7)) return existentes;
    return [{ conta, indice: null, parcela: { vencimento: vencimentoMensal(mes, recorrencia.dia), valor: conta.valorMensal ?? 0, paga: false } }];
  }).sort((a, b) => a.parcela.vencimento.localeCompare(b.parcela.vencimento));
}
export function pagarFatura(db: DB, fatura: Fatura, data: string): DB {
  if (!dataValida(data)) throw new Error("Informe uma data de pagamento válida");
  return { ...db, contas: db.contas.map((c) => {
    if (c.id !== fatura.conta.id) return c;
    const indice = fatura.indice ?? c.parcelas.findIndex((p) => p.vencimento.slice(0, 7) === fatura.parcela.vencimento.slice(0, 7));
    if (indice >= 0) return { ...c, parcelas: c.parcelas.map((p, i) => i === indice ? { ...p, paga: true, dataPagamento: data } : p) };
    return { ...c, parcelas: [...c.parcelas, { ...fatura.parcela, paga: true, dataPagamento: data }] };
  }) };
}
export function desfazerPagamento(db: DB, fatura: Fatura): DB {
  return { ...db, contas: db.contas.map((c) => c.id !== fatura.conta.id ? c : { ...c, parcelas: c.parcelas.map((p, i) => {
    if (i !== fatura.indice) return p;
    const { dataPagamento: _data, ...resto } = p;
    return { ...resto, paga: false };
  }) }) };
}
export function receitasDoMes(orcamentos: Orcamento[], mes: string): Orcamento[] {
  return orcamentos.filter((o) => o.status === "aprovado" && (o.pago ? o.dataPagamento : o.data)?.slice(0, 7) === mes);
}
export function receberPedido(db: DB, id: string, data: string): DB {
  if (!dataValida(data)) throw new Error("Informe uma data de recebimento válida");
  return { ...db, orcamentos: db.orcamentos.map((o) => o.id === id && o.status === "aprovado" ? { ...o, pago: true, dataPagamento: data } : o) };
}