import { createServerFn } from "@tanstack/react-start";
import { consultarCEP, validarCEP } from "./cep";

export const consultarEnderecoCEP = createServerFn({ method: "POST" })
  .inputValidator((data: { cep: string }) => ({ cep: validarCEP(data.cep) }))
  .handler(async ({ data }) => {
    try {
      return { dados: await consultarCEP(data.cep), erro: null };
    } catch (e) {
      return { dados: null, erro: e instanceof Error ? e.message : "Não foi possível consultar o CEP." };
    }
  });