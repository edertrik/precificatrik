import { describe, expect, it } from "vitest";
import { aplicarVinculos } from "@/lib/vinculos";
import type { DB } from "@/lib/store";

const db = {
  produtos: [{ id: "banner", nome: "Banner" }, { id: "placa", nome: "Placa" }],
  processos: [{ id: "eco", nome: "Impressão eco-solvente" }, { id: "laser", nome: "Impressão laser colorida" }],
  materiais: [{ id: "lona", nome: "Lona 440g Brilho", produtos: [] }, { id: "pvc", nome: "PVC expandido 2 mm", produtos: [] }],
  acabamentos: [{ id: "ilhos", nome: "Ilhós a cada 10 cm", materiais: [] }],
} as unknown as DB;

describe("vínculos produto > material > processo > acabamento", () => {
  const r = aplicarVinculos(db);
  it("Banner usa lona e não PVC", () => {
    expect(r.materiais.find((m) => m.id === "lona")?.produtos).toContain("banner");
    expect(r.materiais.find((m) => m.id === "pvc")?.produtos).not.toContain("banner");
  });
  it("Lona vai para eco-solvente e não para laser", () => expect(r.materiais.find((m) => m.id === "lona")?.processos).toEqual(["eco"]));
  it("Ilhós aparece na lona", () => expect(r.acabamentos[0]?.materiais).toEqual(["lona"]));
  it("processo e acabamento passam a ligar direto ao produto", () => {
    expect(r.processos.find((p) => p.id === "eco")?.produtos).toContain("banner");
    expect(r.processos.find((p) => p.id === "laser")?.produtos).toEqual([]);
    expect(r.acabamentos[0]?.produtos).toContain("banner");
  });
  it("roda uma vez só", () => expect(aplicarVinculos({ ...r, materiais: [] }).materiais).toEqual([]));
});
