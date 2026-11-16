import { describe, expect, it } from "vitest";
import { importarCatalogo, somenteLista } from "@/lib/catalogo";
import type { DB } from "@/lib/store";

const base = { produtos: [{ id: "p1", nome: "Banner", icone: "Package" }], materiais: [], acabamentos: [], processos: [] } as unknown as DB;

describe("catálogo inicial", () => {
  it("entra desativado e não duplica nem altera existentes", () => {
    const d = importarCatalogo(base);
    expect(d.produtos.filter((p) => p.nome === "Banner")).toHaveLength(1);
    expect(d.produtos[0]?.ativo).toBeUndefined();
    expect(d.produtos.slice(1).every((p) => p.ativo === false)).toBe(true);
    expect(importarCatalogo(d).materiais.length).toBe(d.materiais.length);
  });
  it("lonas por m², ilhós por unidade", () => {
    const d = importarCatalogo(base);
    expect(d.materiais.find((m) => m.nome === "Lona 440g")?.unidade).toBe("m2");
    expect(d.materiais.find((m) => m.nome === "Ilhós metálico")?.unidade).toBe("un");
  });
  it("cadastra todos os itens da lista, inclusive nomes repetidos em categorias distintas", () => {
    const d = importarCatalogo({ ...base, produtos: [] });
    expect(d.produtos).toHaveLength(21);
    expect(d.materiais).toHaveLength(177);
    expect(d.acabamentos).toHaveLength(123);
    expect(d.processos).toHaveLength(9);
    expect(d.acabamentos.filter((a) => a.nome === "Refile")).toHaveLength(4);
    expect(d.materiais.filter((m) => m.nome === "Fita crepe")).toHaveLength(2);
    const repetido = importarCatalogo(d);
    expect(repetido).toEqual(d);
  });
  it("completa a categoria de um cadastro antigo sem mudar preço, vínculos ou ativação", () => {
    const existente = { id: "antigo", nome: "Refile", preco: 23, quantidade: 8, modo: "un" as const, materiais: ["m1"], ativo: true };
    const d = importarCatalogo({ ...base, acabamentos: [existente] });
    expect(d.acabamentos.find((a) => a.id === "antigo")).toEqual({ ...existente, categoria: "Acabamentos de banner e lona" });
    expect(d.acabamentos.filter((a) => a.nome === "Refile")).toHaveLength(4);
    expect(importarCatalogo(d)).toEqual(d);
  });
  it("mantém só itens da lista uma vez e preserva cadastros novos depois", () => {
    const d = somenteLista(importarCatalogo({ ...base, produtos: [{ id: "x", nome: "Produto antigo", icone: "Package" }] }));
    expect(d.produtos.some((p) => p.id === "x")).toBe(false);
    expect(d.produtos).toHaveLength(21);
    const depois = somenteLista({ ...d, produtos: [...d.produtos, { id: "n", nome: "Novo", icone: "Package" }] });
    expect(depois.produtos.some((p) => p.id === "n")).toBe(true);
  });
  it("substitui somente os produtos pela lista de 21 mesmo após a limpeza anterior", () => {
    const original = importarCatalogo({ ...base, listaVersao: 1, produtos: [
      { id: "banner", nome: "Banner", icone: "Package", ativo: true },
      { id: "fora", nome: "Folder", icone: "Package" },
    ] });
    const d = somenteLista(original);
    expect(d.produtos.map((p) => p.nome)).toEqual([
      "Banner", "Faixa", "Adesivo", "Placa", "Totem", "Display", "Cavalete", "Wind banner",
      "Papelaria", "Quadro", "Crachá", "Imã de geladeira", "Cardápio", "Cópias", "Serviços Graficos",
      "Gráfica Rápida", "Caneca", "Camiseta", "Mouse pad", "Lápide em ACM", "Veículos",
    ]);
    expect(d.produtos.find((p) => p.nome === "Banner")).toMatchObject({ id: "banner", ativo: true });
    expect(d.materiais).toBe(original.materiais);
    expect(d.acabamentos).toBe(original.acabamentos);
    expect(d.processos).toBe(original.processos);
    expect(somenteLista(d)).toEqual(d);
    expect(importarCatalogo(d).produtos).toEqual(d.produtos);
  });
});
