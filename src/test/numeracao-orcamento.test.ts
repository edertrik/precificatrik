import { beforeEach, describe, expect, it } from "vitest";
import {
  NUMERO_INICIAL_ORCAMENTO,
  inicializarNumeracaoOrcamentos,
  proximoNumeroOrcamento,
  resetDemo,
  revisarOrcamento,
  seed,
  update,
} from "@/lib/store";

describe("numeração dos orçamentos", () => {
  beforeEach(() => localStorage.clear());

  it("renumera os antigos a partir de 2601 sem mudar sua ordem, identidade ou conteúdo", () => {
    const db = seed();
    const antes = db.orcamentos.map((o) => ({ ...o, numero: 0 }));
    const numerado = inicializarNumeracaoOrcamentos(db);

    expect(numerado.orcamentos.map((o) => o.numero)).toEqual([2601, 2602, 2603]);
    expect(numerado.orcamentos.map((o) => ({ ...o, numero: 0 }))).toEqual(antes);
    expect(proximoNumeroOrcamento(numerado)).toBe(2604);
  });

  it("aplica a renumeração uma única vez e preserva inclusões posteriores", () => {
    const numerado = inicializarNumeracaoOrcamentos(seed());
    const novo = { ...numerado.orcamentos[0]!, id: "novo", numero: 2604 };
    const comNovo = { ...numerado, orcamentos: [...numerado.orcamentos, novo] };

    expect(inicializarNumeracaoOrcamentos(comNovo)).toBe(comNovo);
    expect(comNovo.orcamentos.map((o) => o.numero)).toEqual([2601, 2602, 2603, 2604]);
    expect(proximoNumeroOrcamento(comNovo)).toBe(2605);
  });

  it("não repete números quando já existe um orçamento acima de 2601", () => {
    const db = inicializarNumeracaoOrcamentos(seed());
    const existente = { ...db.orcamentos[0]!, id: "maior", numero: 2700 };
    expect(proximoNumeroOrcamento({ ...db, orcamentos: [...db.orcamentos, existente] })).toBe(2701);
  });

  it("usa a mesma sequência ao criar uma revisão", () => {
    const db = inicializarNumeracaoOrcamentos(seed());
    expect(revisarOrcamento(db, db.orcamentos[0]!).numero).toBe(2604);
  });

  it("restaura a demonstração já numerada e mantém a mesma numeração gravada", () => {
    resetDemo();
    let restaurado = seed();
    update((d) => (restaurado = d));
    const gravado = JSON.parse(localStorage.getItem("grafica-db-v1")!) as typeof restaurado;

    expect(restaurado.orcamentos.map((o) => o.numero)).toEqual([2601, 2602, 2603]);
    expect(gravado.orcamentos.map((o) => o.numero)).toEqual([2601, 2602, 2603]);
    expect(gravado.numeracaoOrcamentosVersao).toBe(1);
    expect(NUMERO_INICIAL_ORCAMENTO).toBe(2601);
  });
});
