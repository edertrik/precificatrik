import { dataValida, faturasDoMes, recebimentosNoPeriodo, type Fatura } from "./financeiro";
import { round2, saldoOrc, totalOrc, type ContaPagar, type DB, type Orcamento } from "./store";

export type PeriodoPainel = "dia" | "semana" | "mes" | "trimestre" | "ano";
// O Painel abre sempre mostrando o dia; o usuário troca para semana/mês quando quiser.
export const PERIODO_PADRAO: PeriodoPainel = "dia";
export type IntervaloPainel = { inicio: string; fim: string };
export function validarIntervaloPainel(inicio: string, fim: string): IntervaloPainel {
  if (!dataValida(inicio) || !dataValida(fim)) throw new Error("Informe as datas inicial e final.");
  if (inicio > fim) throw new Error("A data final deve ser igual ou posterior à data inicial.");
  return { inicio, fim };
}
export type PontoEvolucao = IntervaloPainel & {
  rotulo: string;
  faturamento: number;
  recebido: number;
  pago: number;
};
export type PontoTicketMedio = {
  mes: string;
  rotulo: string;
  nome: string;
  faturamento: number;
  pedidos: number;
  ticketMedio: number;
};
export type AlertaPainel = {
  id: string;
  tipo: "pagar" | "receber" | "orcamento";
  nivel: "atrasado" | "proximo" | "info";
  titulo: string;
  detalhe: string;
  valor: number;
  data: string;
};

const DIA = 86400000;
const MESES_TICKET = [
  { rotulo: "jan", nome: "Janeiro" },
  { rotulo: "fev", nome: "Fevereiro" },
  { rotulo: "mar", nome: "Março" },
  { rotulo: "abr", nome: "Abril" },
  { rotulo: "mai", nome: "Maio" },
  { rotulo: "jun", nome: "Junho" },
  { rotulo: "jul", nome: "Julho" },
  { rotulo: "ago", nome: "Agosto" },
  { rotulo: "set", nome: "Setembro" },
  { rotulo: "out", nome: "Outubro" },
  { rotulo: "nov", nome: "Novembro" },
  { rotulo: "dez", nome: "Dezembro" },
] as const;
const dataUTC = (data: string) => new Date(`${data}T12:00:00Z`);
const iso = (data: Date) => data.toISOString().slice(0, 10);
const somarDias = (data: string, dias: number) => iso(new Date(dataUTC(data).getTime() + dias * DIA));
const noIntervalo = (data: string, intervalo: IntervaloPainel) => data >= intervalo.inicio && data <= intervalo.fim;
const soma = (valores: number[]) => round2(valores.reduce((total, valor) => total + valor, 0));

function somarMeses(data: string, meses: number): string {
  const original = dataUTC(data);
  const dia = original.getUTCDate();
  const destino = new Date(Date.UTC(original.getUTCFullYear(), original.getUTCMonth() + meses, 1, 12));
  const ultimoDia = new Date(Date.UTC(destino.getUTCFullYear(), destino.getUTCMonth() + 1, 0, 12)).getUTCDate();
  destino.setUTCDate(Math.min(dia, ultimoDia));
  return iso(destino);
}

/** Desloca a referência mantendo o dia sempre que ele existir no mês de destino. */
export function deslocarReferencia(referencia: string, periodo: PeriodoPainel, delta: number): string {
  if (!dataValida(referencia)) return referencia;
  if (periodo === "dia") return somarDias(referencia, delta);
  if (periodo === "semana") return somarDias(referencia, delta * 7);
  const meses = periodo === "mes" ? 1 : periodo === "trimestre" ? 3 : 12;
  return somarMeses(referencia, meses * delta);
}

export function intervaloPainel(periodo: PeriodoPainel, referencia: string): IntervaloPainel {
  if (!dataValida(referencia)) throw new Error("Data de referência inválida");
  const data = dataUTC(referencia);
  if (periodo === "dia") return { inicio: referencia, fim: referencia };
  if (periodo === "semana") {
    const diasDesdeSegunda = (data.getUTCDay() + 6) % 7;
    const inicio = somarDias(referencia, -diasDesdeSegunda);
    return { inicio, fim: somarDias(inicio, 6) };
  }
  if (periodo === "mes") {
    const inicio = `${referencia.slice(0, 7)}-01`;
    return { inicio, fim: somarDias(somarMeses(inicio, 1), -1) };
  }
  if (periodo === "trimestre") {
    const primeiroMes = Math.floor(data.getUTCMonth() / 3) * 3;
    const inicio = iso(new Date(Date.UTC(data.getUTCFullYear(), primeiroMes, 1, 12)));
    return { inicio, fim: somarDias(somarMeses(inicio, 3), -1) };
  }
  return { inicio: `${data.getUTCFullYear()}-01-01`, fim: `${data.getUTCFullYear()}-12-31` };
}

