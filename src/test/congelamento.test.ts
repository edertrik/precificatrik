import { describe, it, expect } from "vitest";
import { congelarOrcamento, revisarOrcamento, precoUnit, totalOrc, subtotal, seed, type DB } from "@/lib/store";

const base = (): DB => seed();
describe("congelamento de orçamento aprovado", () => {
  it("alterar o preço do material não muda orçamento aprovado; revisão preserva o original", () => {
    const db = base();
    const orc = congelarOrcamento(db, { ...db.orcamentos[0]!, status: "aprovado" });
    const antes = totalOrc(db, orc);
    const caro: DB = { ...db, materiais: db.materiais.map((m) => ({ ...m, preco: m.preco * 3 })) };
    expect(totalOrc(caro, orc)).toBe(antes);
    const rev = revisarOrcamento(caro, orc);
    expect(rev.id).not.toBe(orc.id);
    expect(rev.status).toBe("rascunho");
    expect(totalOrc(caro, rev)).toBeGreaterThan(antes);
    expect(totalOrc(caro, orc)).toBe(antes);
  });
  it("cada item tem preço próprio e o total é a soma dos itens", () => {
    const db = base();
    const o = db.orcamentos.find((x) => x.linhas.length > 1) ?? db.orcamentos[0]!;
    const [a, b] = o.linhas;
    if (b) {
      const pB = precoUnit(db, b);
      const mais = { ...o, linhas: [{ ...a!, quant: a!.quant + 5 }, b] };
      expect(precoUnit(db, mais.linhas[1]!)).toBe(pB);
    }
    const itens = o.linhas.reduce((s, l) => s + subtotal(db, l), 0);
    expect(totalOrc(db, o)).toBeCloseTo(itens + (o.entrega?.valor ?? 0), 2);
  });
});
