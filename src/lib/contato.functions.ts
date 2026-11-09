import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const contatoSchema = z.object({
  nome: z.string().trim().min(1, "Informe seu nome").max(100),
  contato: z.string().trim().min(5, "Informe telefone ou e-mail").max(150),
  empresa: z.string().trim().max(120).optional().default(""),
  mensagem: z.string().trim().min(1, "Escreva uma mensagem").max(1000),
});

export const enviarContato = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => contatoSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { error } = await supabaseAdmin.from("contact_submissions").insert({
      nome: data.nome, contato: data.contato, empresa: data.empresa || null, mensagem: data.mensagem,
    });
    if (error) throw new Error("Não foi possível enviar. Tente pelo WhatsApp.");
    return { ok: true };
  });
