import { update, type DB, type Pessoa } from "./store";

/** Campos de texto gravados sempre em maiúsculas nos cadastros de cliente e fornecedor. */
const CAMPOS_MAISCULO = new Set<keyof Pessoa>([
  "nome", "nomeFantasia", "contato", "logradouro", "numero", "complemento", "bairro", "cidade", "uf", "endereco", "observacoes",
]);

/** Converte um campo do formulário para maiúsculas; e-mail, telefones, documento e CEP ficam como digitados. */
export function campoMaiusculo(campo: keyof Pessoa, valor: string): string {
  return CAMPOS_MAISCULO.has(campo) ? valor.toUpperCase() : valor;
}

/** Normaliza o cadastro inteiro: letras maiúsculas nos campos de texto, números e e-mail intactos. */
export function pessoaMaiuscula(p: Pessoa): Pessoa {
  return {
    ...p,
    nome: p.nome.toUpperCase(),
    contato: p.contato.toUpperCase(),
    endereco: p.endereco.toUpperCase(),
    observacoes: p.observacoes.toUpperCase(),
    ...(p.nomeFantasia ? { nomeFantasia: p.nomeFantasia.toUpperCase() } : {}),
    ...(p.logradouro ? { logradouro: p.logradouro.toUpperCase() } : {}),
    ...(p.numero ? { numero: p.numero.toUpperCase() } : {}),
    ...(p.complemento ? { complemento: p.complemento.toUpperCase() } : {}),
    ...(p.bairro ? { bairro: p.bairro.toUpperCase() } : {}),
    ...(p.cidade ? { cidade: p.cidade.toUpperCase() } : {}),
    ...(p.uf ? { uf: p.uf.toUpperCase() } : {}),
  };
}

export function contatoPorDocumento(pessoas: Pessoa[], documento: string, ignorarId = ""): Pessoa | undefined {
  const numero = documento.replace(/\D/g, "");
  if (numero.length !== 11 && numero.length !== 14) return undefined;
  return pessoas.find((p) => p.id !== ignorarId && p.documento.replace(/\D/g, "") === numero);
}

/** Resolve no momento da gravação, sem sobrescrever o contato de outro documento. */
export function resolverCadastroContato(db: DB, pessoa: Pessoa, somenteNovo = false) {
  const existente = contatoPorDocumento(db.pessoas, pessoa.documento, somenteNovo ? "" : pessoa.id);
  if (existente) return { db, pessoa: existente, reutilizado: true };
  const novo = pessoaMaiuscula(pessoa);
  const jaSalvo = db.pessoas.some((p) => p.id === novo.id);
  return {
    db: { ...db, pessoas: jaSalvo ? db.pessoas.map((p) => p.id === novo.id ? novo : p) : [...db.pessoas, novo] },
    pessoa: novo, reutilizado: false,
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
