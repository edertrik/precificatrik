import { afterEach, describe, expect, it, vi } from "vitest";
import { enviarAvisoPronto, mensagemPronto } from "@/lib/aviso-pronto";
import type { DB, Orcamento } from "@/lib/store";

const db = (): DB => ({
  pessoas: [{ id: "c1", tipo: "cliente", pf: false, documento: "", nome: "CLIENTE TESTE", contato: "", telefone: "(47) 99999-1234", celular: "", email: "", endereco: "", observacoes: "" }],
  produtos: [], materiais: [], processos: [], acabamentos: [], contas: [], funcionarios: [], impostos: [], orcamentos: [],
  empresa: { nome: "Trik", cnpj: "00.000.000/0001-00", telefone: "", email: "", endereco: "Rua Teste, 100", logo: "", margem: 0, custoFixoMensal: 0 },
});

const pedido = (forma: "Pix" | "Dinheiro" | "Cartão de crédito" | "Boleto à vista"): Orcamento => ({
  id: "o1", numero: 2601, clienteId: "c1", data: "2026-12-11", status: "aprovado", pago: false,
  linhas: [], criacao: 100, pagamento: { forma, entrada: 0 },
});

afterEach(() => vi.restoreAllMocks());

describe("aviso de pedido pronto", () => {
  it("inclui a chave Pix informada quando o pagamento é Pix", () => {
    const texto = mensagemPronto(db(), pedido("Pix"));
    expect(texto).toContain("Forma de pagamento: Pix");
    expect(texto).toContain("Chave PIX (CNPJ): 27.701.458/0001-24");
  });

  it.each(["Dinheiro", "Cartão de crédito", "Boleto à vista"] as const)("não inclui chave Pix quando o pagamento é %s", (forma) => {
    const texto = mensagemPronto(db(), pedido(forma));
    expect(texto).toContain(`Forma de pagamento: ${forma}`);
    expect(texto).not.toContain("Chave PIX");
  });

  it("abre o WhatsApp com a chave Pix codificada na mensagem", () => {
    const abrir = vi.spyOn(window, "open").mockImplementation(() => null);
    expect(enviarAvisoPronto(db(), pedido("Pix"))).toBe("whatsapp");
    const url = String(abrir.mock.calls[0]?.[0]);
    const texto = new URL(url).searchParams.get("text") || "";
    expect(texto).toContain("Chave PIX (CNPJ): 27.701.458/0001-24");
  });
});
