import { describe, it, expect } from "vitest";
import { seed, custoLinha, maoDeObraEtapas, despesasFixasMensais, type DB } from "@/lib/store";

describe("custos por processo", () => {
  it("minutos por etapa × R$ 15/h entram no custo do item, por m²", () => {
    const db0 = seed();
    const l = { ...db0.orcamentos[0]!.linhas[0]!, altura: 2, largura: 1 };
    const db: DB = { ...db0, processos: db0.processos.map((p) => p.id === l.processoId ? { ...p, unidade: "m2", tempos: { corte: 10, impressao: 20, acabamento: 30 } } : p) };
    const e = maoDeObraEtapas(db, l);
    expect(e.corte).toBeCloseTo(5); expect(e.impressao).toBeCloseTo(10); expect(e.acabamento).toBeCloseTo(15);
    expect(custoLinha(db, l) - custoLinha(db0, l)).toBeCloseTo(30);
  });
  it("folha marcada como apropriada sai do rateio fixo", () => {
    const db = { ...seed(), contas: [{ id: "a", descricao: "Salários", fornecedorId: "", parcelas: [], centro: "fixa" as const, valorMensal: 6000, apropriada: true }, { id: "b", descricao: "Aluguel", fornecedorId: "", parcelas: [], centro: "fixa" as const, valorMensal: 2000 }] };
    expect(despesasFixasMensais(db)).toBe(2000);
  });
});
