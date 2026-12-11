import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/saude-financeira")({
  staticData: { sitemap: false },
  beforeLoad: () => { throw redirect({ to: "/" }); },
});
