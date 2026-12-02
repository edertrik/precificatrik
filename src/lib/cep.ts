import type { Pessoa } from "./store";

export type DadosCEP = { cep: string; logradouro: string; bairro: string; cidade: string; uf: string };

export function validarCEP(cep: string): string {
  if (!/^\d{5}-?\d{3}$/.test(cep.trim())) throw new Error("Informe um CEP válido com 8 dígitos.");
  return cep.replace(/\D/g, "");
}

/** Atualiza apenas os dados públicos de endereço, sem perder número e complemento. */
export function preencherCEP(atual: Pessoa, dados: DadosCEP): Pessoa {
  if ((atual.cep ?? "").replace(/\D/g, "") !== dados.cep.replace(/\D/g, "")) return atual;
  return { ...atual, cep: dados.cep, logradouro: dados.logradouro || atual.logradouro || "",
    bairro: dados.bairro || atual.bairro || "", cidade: dados.cidade || atual.cidade || "", uf: dados.uf || atual.uf || "" };
}

export async function consultarCEP(cep: string): Promise<DadosCEP> {
  const n = validarCEP(cep);
  let inexistente = false;
  for (const url of [`https://viacep.com.br/ws/${n}/json/`, `https://brasilapi.com.br/api/cep/v1/${n}`]) {
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(6000), redirect: "manual" });
      if (response.status === 404) { inexistente = true; continue; }
      if (!response.ok) continue;
      const json: unknown = await response.json();
      if (!json || typeof json !== "object" || Array.isArray(json)) continue;
      const j = json as Record<string, unknown>;
      if (j["erro"]) { inexistente = true; continue; }
      const text = (...keys: string[]) => {
        for (const key of keys) if (typeof j[key] === "string" && j[key].trim()) return j[key].trim();
        return "";
      };
      const cidade = text("localidade", "city"), uf = text("uf", "state");
      if (!cidade || !uf) continue;
      return { cep: `${n.slice(0, 5)}-${n.slice(5)}`, logradouro: text("logradouro", "street"), bairro: text("bairro", "neighborhood"), cidade, uf };
    } catch { /* Usa o serviço alternativo quando há falha de rede ou prazo excedido. */ }
  }
  throw new Error(inexistente ? "CEP não encontrado. Confira o número informado." : "Consulta por CEP indisponível no momento. Tente novamente.");
}