import { createServerFn } from "@tanstack/react-start";
import { consultarCNPJ, validarCNPJ } from "./cnpj";

export const consultarEmpresaCNPJ = createServerFn({ method: "POST" })
  .inputValidator((data: { cnpj: string }) => ({ cnpj: validarCNPJ(data.cnpj) }))
  .handler(async ({ data }) => {
    try {
      return { dados: await consultarCNPJ(data.cnpj), erro: null };
    } catch (e) {
      return { dados: null, erro: e instanceof Error ? e.message : "Não foi possível consultar o CNPJ." };
    }
  });