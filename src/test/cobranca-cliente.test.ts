import { afterEach, describe, expect, it, vi } from "vitest";
import { enviarCobranca, mensagemCobranca } from "@/lib/cobranca";
import type { DB, Orcamento } from "@/lib/store";

const db = (): DB => ({
  pessoas: [{ id: "c1", tipo: "cliente", pf: false, documento: "", nome: "Sync Studio de Dança", contato: "", telefone: "(47) 99999-1234", celular: "", email: "", endereco: "", observacoes: "" }],
  produtos: [{ id: "p1", nome: "Folder", icone: "file" }],
  materiais: [{ id: "m1", nome: "Papel fotográfico", quantidade: 1, preco: 1, unidade: "un", produtos: [] }],
  processos: [], acabamentos: [], contas: [], funcionarios: [], impostos: [], orcamentos: [],
  empresa: { nome: "Trik", cnpj: "", telefone: "", email: "", endereco: "", logo: "", margem: 0, custoFixoMensal: 0 },
});

const pedido = (extra: Partial<Orcamento> = {}): Orcamento => ({
  id: "o1", numero: 2628, clienteId: "c1", data: "2026-12-03", status: "aprovado", pago: false,
  descricao: "Divulgação de formatura",
  linhas: [{ id: "l1", quant: 500, produtoId: "p1", materialId: "m1", processoId: "", acabamentoIds: [], altura: 1, largura: 1, congelado: { custo: 1.1056, preco: 1.48 } }],
  pagamento: { forma: "Pix", entrada: 0 },
  ...extra,
});

afterEach(() => vi.restoreAllMocks());

describe("cobrança do cliente", () => {
  it("informa pedido, serviço, itens, valor, forma de pagamento e comprovante", () => {
    const texto = mensagemCobranca(db(), pedido());
    expect(texto).toContain("Sync Studio de Dança");
    expect(texto).toContain("Cobrança do pedido #2628");
    expect(texto).toContain("Serviço: Divulgação de formatura");
    expect(texto).toContain("500x Folder — Papel fotográfico");
    expect(texto).toMatch(/Valor do pedido: R\$\s*740,00/);
    expect(texto).toContain("Forma de pagamento: Pix");
    expect(texto).toContain("envie o comprovante para darmos baixa no pedido");
    expect(texto).toContain("Caso já tenha pago, por favor desconsidere esta mensagem.");
  });

  it("cobra o saldo restante quando já existe entrada", () => {
    const texto = mensagemCobranca(db(), pedido({ pagamento: { forma: "Boleto parcelado", parcelas: 2, entrada: 240 } }));
    expect(texto).toMatch(/Entrada já paga: R\$\s*240,00/);
    expect(texto).toMatch(/Saldo a pagar: R\$\s*500,00/);
    expect(texto).toContain("Forma de pagamento: Boleto parcelado em 2x");
  });

  it("abre o WhatsApp do cliente sem confirmar o pagamento", () => {
    const abrir = vi.spyOn(window, "open").mockImplementation(() => null);
    const o = pedido();
    expect(enviarCobranca(db(), o)).toBe(true);
    expect(abrir).toHaveBeenCalledWith(expect.stringMatching(/^https:\/\/wa\.me\/5547999991234\?text=/), "_blank");
    expect(o.pago).toBe(false);
  });

  it("não abre cobrança sem telefone", () => {
    const abrir = vi.spyOn(window, "open").mockImplementation(() => null);
    const semTelefone = db();
    semTelefone.pessoas[0]!.telefone = "";
    expect(enviarCobranca(semTelefone, pedido())).toBe(false);
    expect(abrir).not.toHaveBeenCalled();
  });
});
