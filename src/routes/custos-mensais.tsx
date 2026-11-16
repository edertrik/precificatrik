import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/custos-mensais")({
  beforeLoad: () => { throw redirect({ to: "/financeiro" }); },
});
