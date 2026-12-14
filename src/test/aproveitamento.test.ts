import { describe, expect, it } from "vitest";
import { consumoBobina, consumoChapa, consumoLinha } from "@/lib/aproveitamento";
import type { DB, LinhaOrc, Material } from "@/lib/store";

describe("consumo de bobina", () => {
  it("peça de 3 × 1,50 m numa bobina de 3,20 m gasta 4,80 m²", () => {
    const c = consumoBobina(3.2, 3, 1.5, 1);
    expect(c?.areaConsumida).toBe(4.8);
    expect(c?.metrosLineares).toBe(1.5);
    expect(c?.emenda).toBe(false);
  });
  it("encaixa várias peças lado a lado na largura", () => {
    // 1 × 0,5 m em bobina de 1,52: 3 por fileira na posição 0,5 → 4 fileiras de 1 m
    expect(consumoBobina(1.52, 1, 0.5, 10)?.metrosLineares).toBe(4);
  });
  it("peça mais larga que a bobina usa emenda", () => {
    const c = consumoBobina(1.52, 2, 2, 1);
    expect(c?.emenda).toBe(true);
    expect(c?.areaConsumida).toBe(6.08); // 2 faixas × 2 m × 1,52
  });
});

describe("consumo de chapa", () => {
  it("10 placas de 0,6 × 0,9 m em chapa 1,22 × 2,44 m usam 3 chapas", () => {
    const c = consumoChapa(1.22, 2.44, 0.6, 0.9, 10);
    expect(c?.porChapa).toBe(4);
    expect(c?.chapas).toBe(3);
  });
  it("peça maior que a chapa é sinalizada", () => {
    expect(consumoChapa(1.22, 2.44, 1.5, 2.5, 1)?.naoCabe).toBe(true);
  });
});

describe("conferência na linha do orçamento", () => {
  const lona: Material = { id: "lona", nome: "Lona", quantidade: 0, preco: 10, unidade: "m2", produtos: [], perda: 3, formatoCompra: { tipo: "bobina", largura: 3.2 } };
  const db = { materiais: [lona], processos: [], acabamentos: [], produtos: [], empresa: {} } as unknown as DB;
  const linha: LinhaOrc = { id: "l", quant: 1, produtoId: "", materialId: "lona", processoId: "", acabamentoIds: [], altura: 3, largura: 1.5 };
  it("avisa quando a sobra passa da perda cadastrada", () => {
    const [r] = consumoLinha(db, linha);
    expect(r?.areaPecas).toBe(4.5);
    expect(r?.areaCobrada).toBe(4.64);
    expect(r?.acimaDoCobrado).toBe(true);
  });
  it("material sem formato não entra na conferência", () => {
    const { formatoCompra: _f, ...sem } = lona;
    expect(consumoLinha({ ...db, materiais: [sem] } as DB, linha)).toEqual([]);
  });
});
