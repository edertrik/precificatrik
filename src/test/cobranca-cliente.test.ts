import { afterEach, describe, expect, it, vi } from "vitest";
import { chavePixCobranca, enviarCobranca, mensagemCobranca, registrarCobranca, situacaoCobranca } from "@/lib/cobranca";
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
  it("usa a chave CNPJ 27.701.458/0001-24 quando a empresa não tem CNPJ", () => {
    expect(chavePixCobranca(db())).toBe("27.701.458/0001-24");
  });

  it("substitui o CNPJ provisório de zeros pela chave Pix informada", () => {
    const dados = db();
    dados.empresa.cnpj = "00.000.000/0001-00";
    expect(chavePixCobranca(dados)).toBe("27.701.458/0001-24");
  });

  it("prioriza o CNPJ cadastrado pela empresa", () => {
    const dados = db();
    dados.empresa.cnpj = "12.345.678/0001-90";
    expect(chavePixCobranca(dados)).toBe("12.345.678/0001-90");
  });

  it("identifica entrega ainda não paga", () => {
    expect(situacaoCobranca(pedido({ entregueEm: "2026-12-03" }))).toBe("entregue");
  });

  it("registra a cobrança sem dar baixa e mantém o aviso depois da entrega", () => {
    const dados = db();
    dados.orcamentos = [pedido({ entregueEm: "2026-12-03" })];
    const resultado = registrarCobranca(dados, "o1", "2026-12-03T22:32:00Z");
    const o = resultado.orcamentos[0];
    if (!o) throw new Error("Pedido não encontrado");
    expect(o.cobradoEm).toBe("2026-12-03T22:32:00Z");
    expect(o.pago).toBe(false);
    expect(situacaoCobranca(o)).toBe("cobrado");
    expect(dados.orcamentos[0]?.cobradoEm).toBeUndefined();
  });

  it("pagamento confirmado prevalece sobre entrega e cobrança pendente", () => {
    expect(situacaoCobranca(pedido({ entregueEm: "2026-12-03", cobradoEm: "2026-12-03", pago: true }))).toBe("pago");
  });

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
    const cliente = semTelefone.pessoas[0];
    if (!cliente) throw new Error("Cliente não encontrado");
    cliente.telefone = "";
    expect(enviarCobranca(semTelefone, pedido())).toBe(false);
    expect(abrir).not.toHaveBeenCalled();
  });
});
