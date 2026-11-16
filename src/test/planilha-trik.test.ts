import { describe, expect, it } from "vitest";
import { importarPlanilhaTrik } from "@/lib/planilha-trik";
import { despesasFixasMensais, type DB } from "@/lib/store";

const base = { contas: [{ id: "a", descricao: "Aluguel", fornecedorId: "", parcelas: [] }], materiais: [], produtos: [], empresa: { faturamentoPrevistoMensal: 0 } } as unknown as DB;

describe("importação da planilha TRIK", () => {
  it("soma as despesas fixas da planilha (R$ 21.734,44) sem duplicar o aluguel", () => {
    const d = importarPlanilhaTrik(base);
    expect(despesasFixasMensais(d)).toBeCloseTo(21734.44, 2);
    expect(d.contas.filter((c) => c.descricao === "Aluguel")).toHaveLength(1);
  });
  it("cadastra o ADS Branco a R$ 13 por m² e é idempotente", () => {
    const d = importarPlanilhaTrik(importarPlanilhaTrik(base));
    const ads = d.materiais.filter((m) => m.nome === "ADS Branco");
    expect(ads).toHaveLength(1);
    expect(ads[0]).toMatchObject({ preco: 13, unidade: "m2" });
  });
});

import { importarVariaveisTrik } from "@/lib/planilha-trik";
import { seed as seedDB, precoUnit as pu, congelarOrcamento as cg } from "@/lib/store";
describe("despesas variáveis da planilha", () => {
  it("importa 2,05% sem materiais, sobe o preço dos itens e não altera aprovados", () => {
    const db0 = { ...seedDB(), custosMensais: [{ mes: "2026-11", faturamento: 10000, impostos: 0, itens: [] }] };
    const linha = db0.orcamentos[2]!.linhas[0]!;
    const aprovado = cg(db0, db0.orcamentos[0]!);
    const db1 = importarVariaveisTrik(db0, "2026-11");
    const itens = db1.custosMensais!.find((c) => c.mes === "2026-11")!.itens;
    expect(itens.reduce((s, i) => s + i.valor, 0)).toBe(205);
    expect(itens.some((i) => /material|lona|tinta/i.test(i.descricao))).toBe(false);
    expect(pu(db1, linha)).toBeGreaterThan(pu(db0, linha));
    expect(pu(db1, aprovado.linhas[0]!)).toBe(pu(db0, aprovado.linhas[0]!));
    expect(db1.empresa.comissao).toBe(0);
    expect(importarVariaveisTrik(db1, "2026-11").custosMensais![0]!.itens.length).toBe(itens.length);
  });
});
