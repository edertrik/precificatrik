import { describe, expect, it } from "vitest";
import { ajustarSubtotal, precoBase, subtotal, totalItens, seed, type LinhaOrc } from "@/lib/store";

const banner: LinhaOrc = { id: "banner-editavel", quant: 1, produtoId: "banner", materialId: "lona", processoId: "digital", acabamentoIds: [], altura: 2, largura: 1 };

describe("subtotal editável", () => {
  it("subtotal de R$ 240 em banner 2 × 1 recalcula para R$ 120/m²", () => {
    const db = seed();
    const linha = ajustarSubtotal(db, banner, 240);
    expect(precoBase(db, linha)).toBe(120);
    expect(subtotal(db, linha)).toBe(240);
  });
  it("considera quantidade e área: dois banners 2 × 1 por R$ 240 dão R$ 60/m²", () => {
    const db = seed();
    const linha = ajustarSubtotal(db, { ...banner, quant: 2 }, 240);
    expect(precoBase(db, linha)).toBe(60);
    expect(subtotal(db, linha)).toBe(240);
  });
  it("recalcula preço por unidade e mantém R$ 100 para três unidades sem perder centavos", () => {
    const db = seed();
    const linha = ajustarSubtotal(db, { ...banner, materialId: "", processoId: "", quant: 3 }, 100);
    expect(linha.precoManual).toBeCloseTo(100 / 3);
    expect(subtotal(db, linha)).toBe(100);
    const orc = db.orcamentos[0];
    if (!orc) throw new Error("Orçamento ausente");
    expect(totalItens(db, { ...orc, linhas: [linha] })).toBe(100);
  });
  it("permite zero e não altera aprovados, dimensões inválidas ou valores inválidos", () => {
    const db = seed();
    expect(subtotal(db, ajustarSubtotal(db, banner, 0))).toBe(0);
    for (const linha of [{ ...banner, quant: 0 }, { ...banner, altura: 0 }, { ...banner, congelado: { custo: 40, preco: 240 } }]) {
      expect(ajustarSubtotal(db, linha, 100)).toBe(linha);
    }
    expect(ajustarSubtotal(db, banner, -1)).toBe(banner);
    expect(ajustarSubtotal(db, banner, NaN)).toBe(banner);
  });
});