export type DadosCNPJ = {
  nome: string; nomeFantasia: string; telefone: string; email: string;
  logradouro: string; numero: string; complemento: string; bairro: string;
  cidade: string; uf: string; cep: string; endereco: string; contato: string;
};

export function validarCNPJ(cnpj: string) {
  const n = cnpj.replace(/\D/g, "");
  if (n.length !== 14) throw new Error("CNPJ deve ter 14 dígitos");
  return n;
}

function normalizar(j: Record<string, unknown>): DadosCNPJ {
  const txt = (...keys: string[]) => {
    for (const key of keys) {
      const value = j[key];
      if (typeof value === "string" && value.trim()) return value.trim();
      if (typeof value === "number") return String(value);
    }
    return "";
  };
  const nome = txt("razao_social", "nome");
  if (!nome) throw new Error("Resposta incompleta");
  const logradouro = [txt("descricao_tipo_de_logradouro"), txt("logradouro")].filter(Boolean).join(" ");
  const numero = txt("numero"), complemento = txt("complemento"), bairro = txt("bairro");
  const cidade = txt("municipio"), uf = txt("uf"), cep = txt("cep");
  return {
    nome, nomeFantasia: txt("nome_fantasia", "fantasia"), telefone: txt("ddd_telefone_1", "ddd_telefone_2", "telefone"), email: txt("email"),
    logradouro, numero, complemento, bairro, cidade, uf, cep,
    endereco: [txt("logradouro"), numero, complemento, bairro, [cidade, uf].filter(Boolean).join("/"), cep].filter(Boolean).join(", "),
    contato: "",
  };
}

/** Consulta pública com prazo limitado e alternativa para indisponibilidade do serviço. */
export async function consultarCNPJ(cnpj: string): Promise<DadosCNPJ> {
  const n = validarCNPJ(cnpj);
  let naoEncontrado = false;
  for (const url of [`https://brasilapi.com.br/api/cnpj/v1/${n}`, `https://www.receitaws.com.br/v1/cnpj/${n}`]) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(10000) });
      if (r.status === 404) { naoEncontrado = true; continue; }
      if (!r.ok) continue;
      const j: unknown = await r.json();
      if (!j || typeof j !== "object" || Array.isArray(j)) continue;
      const registro = j as Record<string, unknown>;
      if (registro["status"] === "ERROR") {
        naoEncontrado ||= /não encontrado|nao encontrado|inválido|invalido/i.test(String(registro["message"]));
        continue;
      }
      return normalizar(registro);
    } catch { /* Tenta o próximo serviço, inclusive em falhas de rede ou prazo excedido. */ }
  }
  throw new Error(naoEncontrado ? "CNPJ não encontrado. Confira o número informado." : "Consulta por CNPJ indisponível no momento. Tente novamente.");
}