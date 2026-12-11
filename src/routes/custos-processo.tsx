import { createFileRoute, redirect } from "@tanstack/react-router";

/** Tela removida: o custo de mão de obra de cada etapa agora fica na aba Processos de Itens. */
export const Route = createFileRoute("/custos-processo")({
  staticData: { sitemap: false },
  beforeLoad: () => { throw redirect({ to: "/itens" }); },
});
