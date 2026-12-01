import { describe, expect, it } from "vitest";
import { match } from "@/components/kit";
import { camposBuscaPessoa, type Pessoa } from "@/lib/store";

const p: Pessoa = { id: "1", tipo: "cliente", pf: false, documento: "27.701.458/0001-24", nome: "Trik Impressão Digital Ltda", nomeFantasia: "Trik", contato: "João", telefone: "(47) 98404-1001", telefoneFixo: "(47) 3351-2000", celular: "(47) 99111-2222", email: "", endereco: "", observacoes: "" };

describe("busca", () => {
  it("encontra por razão social, fantasia, contato e número do pedido", () => {
    expect(match("impressao", ...camposBuscaPessoa(p))).toBe(true);
    expect(match("trik", ...camposBuscaPessoa(p))).toBe(true);
    expect(match("joão", ...camposBuscaPessoa(p))).toBe(true);
    expect(match("2601", 2601, ...camposBuscaPessoa(p))).toBe(true);
  });
  it("encontra por qualquer dos três telefones, com ou sem formatação", () => {
    expect(match("984041001", ...camposBuscaPessoa(p))).toBe(true);
    expect(match("3351-2000", ...camposBuscaPessoa(p))).toBe(true);
    expect(match("99111", ...camposBuscaPessoa(p))).toBe(true);
    expect(match("12345678", ...camposBuscaPessoa(p))).toBe(false);
  });
});
