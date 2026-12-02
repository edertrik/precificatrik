import { describe, expect, it } from "vitest";
import { despesasFixasMensais, gerarParcelasEmDatas, saldoOrc, seed, totalOrc, type ContaPagar } from "@/lib/store";
import { dataValida, desfazerPagamento, deslocarMes, editarConta, excluirConta, faturasDoMes, pagarFatura, pagamentosDoMes, receitasDoMes, receberPedido, resumoDespesasDoMes, vencimentoMensal } from "@/lib/financeiro";

const conta: ContaPagar = { id: "agua", descricao: "Água", fornecedorId: "", centro: "fixa", valorMensal: 150, parcelas: [], recorrencia: { inicio: "2026-11-14", dia: 14 } };
const fatura = (contas: ContaPagar[], mes: string) => {
  const f = faturasDoMes(contas, mes)[0];
  if (!f) throw new Error("Fatura ausente");
  return f;
};
describe("financeiro mensal", () => {
  it("soma fixas e variáveis no mês pago, mesmo com vencimentos em outros meses", () => {
    let db = { ...seed(), contas: [conta, { ...conta, id: "material", centro: "variavel" as const, parcelas: [{ vencimento: "2027-01-08", valor: 200.35, paga: false }] }] };
    db = pagarFatura(db, fatura([conta], "2026-11"), "2026-12-01");
    db = pagarFatura(db, fatura(db.contas.filter((c) => c.id === "material"), "2027-01"), "2026-12-02");
    expect(resumoDespesasDoMes(db.contas, "2026-12").pago).toBe(350.35);
    expect(resumoDespesasDoMes(db.contas, "2026-12").aberto).toBe(150);
    expect(resumoDespesasDoMes(db.contas, "2026-11").pago).toBe(0);
    expect(resumoDespesasDoMes(db.contas, "2027-01").pago).toBe(0);
    expect(pagamentosDoMes(db.contas, "2026-12").map((f) => f.parcela.dataPagamento)).toEqual(["2026-12-01", "2026-12-02"]);
    const desfeito = desfazerPagamento(db, fatura(db.contas.filter((c) => c.id === "material"), "2027-01"));
    expect(resumoDespesasDoMes(desfeito.contas, "2026-12").pago).toBe(150);
  });
  it("mantém pagamentos antigos sem data e exclui parcelas abertas do total pago", () => {
    const antiga = { ...conta, parcelas: [{ vencimento: "2026-11-14", valor: 150, paga: true }, { vencimento: "2026-11-20", valor: 50, paga: false }] };
    expect(resumoDespesasDoMes([antiga], "2026-11").pago).toBe(150);
    expect(resumoDespesasDoMes([antiga], "2026-11").aberto).toBe(50);
    expect(pagamentosDoMes([antiga], "inválido")).toEqual([]);
  });
  it("mantém receitas antigas sem data de baixa no mês do pedido", () => {
    const pedido = seed().orcamentos[0];
    if (!pedido) throw new Error("Pedido ausente");
    const { dataPagamento: _data, ...antigo } = pedido;
    const recebido = { ...antigo, status: "aprovado" as const, pago: true, data: "2026-12-01" };
    expect(receitasDoMes([recebido], "2026-12")).toEqual([recebido]);
    expect(receitasDoMes([recebido], "2026-11")).toEqual([]);
  });
  it("edita descrição, valor e datas de uma conta variável", () => {
    const variavel = { ...conta, centro: "variavel" as const, parcelas: gerarParcelasEmDatas(300, ["2026-12-03", "2026-12-19", "2027-02-07"]) };
    const editada = editarConta(variavel, { descricao: "Material atualizado", fornecedorId: "fornecedor", total: 450, primeiro: "", vencimentos: ["2026-12-05", "2027-01-08", "2027-02-10"] });
    expect(editada.id).toBe(conta.id);
    expect(editada.descricao).toBe("Material atualizado");
    expect(editada.fornecedorId).toBe("fornecedor");
    expect(editada.parcelas.map((p) => p.valor)).toEqual([150, 150, 150]);
    expect(editada.parcelas.map((p) => p.vencimento)).toEqual(["2026-12-05", "2027-01-08", "2027-02-10"]);
  });
  it("preserva parcelas variáveis pagas e distribui só o saldo restante", () => {
    const paga = { vencimento: "2026-12-03", valor: 100, paga: true, dataPagamento: "2026-12-04" };
    const variavel = { ...conta, centro: "variavel" as const, parcelas: [paga, { vencimento: "2026-12-19", valor: 100, paga: false }] };
    const dados = { descricao: "Água", fornecedorId: "", total: 250, primeiro: "", vencimentos: ["2026-12-10", "2027-01-08"] };
    const editada = editarConta(variavel, dados);
    expect(editada.parcelas[0]).toEqual(paga);
    expect(editada.parcelas[1]).toEqual({ vencimento: "2027-01-08", valor: 150, paga: false });
    expect(() => editarConta(variavel, { ...dados, total: 90 })).toThrow();
    expect(() => editarConta(variavel, { ...dados, vencimentos: ["2026-12-10"] })).toThrow();
  });
  it("edita fixa e próximas cobranças sem alterar o pagamento antigo", () => {
    const paga = { vencimento: "2026-11-14", valor: 150, paga: true, dataPagamento: "2026-11-16" };
    const fixa = { ...conta, parcelas: [paga, { vencimento: "2026-12-14", valor: 150, paga: false }] };
    const editada = editarConta(fixa, { descricao: "Água reajustada", fornecedorId: "", total: 180, primeiro: "2026-11-20", vencimentos: [] });
    expect(editada.parcelas[0]).toEqual(paga);
    expect(fatura([editada], "2026-12").parcela).toEqual({ vencimento: "2026-12-20", valor: 180, paga: false });
    expect(fatura([editada], "2027-01").parcela.valor).toBe(180);
    expect(despesasFixasMensais({ ...seed(), contas: [editada] })).toBe(180);
  });
  it("avança e volta meses com as setas, virando o ano", () => {
    expect(deslocarMes("2026-12", 1)).toBe("2027-01");
    expect(deslocarMes("2026-12", -1)).toBe("2026-11");
    expect(deslocarMes("2026-01", -1)).toBe("2025-12");
    expect(deslocarMes("2026-12", 0)).toBe("2026-12");
    expect(deslocarMes("inválido", 1)).toBe("inválido");
  });
  it("cria cada parcela variável na data escolhida, sem intervalo automático", () => {
    const parcelas = gerarParcelasEmDatas(100, ["2026-12-03", "2026-12-19", "2027-02-07"]);
    expect(parcelas.map((p) => p.vencimento)).toEqual(["2026-12-03", "2026-12-19", "2027-02-07"]);
    expect(parcelas.map((p) => p.valor)).toEqual([33.33, 33.33, 33.34]);
    expect(parcelas.every((p) => !p.paga)).toBe(true);
  });
  it("repete a fixa de 14/11 em 14/12 e 14/01 sem criar parcelas ao visualizar", () => {
    expect(fatura([conta], "2026-11").parcela.vencimento).toBe("2026-11-14");
    expect(fatura([conta], "2026-12").parcela.vencimento).toBe("2026-12-14");
    expect(fatura([conta], "2027-01").parcela.vencimento).toBe("2027-01-14");
    expect(conta.parcelas).toEqual([]);
    expect(faturasDoMes([conta], "2026-10")).toEqual([]);
  });
  it("preserva vencimentos existentes e repete fixas antigas sem duplicar faturas", () => {
    const { recorrencia: _recorrencia, ...semRecorrencia } = conta;
    const antiga = { ...semRecorrencia, parcelas: [{ vencimento: "2026-11-14", valor: 160, paga: true }] };
    expect(faturasDoMes([antiga], "2026-11")).toHaveLength(1);
    expect(fatura([antiga], "2026-11").parcela.valor).toBe(160);
    expect(fatura([antiga], "2026-12").parcela.vencimento).toBe("2026-12-14");
  });
  it("ajusta dia 31 para último dia de fevereiro e mantém 31 em março", () => {
    expect(vencimentoMensal("2027-02", 31)).toBe("2027-02-28");
    expect(vencimentoMensal("2028-02", 31)).toBe("2028-02-29");
    expect(vencimentoMensal("2027-03", 31)).toBe("2027-03-31");
  });
  it("não cria vencimentos para modelos sem data nem repete boletos variáveis", () => {
    const { recorrencia: _recorrencia, ...semRecorrencia } = conta;
    expect(faturasDoMes([semRecorrencia], "2026-11")).toEqual([]);
    const variavel = { ...conta, centro: "variavel" as const, parcelas: [{ vencimento: "2026-11-14", valor: 450, paga: false }] };
    expect(faturasDoMes([variavel], "2026-11")).toHaveLength(1);
    expect(faturasDoMes([variavel], "2026-12")).toEqual([]);
  });
  it("paga apenas a ocorrência selecionada, guarda a data e não muda custo fixo", () => {
    const db = { ...seed(), contas: [conta] };
    const pago = pagarFatura(db, fatura(db.contas, "2026-11"), "2026-11-16");
    expect(fatura(pago.contas, "2026-11").parcela).toEqual({ vencimento: "2026-11-14", valor: 150, paga: true, dataPagamento: "2026-11-16" });
    expect(fatura(pago.contas, "2026-12").parcela.paga).toBe(false);
    expect(despesasFixasMensais(pago)).toBe(150);
    expect(pagarFatura(pago, fatura(db.contas, "2026-11"), "2026-11-16").contas[0]?.parcelas).toHaveLength(1);
    const desfeito = desfazerPagamento(pago, fatura(pago.contas, "2026-11"));
    expect(fatura(desfeito.contas, "2026-11").parcela.paga).toBe(false);
    expect(fatura(desfeito.contas, "2026-11").parcela.dataPagamento).toBeUndefined();
  });
  it("rejeita pagamento sem data ou com data impossível", () => {
    const db = { ...seed(), contas: [conta] };
    expect(() => pagarFatura(db, fatura(db.contas, "2026-11"), "")).toThrow();
    expect(() => pagarFatura(db, fatura(db.contas, "2026-11"), "2026-02-30")).toThrow();
    expect(dataValida("2026-13-01")).toBe(false);
  });
  it("exclui uma fixa sem vencimento que não existe mais e tira seu valor do custo fixo", () => {
    const { recorrencia: _recorrencia, ...semVencimento } = conta;
    const antiga = { ...semVencimento, id: "marketing", descricao: "Marketing antigo", valorMensal: 100 };
    const db = { ...seed(), contas: [antiga, conta] };
    expect(despesasFixasMensais(db)).toBe(250);
    const excluida = excluirConta(db, antiga.id);
    expect(excluida.contas.map((c) => c.id)).toEqual([conta.id]);
    expect(despesasFixasMensais(excluida)).toBe(150);
    expect(excluirConta(excluida, "inexistente").contas).toEqual(excluida.contas);
  });
  it("recebimentos aparecem no mês pago sem alterar o valor ou outros pedidos", () => {
    const db = seed();
    const pedido = db.orcamentos.find((o) => o.status === "aprovado" && !o.pago);
    if (!pedido) throw new Error("Pedido ausente");
    const recebido = receberPedido(db, pedido.id, "2027-01-05");
    expect(receitasDoMes(recebido.orcamentos, "2027-01").map((o) => o.id)).toContain(pedido.id);
    expect(recebido.orcamentos.find((o) => o.id === pedido.id)?.dataPagamento).toBe("2027-01-05");
    expect(receitasDoMes(recebido.orcamentos, "2026-11").map((o) => o.id)).not.toContain(pedido.id);
    expect(recebido.orcamentos.find((o) => o.id === pedido.id)?.linhas).toEqual(pedido.linhas);
  });
  it("recebimento com entrada parcial deixa saldo aberto e desconto fecha a venda com valor menor", () => {
    const db = seed();
    const pedido = db.orcamentos.find((o) => o.status === "aprovado" && !o.pago);
    if (!pedido) throw new Error("Pedido ausente");
    const total = totalOrc(db, pedido);
    const parcial = receberPedido(db, pedido.id, "2027-01-05", { forma: "Pix", entrada: 0, recebido: 10, restanteDesconto: false });
    const p1 = parcial.orcamentos.find((o) => o.id === pedido.id)!;
    expect(p1.pago).toBe(false);
    expect(p1.pagamento?.forma).toBe("Pix");
    expect(saldoOrc(parcial, p1)).toBeCloseTo(total - 10, 2);
    const final = receberPedido(parcial, pedido.id, "2027-01-06", { forma: "Dinheiro", entrada: 10, recebido: 5, restanteDesconto: true });
    const p2 = final.orcamentos.find((o) => o.id === pedido.id)!;
    expect(p2.pago).toBe(true);
    expect(p2.descontoRecebimento).toBeCloseTo(total - 15, 2);
    expect(totalOrc(final, p2)).toBeCloseTo(15, 2);
  });
});
