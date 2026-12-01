import { update, type DB, type Pessoa } from "./store";

export function contatoPorDocumento(pessoas: Pessoa[], documento: string, ignorarId = ""): Pessoa | undefined {
  const numero = documento.replace(/\D/g, "");
  if (numero.length !== 11 && numero.length !== 14) return undefined;
  return pessoas.find((p) => p.id !== ignorarId && p.documento.replace(/\D/g, "") === numero);
}

/** Resolve no momento da gravação, sem sobrescrever o contato de outro documento. */
export function resolverCadastroContato(db: DB, pessoa: Pessoa, somenteNovo = false) {
  const existente = contatoPorDocumento(db.pessoas, pessoa.documento, somenteNovo ? "" : pessoa.id);
  if (existente) return { db, pessoa: existente, reutilizado: true };
  const jaSalvo = db.pessoas.some((p) => p.id === pessoa.id);
  return {
    db: { ...db, pessoas: jaSalvo ? db.pessoas.map((p) => p.id === pessoa.id ? pessoa : p) : [...db.pessoas, pessoa] },
    pessoa, reutilizado: false,
  };
}

export function gravarContato(pessoa: Pessoa, somenteNovo = false) {
  let resultado: ReturnType<typeof resolverCadastroContato> | undefined;
  update((db) => {
    resultado = resolverCadastroContato(db, pessoa, somenteNovo);
    return resultado.db;
  });
  if (!resultado) throw new Error("Não foi possível salvar o contato");
  return resultado;
}

export const avisoContatoExistente = (pessoa: Pessoa) =>
  `${pessoa.documento.replace(/\D/g, "").length === 11 ? "CPF" : "CNPJ"} já cadastrado: ${pessoa.nome}. Cadastro existente carregado.`;