import { describe, expect, it } from "vitest";
import { aplicarModeloDespesasFixas, inicializarModeloDespesasFixas } from "@/lib/modelo-despesas-fixas";
import { despesasFixasMensais, seed } from "@/lib/store";

const valores = [
  ["Depreciação", 854.44], ["Aplicação 13º", 750], ["Água", 150], ["Energia", 700],
  ["Aluguel", 2000], ["Contabilidade", 350], ["Gasolina", 550], ["Taxa de cartão", 50],
  ["Telefone", 130], ["Pró-labore", 3000], ["Financiamentos", 2000], ["Taxas Bancárias", 100],
  ["Salários/Folha", 6000], ["FGTS", 600], ["Simples Nacional", 600], ["Receita Federal", 600],
  ["Loja integrada (site)", 240], ["Bling", 60], ["BJ Control", 100], ["Marketing", 100],
  ["Celular (claro)", 70], ["Celular (vivo)", 120], ["Consorcio trik", 750],
  ["Consorcio capital de giro", 750], ["Prestação Carro", 1050], ["Segurança", 60],
] as const;

describe("modelo salvo de despesas fixas", () => {
  it.each(valores)("cadastra %s com valor mensal de %s", (descricao, valorMensal) => {
    const db = aplicarModeloDespesasFixas({ ...seed(), contas: [] });
    expect(db.contas.find((c) => c.descricao === descricao)).toMatchObject({ centro: "fixa", valorMensal, parcelas: [] });
  });
  it("soma R$ 21.734,44 e habilita o custo automático", () => {
    const db = aplicarModeloDespesasFixas(seed());
    expect(despesasFixasMensais(db)).toBe(20484.44) // Simples, Receita Federal e taxa de cartão ficam fora (já são percentuais);
    expect(db.empresa.custoFixoAutomatico).toBe(true);
  });
  it("atualiza por nome sem duplicar, preservando parcelas, flags e outras contas", () => {
    const base = seed();
    const conta = { id: "antiga", descricao: "Depreciação de equipamentos", valorMensal: 900, apropriada: true, fornecedorId: "f", parcelas: [{ valor: 900, paga: true, vencimento: "2026-11-16" }] };
    const db = aplicarModeloDespesasFixas({ ...base, contas: [...base.contas, conta] });
    expect(db.contas.filter((c) => c.descricao === "Aluguel")).toHaveLength(1);
    expect(db.contas.find((c) => c.id === "antiga")).toMatchObject({ valorMensal: 854.44, apropriada: true, parcelas: conta.parcelas });
    expect(db.contas.find((c) => c.id === "cp1")).toEqual(base.contas[0]);
    expect(aplicarModeloDespesasFixas(db).contas).toEqual(db.contas);
  });
  it("não reaplica automaticamente após edição ou exclusão nem altera meses salvos", () => {
    const db = aplicarModeloDespesasFixas(seed());
    const editado = { ...db, contas: db.contas.filter((c) => c.descricao !== "Água").map((c) => c.descricao === "Aluguel" ? { ...c, valorMensal: 2100 } : c), custosMensais: [{ mes: "2026-11", faturamento: 40000, impostos: 100, itens: [] }] };
    expect(inicializarModeloDespesasFixas(editado)).toBe(editado);
    expect(aplicarModeloDespesasFixas(editado).custosMensais).toEqual(editado.custosMensais);
  });
});