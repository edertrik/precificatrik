import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/custos-mensais")({
  staticData: { sitemap: false },
  beforeLoad: () => { throw redirect({ to: "/financeiro" }); },
});