function mesesDoIntervalo(intervalo: IntervaloPainel): string[] {
  const meses: string[] = [];
  let mes = intervalo.inicio.slice(0, 7);
  const fim = intervalo.fim.slice(0, 7);
  while (mes <= fim) {
    meses.push(mes);
    if (mes === fim) break;
    mes = somarMeses(`${mes}-01`, 1).slice(0, 7);
  }
  return meses;
}

/** Inclui parcelas salvas e a projeção das fixas, sem duplicar ocorrências. */
export function faturasNoPeriodo(contas: ContaPagar[], intervalo: IntervaloPainel): Fatura[] {
  const unicas = new Map<string, Fatura>();
  for (const mes of mesesDoIntervalo(intervalo)) {
    for (const fatura of faturasDoMes(contas, mes)) {
      if (!noIntervalo(fatura.parcela.vencimento, intervalo)) continue;
      const chave = `${fatura.conta.id}:${fatura.parcela.vencimento}:${fatura.indice ?? "recorrencia"}`;
      unicas.set(chave, fatura);
    }
  }
  return [...unicas.values()].sort((a, b) => a.parcela.vencimento.localeCompare(b.parcela.vencimento));
}

export function pagamentosNoPeriodo(contas: ContaPagar[], intervalo: IntervaloPainel): Fatura[] {
  return contas.flatMap((conta) => conta.parcelas.flatMap((parcela, indice) => {
    const data = parcela.dataPagamento || parcela.vencimento;
    return parcela.paga && noIntervalo(data, intervalo) ? [{ conta, parcela, indice }] : [];
  })).sort((a, b) => (a.parcela.dataPagamento || a.parcela.vencimento).localeCompare(b.parcela.dataPagamento || b.parcela.vencimento));
}

export function resumoPainel(db: DB, periodo: PeriodoPainel, referencia: string, personalizado?: IntervaloPainel) {
  const intervalo = personalizado ? validarIntervaloPainel(personalizado.inicio, personalizado.fim) : intervaloPainel(periodo, referencia);
  const criadosLista = db.orcamentos.filter((o) => noIntervalo(o.data, intervalo));
  const aprovadosLista = criadosLista.filter((o) => o.status === "aprovado");
  const recebimentosLista = recebimentosNoPeriodo(db, intervalo.inicio, intervalo.fim);
  const emAbertoLista = criadosLista.filter((o) => o.status === "rascunho" || o.status === "enviado");
  const andamentoLista = aprovadosLista.filter((o) => !o.entregueEm);
  const aReceberLista = aprovadosLista.filter((o) => !o.pago);
  const faturas = faturasNoPeriodo(db.contas, intervalo);
  const abertas = faturas.filter((f) => !f.parcela.paga);
  const pagamentos = pagamentosNoPeriodo(db.contas, intervalo);
  const faturamento = soma(aprovadosLista.map((o) => totalOrc(db, o)));
  const recebido = soma(recebimentosLista.map((r) => r.valor));
  const pago = soma(pagamentos.map((f) => f.parcela.valor));
  const fixa = soma(faturas.filter((f) => (f.conta.tipo ?? f.conta.centro) === "fixa").map((f) => f.parcela.valor));
  const variavel = soma(faturas.filter((f) => (f.conta.tipo ?? f.conta.centro) !== "fixa").map((f) => f.parcela.valor));
  const despesasPorNome = new Map<string, number>();
  for (const fatura of faturas) despesasPorNome.set(fatura.conta.descricao, round2((despesasPorNome.get(fatura.conta.descricao) ?? 0) + fatura.parcela.valor));
  return {
    intervalo,
    faturamento,
    recebido,
    pago,
    resultado: round2(recebido - pago),
    aReceber: soma(aReceberLista.map((o) => saldoOrc(db, o))),
    aPagar: soma(abertas.map((f) => f.parcela.valor)),
    orcamentosAbertos: { quantidade: emAbertoLista.length, valor: soma(emAbertoLista.map((o) => totalOrc(db, o))) },
    pedidosAndamento: { quantidade: andamentoLista.length, valor: soma(andamentoLista.map((o) => totalOrc(db, o))) },
    quantidadeRecebimentos: recebimentosLista.length,
    quantidadeReceber: aReceberLista.length,
    quantidadePagar: abertas.length,
    quantidadePagamentos: pagamentos.length,
    criados: criadosLista.length,
    aprovados: aprovadosLista.length,
    recusados: criadosLista.filter((o) => o.status === "recusado").length,
    pendentes: emAbertoLista.length,
    despesas: {
      fixa,
      variavel,
      total: round2(fixa + variavel),
      principais: [...despesasPorNome.entries()].map(([nome, valor]) => ({ nome, valor })).sort((a, b) => b.valor - a.valor).slice(0, 4),
    },
    faturas,
    pagamentos,
    recebimentos: recebimentosLista,
    contasReceber: aReceberLista.sort((a, b) => a.data.localeCompare(b.data)),
  };
}

