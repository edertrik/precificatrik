import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { nomePdfCatalogo, produtosCatalogo } from "@/lib/catalogo-comercial";
import { gerarPdfCatalogo } from "@/lib/pdf-catalogo";
import { seed, type Produto } from "@/lib/store";

const produto = (id: string, nome: string, categoria: string, extra: Partial<Produto> = {}): Produto => ({ id, nome, categoria, icone: "Package", ...extra });

describe("catálogo comercial de comunicação visual", () => {
  it("inclui somente produtos ativos da categoria, sem levar preço de mercado ou outros dados internos", () => {
    const db = seed();
    db.produtos = [
      produto("1", "Banner", "Comunicação visual", { precoMercado: 240 }),
      produto("2", "Placa", "comunicação Visual", { descricao: "Sinalização sob medida." }),
      produto("3", "Caneca", "Personalizados e brindes"),
      produto("4", "Totem", "Comunicação visual", { ativo: false }),
    ];
    const itens = produtosCatalogo(db);
    expect(itens.map((item) => item.nome)).toEqual(["Banner", "Placa"]);
    expect(itens[1]?.descricao).toBe("Sinalização sob medida.");
    expect(JSON.stringify(itens)).not.toContain("240");
    expect(itens.every((item) => !("precoMercado" in item))).toBe(true);
  });

  it("gera um PDF real e paginado com os produtos do catálogo", async () => {
    const db = seed();
    const nomes = ["Banner", "Faixa", "Adesivo", "Placa", "Totem", "Display", "Cavalete", "Wind banner", "Quadro", "Veículos"];
    db.produtos = nomes.map((nome, indice) => produto(String(indice), nome, "Comunicação visual"));
    db.empresa = { ...db.empresa, nome: "Trik Comunicação Visual", nomeFantasia: "Trik", logo: "" };
    const blob = await gerarPdfCatalogo(db);
    expect(blob.type).toBe("application/pdf");
    expect(blob.size).toBeGreaterThan(1000);
    const buf = await new Promise<ArrayBuffer>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(blob);
    });
    expect(Buffer.from(buf).subarray(0, 5).toString("latin1")).toBe("%PDF-");
    const pdf = await PDFDocument.load(buf);
    expect(pdf.getPageCount()).toBeGreaterThanOrEqual(2);
  });

  it("monta o nome do arquivo sem acentos", () => {
    const db = seed();
    db.empresa = { ...db.empresa, nomeFantasia: "Trík Comunicação" };
    expect(nomePdfCatalogo(db)).toBe("Catalogo-Comunicacao-Visual-Trik-Comunicacao.pdf");
  });
});
