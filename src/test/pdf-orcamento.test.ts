import { describe, expect, it } from "vitest";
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