function intervalosEvolucao(periodo: PeriodoPainel, intervalo: IntervaloPainel): (IntervaloPainel & { rotulo: string })[] {
  const curto = (data: string) => data.slice(8, 10) + "/" + data.slice(5, 7);
  if (periodo === "dia") return [{ ...intervalo, rotulo: curto(intervalo.inicio) }];
  if (periodo === "semana") {
    return Array.from({ length: 7 }, (_, indice) => {
      const data = somarDias(intervalo.inicio, indice);
      return { inicio: data, fim: data, rotulo: curto(data) };
    });
  }
  if (periodo === "mes") {
    const inicioMes = Number(intervalo.inicio.slice(8, 10));
    const fimMes = Number(intervalo.fim.slice(8, 10));
    const pontos: (IntervaloPainel & { rotulo: string })[] = [];
    for (let dia = inicioMes; dia <= fimMes; dia += 7) {
      const ultimo = Math.min(dia + 6, fimMes);
      const inicio = `${intervalo.inicio.slice(0, 7)}-${String(dia).padStart(2, "0")}`;
      const fim = `${intervalo.fim.slice(0, 7)}-${String(ultimo).padStart(2, "0")}`;
      pontos.push({ inicio, fim, rotulo: `${String(dia).padStart(2, "0")}–${String(ultimo).padStart(2, "0")}` });
    }
    return pontos;
  }
  const nomes = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  return mesesDoIntervalo(intervalo).map((mes) => {
    const mensal = intervaloPainel("mes", `${mes}-01`);
    return { ...mensal, rotulo: `${nomes[Number(mes.slice(5, 7)) - 1] ?? mes}${periodo === "ano" ? "" : `/${mes.slice(2, 4)}`}` };
  });
}

/** Faturamento usa a data do pedido; recebimentos e pagamentos usam a data da baixa. */
export function evolucaoPainel(db: DB, periodo: PeriodoPainel, referencia: string, personalizado?: IntervaloPainel): PontoEvolucao[] {
  const intervalo = personalizado ? validarIntervaloPainel(personalizado.inicio, personalizado.fim) : intervaloPainel(periodo, referencia);
  const dias = Math.round((dataUTC(intervalo.fim).getTime() - dataUTC(intervalo.inicio).getTime()) / DIA) + 1;
  const pontos = personalizado && dias <= 31
    ? Array.from({ length: dias }, (_, indice) => {
      const data = somarDias(intervalo.inicio, indice);
      return { inicio: data, fim: data, rotulo: `${data.slice(8, 10)}/${data.slice(5, 7)}` };
    })
    : intervalosEvolucao(personalizado ? "trimestre" : periodo, intervalo);
  return pontos.map((original) => {
    const ponto = { ...original, inicio: original.inicio < intervalo.inicio ? intervalo.inicio : original.inicio, fim: original.fim > intervalo.fim ? intervalo.fim : original.fim };
    const faturamento = db.orcamentos.filter((o) => o.status === "aprovado" && noIntervalo(o.data, ponto));
    const recebimentos = recebimentosNoPeriodo(db, ponto.inicio, ponto.fim);
    const pagamentos = pagamentosNoPeriodo(db.contas, ponto);
    return {
      ...ponto,
      faturamento: soma(faturamento.map((o) => totalOrc(db, o))),
      recebido: soma(recebimentos.map((r) => r.valor)),
      pago: soma(pagamentos.map((f) => f.parcela.valor)),
    };
  });
}

