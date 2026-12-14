import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, BookOpen, Download } from "lucide-react";
import { toast } from "sonner";
import { Icone, PageHeader } from "@/components/kit";
import { Button } from "@/components/ui/button";
import { nomePdfCatalogo, produtosCatalogo } from "@/lib/catalogo-comercial";
import { companyDetails } from "@/lib/company";
import { baixarPdfCatalogo } from "@/lib/pdf-catalogo";
import { useDB } from "@/lib/store";

export const Route = createFileRoute("/catalogo")({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { title: "Catálogo de comunicação visual — Gestão Gráfica" },
      { name: "description", content: "Catálogo comercial de comunicação visual com os produtos ativos da empresa e download em PDF." },
      { property: "og:title", content: "Catálogo de comunicação visual — Gestão Gráfica" },
      { property: "og:description", content: "Apresente os produtos da empresa e baixe um catálogo em PDF para enviar aos clientes." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Catalogo,
});

function Catalogo() {
  const db = useDB();
  const itens = produtosCatalogo(db);
  const empresa = companyDetails(db.empresa);
  const [busy, setBusy] = useState(false);

  const baixar = async () => {
    if (!itens.length || busy) return;
    setBusy(true);
    try {
      await baixarPdfCatalogo(db);
      toast.success("PDF do catálogo preparado.");
    } catch {
      toast.error("Não foi possível gerar o PDF. Tente novamente.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader title="Catálogo de comunicação visual" sub="Apresentação comercial pronta para baixar e enviar aos clientes.">
        <Link to="/itens" className="btn btn-ghost">Gerenciar produtos</Link>
        <Button onClick={baixar} disabled={busy || !itens.length} title={itens.length ? "Baixar o catálogo em PDF" : "Ative produtos de comunicação visual em Itens"}>
          <Download size={16} />{busy ? "Gerando..." : "Baixar PDF"}
        </Button>
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border bg-secondary p-4 text-sm">
        <span><strong>{itens.length}</strong> {itens.length === 1 ? "produto ativo no catálogo" : "produtos ativos no catálogo"}</span>
        <span className="text-muted-foreground">Sem custos, margens ou preços de mercado.</span>
      </div>

      {itens.length ? (
        <div className="overflow-hidden rounded-2xl border bg-card shadow-sm">
          <section className="hero-bg p-6 md:p-10">
            <div className="flex items-start justify-between gap-6">
              <div className="max-w-2xl">
                <p className="mb-3 text-xs font-bold uppercase tracking-[0.2em] opacity-80">Catálogo comercial</p>
                <h2 className="text-3xl font-bold leading-tight md:text-4xl">Comunicação visual para a sua marca aparecer.</h2>
                <p className="mt-4 max-w-xl text-sm leading-6 opacity-90">Soluções personalizadas para divulgar, identificar e destacar o seu negócio.</p>
                <p className="mt-6 text-lg font-semibold">{empresa.nomeFantasia || empresa.nome}</p>
                {empresa.contatos && <p className="mt-1 text-sm opacity-90">{empresa.contatos}</p>}
              </div>
              {empresa.logo && (
                <div className="hidden shrink-0 rounded-xl bg-card p-4 text-card-foreground sm:block">
                  <img src={empresa.logo} alt={`Logo de ${empresa.nomeFantasia || empresa.nome}`} className="h-24 w-32 object-contain" />
                </div>
              )}
            </div>
          </section>

          <section className="p-5 md:p-8" aria-label="Produtos do catálogo">
            <div className="mb-6 flex items-center gap-3">
              <BookOpen className="text-primary" size={22} />
              <div>
                <h3 className="text-lg font-semibold">Produtos e soluções</h3>
                <p className="text-sm text-muted-foreground">Escolha o produto e solicite um orçamento para a sua necessidade.</p>
              </div>
            </div>
            <div className="grid gap-4 md:grid-cols-2">
              {itens.map((item, indice) => (
                <article key={item.id} className="relative overflow-hidden rounded-xl border bg-card p-5">
                  <div className="hero-bg absolute inset-x-0 top-0 h-1" />
                  <div className="flex gap-4">
                    <div className="grid size-12 shrink-0 place-items-center rounded-xl bg-secondary text-primary">
                      <Icone name={item.icone} size={23} />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-muted-foreground">{String(indice + 1).padStart(2, "0")}</p>
                      <h4 className="mt-0.5 text-lg font-semibold">{item.nome}</h4>
                      <p className="mt-2 text-sm leading-6 text-muted-foreground">{item.descricao}</p>
                      <p className="mt-4 flex items-center gap-1 text-xs font-bold text-primary">Orçamento personalizado <ArrowRight size={14} /></p>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>

          <section className="mx-5 mb-5 rounded-xl bg-secondary p-5 md:mx-8 md:mb-8">
            <h3 className="font-semibold">Como pedir seu orçamento</h3>
            <div className="mt-3 grid gap-3 text-sm md:grid-cols-3">
              <p><strong>1. Escolha</strong><br /><span className="text-muted-foreground">Selecione o produto desejado.</span></p>
              <p><strong>2. Detalhe</strong><br /><span className="text-muted-foreground">Informe medidas, quantidade e a sua ideia.</span></p>
              <p><strong>3. Solicite</strong><br /><span className="text-muted-foreground">Fale com a empresa para receber a proposta.</span></p>
            </div>
          </section>
        </div>
      ) : (
        <div className="card-glow p-8 text-center">
          <BookOpen className="mx-auto text-primary" size={32} />
          <h2 className="mt-4 text-lg font-semibold">Nenhum produto no catálogo</h2>
          <p className="mx-auto mt-2 max-w-lg text-sm text-muted-foreground">Em Itens, ative os produtos da categoria Comunicação visual que a empresa realmente oferece. Eles aparecerão aqui automaticamente.</p>
          <Link to="/itens" className="btn btn-primary mt-5">Abrir produtos <ArrowRight size={16} /></Link>
        </div>
      )}

      <p className="mt-4 text-xs text-muted-foreground">O PDF usa os produtos ativos e os dados da empresa no momento do download. Revise as descrições em Itens antes de enviar aos clientes. Arquivo: {nomePdfCatalogo(db)}</p>
    </div>
  );
}
