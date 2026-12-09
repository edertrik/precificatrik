import { describe, expect, it } from "vitest";
import { PDFDocument, PDFName, PDFRawStream } from "pdf-lib";
import { gerarPdfOrcamento, nomePdfOrcamento, winAnsi } from "@/lib/pdf-orcamento";
import { seed } from "@/lib/store";

describe("PDF do orçamento para download", () => {
  it("gera um arquivo PDF de verdade, com conteúdo", async () => {
    const db = seed();
    const orc = db.orcamentos[0];
    if (!orc) throw new Error("Orçamento ausente na massa de teste");
    const blob = await gerarPdfOrcamento(db, orc);
    expect(blob.type).toBe("application/pdf");
    expect(blob.size).toBeGreaterThan(1000);
    const buf = await new Promise<ArrayBuffer>((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => res(fr.result as ArrayBuffer);
      fr.onerror = () => rej(fr.error);
      fr.readAsArrayBuffer(blob);
    });
    expect(Buffer.from(buf).subarray(0, 5).toString("latin1")).toBe("%PDF-");
  });

  it("inclui a imagem de layout identificada pelo item no PDF do cliente", async () => {
    const db = seed();
    const original = db.orcamentos[0];
    if (!original) throw new Error("Orçamento ausente na massa de teste");
    const primeira = original.linhas[0];
    if (!primeira) throw new Error("Item ausente na massa de teste");
    const orc = {
      ...original,
      linhas: original.linhas.map((linha) => linha.id === primeira.id ? {
        ...linha,
        layout: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
      } : linha),
    };
    const blob = await gerarPdfOrcamento(db, orc);
    const buf = await new Promise<ArrayBuffer>((res, rej) => {
      const fr = new FileReader();
      fr.onload = () => res(fr.result as ArrayBuffer);
      fr.onerror = () => rej(fr.error);
      fr.readAsArrayBuffer(blob);
    });
    const pdf = await PDFDocument.load(buf);
    const imagens = pdf.context.enumerateIndirectObjects().filter(([, objeto]) =>
      objeto instanceof PDFRawStream && objeto.dict.get(PDFName.of("Subtype")) === PDFName.of("Image"));
    expect(pdf.getPageCount()).toBe(2);
    expect(imagens).toHaveLength(1);
  });

  it("gera a versão interna com preço real e margem", async () => {
    const db = seed();
    const orc = db.orcamentos[0];
    if (!orc) throw new Error("Orçamento ausente na massa de teste");
    const blob = await gerarPdfOrcamento(db, orc, { interno: true });
    expect(blob.type).toBe("application/pdf");
    expect(blob.size).toBeGreaterThan(1000);
  });

  it("mantém acentos e troca travessão, aspas curvas e reticências", () => {
    expect(winAnsi("Criação de arte — 3×2 “m” ...")).toBe('Criação de arte - 3×2 "m" ...');
    expect(winAnsi("orçamento ✓")).toBe("orçamento ");
  });

  it("monta o nome do arquivo com número e cliente, sem acentos", () => {
    expect(nomePdfOrcamento({ numero: 2601 } as never, "Trík Comunicação")).toBe("Orcamento-2601-Trik-Comunicacao.pdf");
    expect(nomePdfOrcamento({ numero: 2601 } as never)).toBe("Orcamento-2601.pdf");
  });
});
