import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/saude-financeira")({
  beforeLoad: () => { throw redirect({ to: "/" }); },
});
