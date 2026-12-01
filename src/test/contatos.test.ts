import { describe, expect, it } from "vitest";
import { contatoPorDocumento, resolverCadastroContato } from "@/lib/contatos";
import { seed, type Pessoa } from "@/lib/store";

const pessoa: Pessoa = { id: "existente", tipo: "cliente", pf: false, documento: "27.701.458/0001-24", nome: "Empresa existente", telefone: "47999999999", contato: "Ana", email: "ana@example.com", endereco: "Rua A", observacoes: "Preservar" };

describe("CPF e CNPJ únicos", () => {
  it("reutiliza CNPJ mesmo sem pontuação e sem sobrescrever dados", () => {
    const db = { ...seed(), pessoas: [pessoa] };
    const resultado = resolverCadastroContato(db, { ...pessoa, id: "novo", documento: "27701458000124", nome: "Nome alterado" }, true);
    expect(resultado.reutilizado).toBe(true);
    expect(resultado.pessoa).toEqual(pessoa);
    expect(resultado.db.pessoas).toEqual([pessoa]);
  });
  it("reutiliza CPF entre cliente e fornecedor", () => {
    const existente = { ...pessoa, pf: true, documento: "123.456.789-09" };
    const resultado = resolverCadastroContato({ ...seed(), pessoas: [existente] }, { ...existente, id: "novo", tipo: "fornecedor", documento: "12345678909" }, true);
    expect(resultado.reutilizado).toBe(true);
    expect(resultado.pessoa.id).toBe("existente");
    expect(resultado.db.pessoas).toEqual([existente]);
  });
  it("não bloqueia a edição do próprio contato", () => {
    const resultado = resolverCadastroContato({ ...seed(), pessoas: [pessoa] }, { ...pessoa, telefone: "47123456789" });
    expect(resultado.reutilizado).toBe(false);
    expect(resultado.db.pessoas).toHaveLength(1);
    expect(resultado.db.pessoas[0]?.telefone).toBe("47123456789");
  });
  it("não permite editar um contato para usar o documento de outro", () => {
    const outro = { ...pessoa, id: "outro", documento: "12345678909", pf: true };
    const db = { ...seed(), pessoas: [pessoa, outro] };
    const resultado = resolverCadastroContato(db, { ...outro, documento: pessoa.documento });
    expect(resultado.reutilizado).toBe(true);
    expect(resultado.pessoa.id).toBe(pessoa.id);
    expect(resultado.db.pessoas).toEqual([pessoa, outro]);
  });
  it("permite documentos vazios e não confunde números incompletos", () => {
    expect(contatoPorDocumento([pessoa], "27.701")).toBeUndefined();
    expect(contatoPorDocumento([{ ...pessoa, documento: "" }], "")).toBeUndefined();
    const resultado = resolverCadastroContato({ ...seed(), pessoas: [pessoa] }, { ...pessoa, id: "novo", documento: "" }, true);
    expect(resultado.db.pessoas).toHaveLength(2);
  });
});