/** Ticket médio pela data do pedido: faturamento aprovado dividido pelos pedidos aprovados. */
export function ticketMedioAnual(db: DB, referencia: string, personalizado?: IntervaloPainel) {
  const intervalo = personalizado ? validarIntervaloPainel(personalizado.inicio, personalizado.fim) : intervaloPainel("ano", referencia);
  const meses = mesesDoIntervalo(intervalo).map<PontoTicketMedio>((mes) => {
    const aprovados = db.orcamentos.filter((o) => o.status === "aprovado" && o.data.startsWith(mes) && noIntervalo(o.data, intervalo));
    const faturamento = soma(aprovados.map((o) => totalOrc(db, o)));
    const pedidos = aprovados.length;
    const info = MESES_TICKET[Number(mes.slice(5, 7)) - 1];
    return {
      mes,
      rotulo: `${info?.rotulo ?? mes}${intervalo.inicio.slice(0, 4) !== intervalo.fim.slice(0, 4) ? `/${mes.slice(2, 4)}` : ""}`,
      nome: `${info?.nome ?? mes}${intervalo.inicio.slice(0, 4) !== intervalo.fim.slice(0, 4) ? ` de ${mes.slice(0, 4)}` : ""}`,
      faturamento,
      pedidos,
      ticketMedio: pedidos ? round2(faturamento / pedidos) : 0,
    };
  });
  const faturamento = soma(meses.map((mes) => mes.faturamento));
  const pedidos = meses.reduce((total, mes) => total + mes.pedidos, 0);
  return {
    ano: intervalo.inicio.slice(0, 4),
    meses,
    faturamento,
    pedidos,
    ticketMedio: pedidos ? round2(faturamento / pedidos) : 0,
  };
}

const diferencaDias = (inicio: string, fim: string) => Math.floor((dataUTC(fim).getTime() - dataUTC(inicio).getTime()) / DIA);

/** Alertas de caixa: vencidos e próximos 7 dias; recebimentos antigos não inventam vencimento de boleto. */
export function alertasPainel(db: DB, hoje: string, nomeCliente: (id: string) => string): AlertaPainel[] {
  if (!dataValida(hoje)) return [];
  const limite = somarDias(hoje, 7);
  const intervalo = { inicio: somarMeses(hoje, -12), fim: somarDias(somarMeses(hoje, 1), -1) };
  const alertasPagar = faturasNoPeriodo(db.contas, intervalo)
    .filter((f) => !f.parcela.paga && f.parcela.vencimento <= limite)
    .map<AlertaPainel>((f) => {
      const dias = diferencaDias(hoje, f.parcela.vencimento);
      const atrasado = f.parcela.vencimento < hoje;
      return {
        id: `pagar-${f.conta.id}-${f.parcela.vencimento}`,
        tipo: "pagar",
        nivel: atrasado ? "atrasado" : "proximo",
        titulo: f.conta.descricao,
        detalhe: atrasado ? `Conta vencida há ${Math.abs(dias)} ${Math.abs(dias) === 1 ? "dia" : "dias"}` : dias === 0 ? "Vence hoje" : `Vence em ${dias} ${dias === 1 ? "dia" : "dias"}`,
        valor: f.parcela.valor,
        data: f.parcela.vencimento,
      };
    });
  const alertasReceber = db.orcamentos.flatMap<AlertaPainel>((o) => {
    const dias = diferencaDias(o.data, hoje);
    const boleto = o.pagamento?.forma.startsWith("Boleto") ?? false;
    if (o.status !== "aprovado" || o.pago || dias < 0 || (dias < 7 && !boleto)) return [];
    return [{
      id: `receber-${o.id}`,
      tipo: "receber",
      nivel: dias > 30 ? "atrasado" : "info",
      titulo: `Pedido #${o.numero} · ${nomeCliente(o.clienteId)}`,
      detalhe: `${boleto ? "Boleto em aberto" : "Recebimento em aberto"} há ${dias} ${dias === 1 ? "dia" : "dias"}${boleto ? " · vencimento não informado" : ""}`,
      valor: saldoOrc(db, o),
      data: o.data,
    }];
  });
  const alertasOrcamento = db.orcamentos.flatMap<AlertaPainel>((o) => {
    const dias = diferencaDias(o.data, hoje);
    if (o.status !== "enviado" || dias < 3) return [];
    return [{
      id: `orcamento-${o.id}`,
      tipo: "orcamento",
      nivel: "info",
      titulo: `Orçamento #${o.numero} · ${nomeCliente(o.clienteId)}`,
      detalhe: `Aguardando retorno do cliente há ${dias} dias`,
      valor: totalOrc(db, o),
      data: o.data,
    }];
  });
  const peso = { atrasado: 0, proximo: 1, info: 2 } as const;
  return [...alertasPagar, ...alertasReceber, ...alertasOrcamento]
    .sort((a, b) => peso[a.nivel] - peso[b.nivel] || a.data.localeCompare(b.data));
}
