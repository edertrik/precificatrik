import { describe, expect, it } from "vitest";
import rows from "@/lib/lista-materiais-atualizacao.json";
import { aplicarImport, lerListaOriginal } from "@/lib/itens-excel";
import { inicializarListaAtualizada } from "@/lib/lista-atualizacao";
import { seed, congelarOrcamento, precoUnit } from "@/lib/store";

describe("lista de materiais novembro 2026", () => {
  it("lê as quatro listas independentes na ordem original", () => {
    const d = lerListaOriginal(rows);
    expect(d.produtos).toHaveLength(39);
    expect(d.materiais).toHaveLength(69);
    expect(d.acabamentos).toHaveLength(35);
    expect(d.processos?.map((p) => p["nome"])).toEqual(["Impressão eco-solvente", "Impressão UV", "Recorte eletrônico", "Impressão sublimática", "Impressão laser colorida", "Impressão laser monocromática", "Impressão Jato de tinta monocromática", "Impressão jato de tinta corante", "Impressão jato de tinta pigmentada", "Terceiro"]);
  });
  it("mantém os preços e cobrança informados, incluindo valor 500", () => {
    const db = inicializarListaAtualizada(seed());
    expect(db.materiais.find((m) => m.nome === "Vinil fluorescente")).toMatchObject({ preco: 500, unidade: "m2", perda: 3 });
    expect(db.materiais.find((m) => m.nome === "Papel sulfite 75g")).toMatchObject({ preco: 1.25, unidade: "un" });
    expect(db.materiais.find((m) => m.nome === "Wind Banner 3 mts")).toMatchObject({ preco: 320, unidade: "un" });
    expect(db.acabamentos.find((a) => a.nome === "Dobra Quente")).toMatchObject({ preco: 5, modo: "un" });
    expect(db.acabamentos.find((a) => a.nome === "Furada + Corda e Ventosa")).toMatchObject({ preco: 20, modo: "m2" });
    expect(db.acabamentos.find((a) => a.nome === "Sem Acabamento")?.preco).toBe(0);
  });
  it("preço vazio preserva valor, identidade e vínculos; processos novos começam em 20", () => {
    const db = seed();
    db.materiais.push({ id: "acr", nome: "Acrílico 2 mm", preco: 92, quantidade: 4, unidade: "m2", produtos: ["placa"] });
    const next = inicializarListaAtualizada(db);
    expect(next.materiais.find((m) => m.id === "acr")).toMatchObject({ preco: 92, quantidade: 4, produtos: ["placa"] });
    expect(next.processos.find((p) => p["nome"] === "Terceiro")?.preco).toBe(20);
    expect(next.materiais.find((m) => m.id === "vbb")?.preco).toBe(13);
  });
  it("não reaplica nem exclui cadastros adicionais", () => {
    const db = inicializarListaAtualizada(seed());
    db.materiais[0] = { ...db.materiais[0], preco: 99 } as typeof db.materiais[number];
    expect(inicializarListaAtualizada(db)).toBe(db);
    expect(db.processos.some((p) => p.id === "digital")).toBe(true);
  });
  it("importação futura altera a sequência, aceita preço zero e mantém os ausentes", () => {
    const db = seed();
    const next = aplicarImport(db, { processos: [{ id: "digital", nome: "Impressão Digital", preco: 0 }, { id: "eco", nome: "Impressão Eco Solvente", preco: "32,50" }, { nome: "Nova função", preco: 17 }] }, () => "novo").db;
    expect(next.processos.slice(0, 3).map((p) => [p.id, p.preco])).toEqual([["digital", 0], ["eco", 32.5], ["novo", 17]]);
    expect(next.processos.some((p) => p.id === "plotter")).toBe(true);
  });
  it("rejeita valores inválidos ou duas cobranças na mesma linha", () => {
    expect(() => aplicarImport(seed(), { materiais: [{ nome: "Erro", preco: "abc" }] }, () => "x")).toThrow();
    expect(() => lerListaOriginal([[null, "Produtos", null, "Processos", null, "Materiais"], [null, null, null, null, null, "Chapa", 10, 20]])).toThrow();
  });
  it("preserva o preço aprovado depois de atualizar a lista", () => {
    const db = seed();
    const quote = db.orcamentos[0];
    if (!quote) throw new Error("Orçamento de teste ausente");
    const frozen = congelarOrcamento(db, quote);
    const line = frozen.linhas[0];
    if (!line) throw new Error("Item de teste ausente");
    expect(precoUnit(inicializarListaAtualizada(db), line)).toBe(precoUnit(db, line));
  });
});
import { excluirForaDaLista } from "@/lib/lista-atualizacao";
describe("exclusão dos itens fora da planilha", () => {
  it("deixa só os itens da planilha e não repete depois", () => {
    const d = excluirForaDaLista(inicializarListaAtualizada(seed()));
    expect(d.processos).toHaveLength(10);
    expect(d.materiais).toHaveLength(69);
    expect(d.acabamentos).toHaveLength(35);
    expect(d.produtos).toHaveLength(39);
    const extra = { ...d, materiais: [...d.materiais, { id: "x", nome: "Novo", preco: 1, quantidade: 0, unidade: "m2" as const, produtos: [] }] };
    expect(excluirForaDaLista(extra).materiais).toHaveLength(70);
  });
});
