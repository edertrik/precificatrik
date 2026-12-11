import { describe, expect, it } from "vitest";
import { conciliarCaixa, importarCaixa, lancarDinheiro, lerExtratoCSV, movimentosCaixa, movimentosSistema, prepararImportacao, resumoCaixa } from "@/lib/fluxo-caixa";
import { seed, type DB } from "@/lib/store";
const banco = "1;1;000;;\n02/01/2026;CREDITO PIX - CLIENTE;001;100,00;C\n03/01/2026;DEBITO PIX - INSUMO;002;20,00;D";
const infinito = 'Data,Hora,Tipo de transação,Nome,Detalhe,Valor\n2026-01-02,01:00:00,Depósito de vendas,Vendas,Depósito InfinitePay,"+R$ 1.234,56"\n2026-01-03,10:00:00,Pix,"FORNECEDOR, LTDA",Enviado,"-R$ 234,56"';
const base = (): DB => ({ ...seed(), contas: [], orcamentos: [] });
describe("fluxo de caixa sem alterar precificação", () => {
  it("lê banco sem cabeçalho, ignora só a linha de identificação e aplica C/D", () => {
    const linhas = lerExtratoCSV(banco, "banco");
    expect(linhas.map((l) => [l.data, l.valor, l.forma])).toEqual([["2026-01-02", 100, "Pix"], ["2026-01-03", -20, "Pix"]]);
  });
  it("lê InfinitePay com vírgula entre aspas e mantém cartão sem inventar débito/crédito", () => {
    const linhas = lerExtratoCSV(infinito, "infinitepay");
    expect(linhas[0]?.valor).toBe(1234.56); expect(linhas[0]?.forma).toBe("Cartão InfinitePay");
    expect(linhas[1]?.valor).toBe(-234.56); expect(linhas[1]?.descricao).toContain("FORNECEDOR, LTDA");
  });
  it("bloqueia arquivo inválido integralmente, sem importação parcial", () => {
    expect(() => lerExtratoCSV(banco + "\n30/02/2026;ERRO;3;10,00;C", "banco")).toThrow("Linha 4");
    expect(() => lerExtratoCSV(infinito.replace("1.234,56", "erro"), "infinitepay")).toThrow();
    expect(() => lerExtratoCSV("Data,Valor\n2026-01-01,1", "infinitepay")).toThrow();
  });
  it("reimportação e repetição no mesmo CSV não duplicam data/descrição/valor na mesma origem", () => {
    const linhas = lerExtratoCSV(banco, "banco");
    const db = importarCaixa(base(), [...linhas, ...linhas]);
    expect(db.lancamentosCaixa).toHaveLength(2);
    expect(prepararImportacao(db, linhas)).toMatchObject({ novos: [], duplicados: 2 });
    expect(importarCaixa(db, linhas).lancamentosCaixa).toHaveLength(2);
  });
  it("preserva cobranças com documentos diferentes mesmo com data, descrição e valor iguais", () => {
    const csv = "1;1;000;;\n09/06/2026;DEBITO PIX COBRANCA;001;26,13;D\n09/06/2026;DEBITO PIX COBRANCA;002;26,13;D";
    const db = importarCaixa(base(), lerExtratoCSV(csv, "banco"));
    expect(db.lancamentosCaixa).toHaveLength(2);
    expect(resumoCaixa(movimentosCaixa(db, "2026")).pago).toBe(52.26);
    expect(importarCaixa(db, lerExtratoCSV(csv, "banco")).lancamentosCaixa).toHaveLength(2);
  });
  it("transferência interna fica no histórico e fora dos totais; saída ao titular não é presumida", () => {
    const b = lerExtratoCSV(banco.replace("CLIENTE", "EDERSON LUIZ DE ANDRADE LOPES"), "banco");
    const i = lerExtratoCSV(infinito.replace("FORNECEDOR, LTDA", "Pix Ederson Luiz de Andrade Lopes"), "infinitepay");
    const db = importarCaixa(importarCaixa(base(), b), i);
    expect(db.lancamentosCaixa?.find((l) => l.valor < 0 && l.origem === "infinitepay")?.categoria).toBe("Retiradas do titular");
    expect(resumoCaixa(movimentosCaixa(db, "2026"))).toMatchObject({ recebido: 1234.56, pago: 254.56, liquido: 980, transferencias: 1 });
  });
  it("Pix entre contas Trik fica fora de entradas e saídas, sem excluir o histórico", () => {
    const b = lerExtratoCSV(banco.replace("CLIENTE", "TRIK IMPRESSOS"), "banco");
    const i = lerExtratoCSV(infinito.replace("FORNECEDOR, LTDA", "Pix TRIK IMPRESSAO DIGITAL LTDA"), "infinitepay");
    const db = importarCaixa(importarCaixa(base(), b), i);
    expect(resumoCaixa(movimentosCaixa(db, "2026"))).toMatchObject({ recebido: 1234.56, pago: 20, transferencias: 2 });
    expect(db.lancamentosCaixa).toHaveLength(4);
  });
  it("dinheiro por data soma centavos exatos e não altera empresa, contas ou orçamentos", () => {
    const antes = base();
    let db = lancarDinheiro(antes, { data: "2026-01-03", descricao: "Entrada", categoria: "Dinheiro em caixa", valor: 0.1 });
    db = lancarDinheiro(db, { data: "2026-01-03", descricao: "Entrada 2", categoria: "Dinheiro em caixa", valor: 0.2 });
    db = lancarDinheiro(db, { data: "2026-02-03", descricao: "Saída", categoria: "Outras despesas", valor: -10 });
    expect(resumoCaixa(movimentosCaixa(db, "2026"))).toMatchObject({ recebido: 0.3, pago: 10, liquido: -9.7 });
    expect(db.empresa).toBe(antes.empresa); expect(db.contas).toBe(antes.contas); expect(db.orcamentos).toBe(antes.orcamentos);
    for (const valor of [0, NaN, Infinity]) expect(() => lancarDinheiro(db, { data: "2026-01-03", descricao: "Inválido", categoria: "Vendas", valor })).toThrow();
  });
  it("importado com possível duplicidade fica pendente, vínculo substitui o recebimento e não quita", () => {
    const db = base();
    db.orcamentos = [{ id: "o", numero: 2601, clienteId: "c1", data: "2026-01-01", status: "aprovado", pago: false, linhas: [], criacao: 200, recebimentos: [{ id: "r", data: "2026-01-02", valor: 100, forma: "Pix" }] }];
    const importado = importarCaixa(db, lerExtratoCSV(banco, "banco"));
    const l = importado.lancamentosCaixa?.[0]; const s = movimentosSistema(db, "2026")[0];
    if (!l || !s) throw new Error("Dados ausentes");
    expect(resumoCaixa(movimentosCaixa(importado, "2026"))).toMatchObject({ recebido: 100, pendentes: 1 });
    const conciliado = conciliarCaixa(importado, l.id, s.id);
    expect(resumoCaixa(movimentosCaixa(conciliado, "2026"))).toMatchObject({ recebido: 100, pago: 20, pendentes: 0 });
    expect(conciliado.orcamentos).toBe(db.orcamentos);
    expect(resumoCaixa(movimentosCaixa(conciliarCaixa(conciliado, l.id, ""), "2026"))).toMatchObject({ recebido: 200 });
    expect(() => conciliarCaixa(conciliado, l.id, "inexistente")).toThrow();
  });
  it("conta paga no mês seguinte usa pagamento, e um vínculo não pode ser reutilizado", () => {
    const db = base(); db.contas = [{ id: "c", descricao: "INSUMO", fornecedorId: "", parcelas: [{ vencimento: "2025-12-10", dataPagamento: "2026-01-03", valor: 20, paga: true }] }];
    const importado = importarCaixa(db, lerExtratoCSV(banco, "banco"));
    const l = importado.lancamentosCaixa?.[1]; const s = movimentosSistema(db, "2026")[0];
    if (!l || !s) throw new Error("Dados ausentes");
    const conciliado = conciliarCaixa(importado, l.id, s.id);
    expect(resumoCaixa(movimentosCaixa(conciliado, "2026"))).toMatchObject({ pago: 20 });
    const outro = { ...l, id: "outro", vinculo: "" }; conciliado.lancamentosCaixa?.push(outro);
    expect(() => conciliarCaixa(conciliado, "outro", s.id)).toThrow();
  });
  it("recebimento registrado depois do extrato sinaliza possível duplicidade sem contar duas vezes", () => {
    const db = importarCaixa(base(), lerExtratoCSV(banco, "banco"));
    db.orcamentos = [{ id: "o", numero: 2601, clienteId: "c1", data: "2026-01-01", status: "aprovado", pago: false, linhas: [], criacao: 200, recebimentos: [{ id: "r", data: "2026-01-02", valor: 100, forma: "Pix" }] }];
    expect(resumoCaixa(movimentosCaixa(db, "2026"))).toMatchObject({ recebido: 100, pendentes: 1 });
  });
});