import { gerarParcelasEmDatas, recebimentosOrc, round2, totalOrc, uid, type CentroDespesa, type ContaPagar, type DB, type FormaPagamento, type Orcamento, type Parcela } from "./store";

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
/** Edita a conta sem alterar ocorrências já pagas. */
export function editarConta(conta: ContaPagar, dados: { descricao: string; fornecedorId: string; total: number; primeiro: string; vencimentos: string[] }): ContaPagar {
  const base = { ...conta, descricao: dados.descricao.trim(), fornecedorId: dados.fornecedorId };
  if (!base.descricao || !Number.isFinite(dados.total) || dados.total <= 0) throw new Error("Informe descrição e valor válido");
  if (conta.centro === "fixa") {
    if (!dataValida(dados.primeiro)) throw new Error("Informe um vencimento válido");
    const dia = Number(dados.primeiro.slice(8, 10));
    return { ...base, valorMensal: dados.total, recorrencia: { inicio: dados.primeiro, dia }, parcelas: conta.parcelas.map((p) => p.paga ? p : { ...p, valor: dados.total, vencimento: vencimentoMensal(p.vencimento.slice(0, 7), dia) }) };
  }
  if (!dados.vencimentos.length || dados.vencimentos.length > 48 || !dados.vencimentos.every(dataValida)) throw new Error("Informe a data de cada parcela");
  const pagas = conta.parcelas.filter((p) => p.paga);
  if (pagas.length && dados.vencimentos.length !== conta.parcelas.length) throw new Error("Desfaça os pagamentos antes de alterar o número de parcelas");
  const pago = Math.round(pagas.reduce((s, p) => s + p.valor, 0) * 100);
  const restante = Math.round(dados.total * 100) - pago;
  const datasAbertas = dados.vencimentos.filter((_, i) => !conta.parcelas[i]?.paga);
  if (restante < 0 || (datasAbertas.length ? restante <= 0 : restante !== 0)) throw new Error("O total deve preservar os valores já pagos e cobrir as parcelas em aberto");
  const abertas = gerarParcelasEmDatas(restante / 100, datasAbertas);
  let indice = 0;
  return { ...base, parcelas: dados.vencimentos.map((_, i) => {
    const antiga = conta.parcelas[i];
    if (antiga?.paga) return antiga;
    const parcela = abertas[indice++];
    if (!parcela) throw new Error("Parcela ausente");
    return { ...antiga, ...parcela };
  }) };
}
export function vencimentoMensal(mes: string, dia: number): string {
  if (!mesValido(mes) || !Number.isInteger(dia) || dia < 1 || dia > 31) throw new Error("Vencimento inválido");
  const [ano, numeroMes] = mes.split("-").map(Number);
  const ultimo = new Date(Date.UTC(ano ?? 0, numeroMes ?? 0, 0)).getUTCDate();
  return `${mes}-${String(Math.min(dia, ultimo)).padStart(2, "0")}`;
}
/** Fixa ou variável conforme a classificação marcada no Financeiro (padrão: o tipo de cadastro). */
export const tipoConta = (c: ContaPagar): CentroDespesa => c.tipo ?? c.centro ?? "variavel";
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
/** Caixa por data de pagamento; registros antigos sem data usam o vencimento. */
export function pagamentosDoMes(contas: ContaPagar[], mes: string): Fatura[] {
  if (!mesValido(mes)) return [];
  return contas.flatMap((conta) => conta.parcelas.flatMap((parcela, indice) =>
    parcela.paga && (parcela.dataPagamento || parcela.vencimento).slice(0, 7) === mes
      ? [{ conta, parcela, indice }] : []));
}
export function resumoDespesasDoMes(contas: ContaPagar[], mes: string) {
  const faturas = faturasDoMes(contas, mes);
  const pagamentos = pagamentosDoMes(contas, mes);
  const somar = (lista: Fatura[]) => Math.round(lista.reduce((s, f) => s + f.parcela.valor, 0) * 100) / 100;
  return { faturas, pagamentos, total: somar(faturas), pago: somar(pagamentos), aberto: somar(faturas.filter((f) => !f.parcela.paga)) };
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
/** Remove uma conta que não existe mais. Sem parcelas pagas, nenhum histórico é perdido. */
export function excluirConta(db: DB, id: string): DB {
  return { ...db, contas: db.contas.filter((c) => c.id !== id) };
}
export function receitasDoMes(orcamentos: Orcamento[], mes: string): Orcamento[] {
  return orcamentos.filter((o) => o.status === "aprovado" && (o.pago ? o.dataPagamento || o.data : o.data).slice(0, 7) === mes);
}
export type Recebimento = { forma?: FormaPagamento | ""; entrada: number; recebido: number; restanteDesconto: boolean };
/** Fonte única do caixa: só recebimentos cuja data é conhecida, inclusive os parciais. */
export function recebimentosNoPeriodo(db: DB, inicio: string, fim: string) {
  return db.orcamentos.filter((o) => o.status === "aprovado").flatMap((pedido) =>
    recebimentosOrc(db, pedido).flatMap((r) => r.data && r.data >= inicio && r.data <= fim ? [{ ...r, data: r.data, pedido }] : []));
}
/**
 * Confirma o pagamento de um pedido. Sem `rec`, quita o saldo todo.
 * Com `rec`: entrada já paga + valor recebido agora; se sobrar saldo, ele vira desconto
 * (pedido quitado com valor final menor) ou fica em aberto como pagamento parcial.
 */
export function receberPedido(db: DB, id: string, data: string, rec?: Recebimento): DB {
  if (!dataValida(data)) throw new Error("Informe uma data de recebimento válida");
  return { ...db, orcamentos: db.orcamentos.map((o) => {
    if (o.id !== id || o.status !== "aprovado" || o.pago) return o;
    const historico = recebimentosOrc(db, o);
    const jaRecebido = round2(historico.reduce((s, r) => s + r.valor, 0));
    const entrada = rec?.entrada ?? jaRecebido;
    const recebido = round2(rec?.recebido ?? Math.max(0, totalOrc(db, o) - jaRecebido));
    if (![entrada, recebido].every((v) => Number.isFinite(v) && v >= 0)) throw new Error("Informe valores de recebimento válidos");
    if (o.recebimentos && round2(entrada) !== jaRecebido) throw new Error("Os recebimentos anteriores não podem ser alterados aqui");
    if (recebido === 0 && !rec?.restanteDesconto) throw new Error("Informe um valor recebido maior que zero");
    const forma = rec?.forma ?? o.pagamento?.forma ?? "";
    const anteriores = o.recebimentos ? historico : entrada > 0 ? [{ id: `antigo-${o.id}`, data: null, valor: round2(entrada), forma: o.pagamento?.forma ?? "" }] : [];
    const recebimentos = [...anteriores, ...(recebido > 0 ? [{ id: uid(), data, valor: recebido, forma }] : [])];
    const pagamento = { ...(o.pagamento ?? { forma: "" as const, entrada: 0 }), forma, entrada: round2(entrada + recebido) };
    const base = { ...o, pagamento, recebimentos, descontoRecebimento: 0 };
    const restante = round2(totalOrc(db, base) - pagamento.entrada);
    if (restante < 0) throw new Error("O valor recebido não pode ultrapassar o saldo do pedido");
    if (restante <= 0) return { ...base, pago: true, dataPagamento: data };
    if (rec?.restanteDesconto) return { ...base, descontoRecebimento: restante, pago: true, dataPagamento: data };
    return { ...base, pago: false };
  }) };
}