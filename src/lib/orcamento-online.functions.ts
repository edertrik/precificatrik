import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const linhaSchema = z.object({ quant: z.number(), descricao: z.string().max(500), dimensoes: z.string().max(50), unitario: z.number(), subtotal: z.number() });
export const snapshotSchema = z.object({
  numero: z.number(),
  data: z.string().max(20),
  empresa: z.object({ nome: z.string().max(200), logo: z.string().max(2_000_000), linhas: z.array(z.string().max(300)).max(20) }),
  cliente: z.string().max(200),
  descricao: z.string().max(4000),
  linhas: z.array(linhaSchema).max(200),
  total: z.number(),
  extras: z.array(z.string().max(300)).max(10).optional(),
});
export type QuoteSnapshot = z.infer<typeof snapshotSchema>;
const tokenSchema = z.string().regex(/^[a-f0-9]{32,64}$/);

export const gerarDescricao = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ texto: z.string().trim().min(3).max(2000), contexto: z.string().max(2000) }).parse(d))
  .handler(async ({ data }) => {
    const { generateResponse, GatewayError } = await import("@lovable.dev/ai-gateway");
    try {
      const r = await generateResponse({
        model: "openai/gpt-6-astra",
        instructions: "Você é redator de uma gráfica/comunicação visual. Escreva em português do Brasil uma descrição clara, profissional e personalizada do serviço para constar em um orçamento ao cliente. Use 1 a 3 parágrafos curtos, sem preços, sem inventar dados que não foram informados, sem markdown.",
        input: `Descrição do responsável: ${data.texto}\n\nItens do orçamento: ${data.contexto}`,
      });
      let out = "";
      for (const item of r.output ?? []) {
        if (item.type === "message") for (const c of item.content) if (c.type === "output_text") out += c.text;
      }
      if (!out.trim()) return { ok: false as const, error: "A IA não retornou texto. Tente novamente." };
      return { ok: true as const, texto: out.trim() };
    } catch (e) {
      console.error("gerarDescricao", e);
      if (e instanceof GatewayError && e.httpStatus === 402) return { ok: false as const, error: "Créditos de IA esgotados." };
      if (e instanceof GatewayError && e.httpStatus === 429) return { ok: false as const, error: "Muitas solicitações. Aguarde um pouco." };
      return { ok: false as const, error: "Não foi possível gerar a descrição agora." };
    }
  });

async function hashChave(chave: string) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(chave));
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("");
}

export const compartilharOrcamento = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ token: tokenSchema.optional(), chave: tokenSchema.optional(), snapshot: snapshotSchema }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.token && data.chave) {
      const { data: ex } = await supabaseAdmin.from("quote_shares").select("decisao, edit_key_hash").eq("token", data.token).maybeSingle();
      if (ex && ex.edit_key_hash && ex.edit_key_hash === (await hashChave(data.chave))) {
        if (!ex.decisao) await supabaseAdmin.from("quote_shares").update({ snapshot: data.snapshot }).eq("token", data.token).is("decisao", null);
        return { token: data.token, chave: data.chave };
      }
    }
    const token = (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, "");
    const chave = (crypto.randomUUID() + crypto.randomUUID()).replace(/-/g, "");
    const { error } = await supabaseAdmin.from("quote_shares").insert({ token, snapshot: data.snapshot, edit_key_hash: await hashChave(chave) });
    if (error) throw new Error("Não foi possível gerar o link.");
    return { token, chave };
  });

/** Revoga o link só com a chave secreta de quem o publicou, nunca só com o token do cliente. */
export const revogarOrcamento = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ token: tokenSchema, chave: tokenSchema }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: ex, error: leitura } = await supabaseAdmin.from("quote_shares").select("edit_key_hash").eq("token", data.token).maybeSingle();
    if (leitura) throw new Error("Não foi possível desativar o link. Tente novamente.");
    // Já revogado: permite tentar de novo após falha no salvamento local.
    if (!ex) return { ok: true as const };
    const hash = await hashChave(data.chave);
    if (!ex.edit_key_hash || ex.edit_key_hash !== hash) throw new Error("Não foi possível autorizar a desativação do link.");
    const { error } = await supabaseAdmin.from("quote_shares").delete().eq("token", data.token).eq("edit_key_hash", hash);
    if (error) throw new Error("Não foi possível desativar o link. Tente novamente.");
    return { ok: true as const };
  });

export const verOrcamento = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ token: tokenSchema }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin.from("quote_shares").select("snapshot, decisao, decidido_em, nome_responsavel, comentario").eq("token", data.token).maybeSingle();
    if (!row) return null;
    return { snapshot: row.snapshot as unknown as QuoteSnapshot, decisao: row.decisao as "aprovado" | "recusado" | null, decididoEm: row.decidido_em, nome: row.nome_responsavel, comentario: row.comentario };
  });

export const decidirOrcamento = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => z.object({ token: tokenSchema, decisao: z.enum(["aprovado", "recusado"]), nome: z.string().trim().min(2, "Informe seu nome").max(120), comentario: z.string().trim().max(1000).default("") }).parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: rows, error } = await supabaseAdmin.from("quote_shares")
      .update({ decisao: data.decisao, decidido_em: new Date().toISOString(), nome_responsavel: data.nome, comentario: data.comentario || null })
      .eq("token", data.token).is("decisao", null).select("token");
    if (error) throw new Error("Não foi possível registrar.");
    if (!rows?.length) throw new Error("Este orçamento já foi respondido.");
    return { ok: true };
  });
