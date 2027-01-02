import { describe, expect, it } from "vitest";
import { alertasPainel, deslocarReferencia, evolucaoPainel, faturasNoPeriodo, intervaloPainel, PERIODO_PADRAO, resumoPainel, ticketMedioAnual, validarIntervaloPainel } from "@/lib/painel";
import { seed, type ContaPagar, type Orcamento } from "@/lib/store";

const pedido = (id: string, data: string, status: Orcamento["status"], valor: number, extra: Partial<Orcamento> = {}): Orcamento => ({
  id, numero: Number(id.replace(/\D/g, "")) || 1, clienteId: "c1", data, status, linhas: [], pago: false, criacao: valor, ...extra,
});
const fixa: ContaPagar = { id: "aluguel", descricao: "Aluguel", fornecedorId: "", centro: "fixa", valorMensal: 150, recorrencia: { inicio: "2026-11-14", dia: 14 }, parcelas: [] };
const variavel: ContaPagar = { id: "material", descricao: "Material", fornecedorId: "", centro: "variavel", parcelas: [{ vencimento: "2026-12-20", valor: 80, paga: false }] };
const pagaEmDezembro: ContaPagar = { id: "internet", descricao: "Internet", fornecedorId: "", centro: "variavel", parcelas: [{ vencimento: "2026-11-30", valor: 40, paga: true, dataPagamento: "2026-12-03" }] };

function dbExemplo() {
  const db = seed("2026-12-10");
  return {
    ...db,
    contas: [fixa, variavel, pagaEmDezembro],
    orcamentos: [
      pedido("1", "2026-12-05", "aprovado", 500, { pago: true, dataPagamento: "2026-12-10" }),
      pedido("2", "2026-12-01", "aprovado", 300, { pagamento: { forma: "Boleto parcelado", entrada: 50, parcelas: 2 } }),
      pedido("3", "2026-12-07", "enviado", 200),
      pedido("4", "2026-12-08", "recusado", 100),
      pedido("5", "2026-11-20", "aprovado", 100, { pago: true, dataPagamento: "2026-12-11" }),
    ],
  };
}

