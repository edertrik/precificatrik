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
