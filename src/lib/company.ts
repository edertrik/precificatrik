import type { Empresa } from "./store";
import type { DadosCNPJ } from "./cnpj";

export function preencherEmpresaCNPJ(e: Empresa, r: DadosCNPJ): Empresa {
  const campos = ["nome", "nomeFantasia", "telefone", "email", "logradouro", "numero", "complemento", "bairro", "cidade", "uf", "cep", "endereco"] as const;
  const dados = Object.fromEntries(campos.filter((k) => r[k]).map((k) => [k, r[k]]));
  return { ...e, ...dados };
}

export function companyDetails(e: Empresa) {
  const location = [e.cidade, e.uf].filter(Boolean).join("/");
  const address = [e.logradouro, e.numero, e.complemento, e.bairro, location, e.cep ? `CEP ${e.cep}` : ""].filter(Boolean).join(", ");
  return {
    nome: e.nome,
    nomeFantasia: e.nomeFantasia || "",
    logo: e.logo,
    registros: [e.cnpj ? `CNPJ: ${e.cnpj}` : "", e.inscricaoEstadual ? `Inscrição estadual: ${e.inscricaoEstadual}` : "", e.inscricaoMunicipal ? `Inscrição municipal: ${e.inscricaoMunicipal}` : ""].filter(Boolean),
    endereco: address || e.endereco,
    contatos: [e.telefone, e.email, e.site].filter(Boolean).join(" · "),
  };
}