describe("painel gerencial", () => {
  it("analisa de 15 de janeiro a 18 de fevereiro incluindo os limites e excluindo os dias de fora", () => {
    const db = dbExemplo();
    db.orcamentos = [
      pedido("1", "2026-01-14", "aprovado", 900),
      pedido("2", "2026-01-15", "aprovado", 100),
      pedido("3", "2026-02-18", "aprovado", 300),
      pedido("4", "2026-02-19", "aprovado", 800),
      pedido("5", "2026-02-01", "enviado", 700),
      pedido("6", "2025-12-31", "aprovado", 50, { pago: true, dataPagamento: "2026-01-15" }),
      pedido("7", "2025-12-30", "aprovado", 70, { pago: true, dataPagamento: "2026-02-18" }),
      pedido("8", "2025-12-29", "aprovado", 90, { pago: true, dataPagamento: "2026-02-19" }),
    ];
    db.contas = [{ ...variavel, parcelas: [
      { vencimento: "2026-01-14", valor: 100, paga: false },
      { vencimento: "2026-01-15", valor: 20, paga: false },
      { vencimento: "2026-02-18", valor: 30, paga: false },
      { vencimento: "2026-02-19", valor: 100, paga: false },
      { vencimento: "2025-12-10", valor: 40, paga: true, dataPagamento: "2026-02-18" },
      { vencimento: "2025-12-11", valor: 80, paga: true, dataPagamento: "2026-02-19" },
    ] }];
    const intervalo = validarIntervaloPainel("2026-01-15", "2026-02-18");
    const resumo = resumoPainel(db, "dia", intervalo.inicio, intervalo);
    expect(resumo).toMatchObject({ intervalo, faturamento: 400, aprovados: 2, criados: 3, recebido: 120, pago: 40, aPagar: 50, aReceber: 400 });
    expect(resumo.orcamentosAbertos).toEqual({ quantidade: 1, valor: 700 });
    const pontos = evolucaoPainel(db, "dia", intervalo.inicio, intervalo);
    expect(pontos.map((p) => [p.inicio, p.fim])).toEqual([["2026-01-15", "2026-01-31"], ["2026-02-01", "2026-02-18"]]);
    expect(pontos.reduce((s, p) => s + p.faturamento, 0)).toBe(400);
    expect(pontos.reduce((s, p) => s + p.recebido, 0)).toBe(120);
    expect(pontos.reduce((s, p) => s + p.pago, 0)).toBe(40);
    const ticket = ticketMedioAnual(db, intervalo.inicio, intervalo);
    expect(ticket).toMatchObject({ faturamento: 400, pedidos: 2, ticketMedio: 200 });
    expect(ticket.meses.map((m) => m.ticketMedio)).toEqual([100, 300]);
  });

  it("aceita um único dia e mantém o gráfico diário exato em intervalos curtos", () => {
    const db = dbExemplo();
    const intervalo = validarIntervaloPainel("2026-12-05", "2026-12-05");
    expect(resumoPainel(db, "mes", intervalo.inicio, intervalo).faturamento).toBe(500);
    expect(evolucaoPainel(db, "mes", intervalo.inicio, intervalo)).toMatchObject([{ inicio: "2026-12-05", fim: "2026-12-05", faturamento: 500 }]);
    expect(evolucaoPainel(db, "ano", "2026-12-05", { inicio: "2026-12-05", fim: "2026-12-07" })).toHaveLength(3);
  });

  it("valida datas vazias, inexistentes e invertidas sem ampliar silenciosamente a análise", () => {
    expect(() => validarIntervaloPainel("", "2026-02-18")).toThrow("Informe as datas inicial e final.");
    expect(() => validarIntervaloPainel("2026-02-30", "2026-03-01")).toThrow();
    expect(() => validarIntervaloPainel("2026-02-18", "2026-01-15")).toThrow("A data final deve ser igual ou posterior à data inicial.");
    expect(() => resumoPainel(dbExemplo(), "dia", "2026-01-15", { inicio: "2026-02-18", fim: "2026-01-15" })).toThrow();
  });

  it("mantém meses de anos diferentes e não corta intervalos após 24 meses", () => {
    const db = dbExemplo();
    db.orcamentos = [pedido("1", "2025-12-31", "aprovado", 100), pedido("2", "2026-01-01", "aprovado", 300), pedido("3", "2027-01-15", "aprovado", 500)];
    const intervalo = validarIntervaloPainel("2025-01-15", "2027-01-18");
    const ticket = ticketMedioAnual(db, intervalo.inicio, intervalo);
    expect(ticket.meses).toHaveLength(25);
    expect(ticket.meses[11]).toMatchObject({ rotulo: "dez/25", ticketMedio: 100 });
    expect(ticket.meses[24]).toMatchObject({ rotulo: "jan/27", ticketMedio: 500 });
    expect(ticket.ticketMedio).toBe(300);
    expect(evolucaoPainel(db, "dia", intervalo.inicio, intervalo).reduce((s, p) => s + p.faturamento, 0)).toBe(900);
    expect(resumoPainel(db, "dia", intervalo.inicio, intervalo).faturamento).toBe(900);
  });

  it("abre mostrando só o dia atual", () => {
    expect(PERIODO_PADRAO).toBe("dia");
    expect(intervaloPainel(PERIODO_PADRAO, "2026-12-05")).toEqual({ inicio: "2026-12-05", fim: "2026-12-05" });
  });

  it("delimita semana, mês, trimestre e ano e navega sem estourar o último dia", () => {
    expect(intervaloPainel("dia", "2026-12-10")).toEqual({ inicio: "2026-12-10", fim: "2026-12-10" });
    expect(intervaloPainel("semana", "2026-12-10")).toEqual({ inicio: "2026-12-07", fim: "2026-12-13" });
    expect(intervaloPainel("mes", "2026-12-10")).toEqual({ inicio: "2026-12-01", fim: "2026-12-31" });
    expect(intervaloPainel("trimestre", "2026-12-10")).toEqual({ inicio: "2026-10-01", fim: "2026-12-31" });
    expect(intervaloPainel("ano", "2026-12-10")).toEqual({ inicio: "2026-01-01", fim: "2026-12-31" });
    expect(deslocarReferencia("2026-01-31", "mes", 1)).toBe("2026-02-28");
    expect(deslocarReferencia("2026-12-10", "trimestre", -1)).toBe("2026-09-10");
  });

  it("separa faturamento, caixa e saldos usando a data de cada evento", () => {
    const resumo = resumoPainel(dbExemplo(), "mes", "2026-12-10");
    expect(resumo.faturamento).toBe(800);
    expect(resumo.recebido).toBe(600);
    expect(resumo.pago).toBe(40);
    expect(resumo.resultado).toBe(560);
    expect(resumo.aReceber).toBe(250);
    expect(resumo.aPagar).toBe(230);
    expect(resumo.orcamentosAbertos).toEqual({ quantidade: 1, valor: 200 });
    expect(resumo.pedidosAndamento).toEqual({ quantidade: 2, valor: 800 });
    expect(resumo.criados).toBe(4);
    expect(resumo.aprovados).toBe(2);
    expect(resumo.recusados).toBe(1);
  });

  it("projeta a conta fixa e não duplica vencimentos na composição", () => {
    const db = dbExemplo();
    const faturas = faturasNoPeriodo(db.contas, { inicio: "2026-12-01", fim: "2026-12-31" });
    expect(faturas.map((f) => f.parcela.vencimento)).toEqual(["2026-12-14", "2026-12-20"]);
    const resumo = resumoPainel(db, "mes", "2026-12-10");
    expect(resumo.despesas.fixa).toBe(150);
    expect(resumo.despesas.variavel).toBe(80);
    expect(resumo.despesas.total).toBe(230);
  });

  it("mantém os totais da evolução iguais aos indicadores do período", () => {
    const db = dbExemplo();
    const evolucao = evolucaoPainel(db, "mes", "2026-12-10");
    const resumo = resumoPainel(db, "mes", "2026-12-10");
    expect(evolucao.reduce((s, p) => s + p.faturamento, 0)).toBe(resumo.faturamento);
    expect(evolucao.reduce((s, p) => s + p.recebido, 0)).toBe(resumo.recebido);
    expect(evolucao.reduce((s, p) => s + p.pago, 0)).toBe(resumo.pago);
    expect(evolucaoPainel(db, "semana", "2026-12-10")).toHaveLength(7);
    expect(evolucaoPainel(db, "ano", "2026-12-10")).toHaveLength(12);
  });

  it("calcula o ticket médio de janeiro a dezembro pela data dos pedidos aprovados", () => {
    const db = dbExemplo();
    db.orcamentos.push(
      pedido("6", "2026-01-10", "aprovado", 500),
      pedido("7", "2026-01-20", "aprovado", 300),
      pedido("8", "2026-01-25", "enviado", 900),
      pedido("9", "2025-01-10", "aprovado", 1000),
    );
    const resumo = ticketMedioAnual(db, "2026-12-10");
    expect(resumo.ano).toBe("2026");
    expect(resumo.meses).toHaveLength(12);
    expect(resumo.meses.map((mes) => mes.rotulo)).toEqual(["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"]);
    expect(resumo.meses[0]).toMatchObject({ nome: "Janeiro", faturamento: 800, pedidos: 2, ticketMedio: 400 });
    expect(resumo.meses[2]).toMatchObject({ faturamento: 0, pedidos: 0, ticketMedio: 0 });
    expect(resumo.meses[10]).toMatchObject({ faturamento: 100, pedidos: 1, ticketMedio: 100 });
    expect(resumo.meses[11]).toMatchObject({ faturamento: 800, pedidos: 2, ticketMedio: 400 });
    expect(resumo.faturamento).toBe(1700);
    expect(resumo.pedidos).toBe(5);
    expect(resumo.ticketMedio).toBe(340);
  });

  it("alerta fixa próxima, boleto aberto e orçamento aguardando retorno", () => {
    const alertas = alertasPainel(dbExemplo(), "2026-12-10", () => "Cliente teste");
    const conta = alertas.find((a) => a.id === "pagar-aluguel-2026-12-14");
    const boleto = alertas.find((a) => a.id === "receber-2");
    const orcamento = alertas.find((a) => a.id === "orcamento-3");
    expect(conta).toMatchObject({ tipo: "pagar", nivel: "proximo", valor: 150, data: "2026-12-14" });
    expect(boleto).toMatchObject({ tipo: "receber", nivel: "info", valor: 250 });
    expect(orcamento).toMatchObject({ tipo: "orcamento", nivel: "info", valor: 200 });
    expect(alertas.some((a) => a.id === "pagar-material-2026-12-20")).toBe(false);
  });
});
