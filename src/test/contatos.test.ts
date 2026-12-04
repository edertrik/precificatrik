import { describe, expect, it } from "vitest";
import { campoMaiusculo, contatoPorDocumento, resolverCadastroContato } from "@/lib/contatos";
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

describe("Cadastro com letras maiúsculas", () => {
  const novo = (extra: Partial<Pessoa>): Pessoa =>
    ({ ...pessoa, id: "", documento: "11.222.333/0001-44", ...extra });

  it("grava nome, fantasia, contato e endereço em maiúsculas", () => {
    const resultado = resolverCadastroContato(
      { ...seed(), pessoas: [pessoa] },
      novo({
        nome: "padaria do zé", nomeFantasia: "pão nosso", contato: "josé da silva",
        logradouro: "rua das acácias", numero: "12", complemento: "sala 3",
        bairro: "santa cecília", cidade: "joinville", uf: "sc",
        endereco: "rua das acácias, 12", observacoes: "pede orçamento por whatsapp",
      }),
      true,
    );
    const salvo = resultado.db.pessoas[1];
    expect(salvo?.nome).toBe("PADARIA DO ZÉ");
    expect(salvo?.nomeFantasia).toBe("PÃO NOSSO");
    expect(salvo?.contato).toBe("JOSÉ DA SILVA");
    expect(salvo?.logradouro).toBe("RUA DAS ACÁCIAS");
    expect(salvo?.numero).toBe("12");
    expect(salvo?.complemento).toBe("SALA 3");
    expect(salvo?.bairro).toBe("SANTA CECÍLIA");
    expect(salvo?.cidade).toBe("JOINVILLE");
    expect(salvo?.uf).toBe("SC");
    expect(salvo?.endereco).toBe("RUA DAS ACÁCIAS, 12");
    expect(salvo?.observacoes).toBe("PEDE ORÇAMENTO POR WHATSAPP");
  });

  it("mantém e-mail e telefone como digitados", () => {
    const resultado = resolverCadastroContato(
      { ...seed(), pessoas: [pessoa] },
      novo({ email: "Ana@Exemplo.com", telefone: "(47) 99999-0000" }),
      true,
    );
    const salvo = resultado.db.pessoas[1];
    expect(salvo?.email).toBe("Ana@Exemplo.com");
    expect(salvo?.telefone).toBe("(47) 99999-0000");
  });

  it("devolve a pessoa já em maiúsculas para quem acabou de cadastrar", () => {
    const resultado = resolverCadastroContato(
      { ...seed(), pessoas: [pessoa] },
      novo({ nome: "loja teste" }),
      true,
    );
    expect(resultado.pessoa.nome).toBe("LOJA TESTE");
  });

  it("não altera o contato reaproveitado", () => {
    const resultado = resolverCadastroContato(
      { ...seed(), pessoas: [pessoa] },
      { ...pessoa, id: "", documento: "27701458000124", nome: "nome digitado" },
      true,
    );
    expect(resultado.pessoa.nome).toBe("Empresa existente");
  });

  it("converte no formulário só os campos de texto", () => {
    expect(campoMaiusculo("nome", "padaria")).toBe("PADARIA");
    expect(campoMaiusculo("observacoes", "entregar amanhã")).toBe("ENTREGAR AMANHÃ");
    expect(campoMaiusculo("email", "ana@exemplo.com")).toBe("ana@exemplo.com");
    expect(campoMaiusculo("telefone", "(47) 99999-0000")).toBe("(47) 99999-0000");
    expect(campoMaiusculo("documento", "27.701.458/0001-24")).toBe("27.701.458/0001-24");
  });
});