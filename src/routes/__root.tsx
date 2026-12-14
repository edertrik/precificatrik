import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  useRouterState,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { LayoutDashboard, KanbanSquare, Users, Boxes, FileText, ClipboardCheck, Wallet, Settings, Printer, MessageCircle, BookOpen } from "lucide-react";

import { Toaster } from "@/components/ui/sonner";
import { ThemeSync } from "@/components/theme-sync";
import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="text-7xl font-bold">404</h1>
        <p className="mt-2 text-sm text-muted-foreground">Página não encontrada.</p>
        <Link to="/" className="btn btn-primary mt-6">Voltar ao painel</Link>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold">Esta página não carregou</h1>
        <button onClick={() => { router.invalidate(); reset(); }} className="btn btn-primary mt-6">Tentar novamente</button>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  staticData: { sitemap: false },
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "google-site-verification", content: "mbYwsoW3QbmMidjewmOvpA6-xmIrTviaz82RQJuUDYE" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Gestão Gráfica" },
      { name: "description", content: "Gestão para comunicação visual e gráfica rápida." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.ico", type: "image/x-icon" },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700&family=Sora:wght@600;700&display=swap" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <head><HeadContent /></head>
      <body>{children}<Scripts /></body>
    </html>
  );
}

export const nav = [
  { to: "/", label: "Painel", icon: LayoutDashboard },
  { to: "/clientes", label: "Clientes e fornecedores", icon: Users },
  { to: "/itens", label: "Itens", icon: Boxes },
  { to: "/catalogo", label: "Catálogo", icon: BookOpen },
  { to: "/crm", label: "CRM", icon: KanbanSquare },
  { to: "/orcamentos", label: "Orçamentos", icon: FileText },
  { to: "/pedidos", label: "Pedidos aprovados", icon: ClipboardCheck },
  { to: "/financeiro", label: "Financeiro", icon: Wallet },
  { to: "/configuracoes", label: "Configurações", icon: Settings },
  { to: "/contato", label: "Fale comigo", icon: MessageCircle },
] as const;

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const publico = useRouterState({ select: (r) => r.location.pathname.startsWith("/aprovar/") });
  if (publico) return (
    <QueryClientProvider client={queryClient}>
      <main className="mx-auto max-w-7xl p-4 md:p-8"><Outlet /></main>
      <Toaster richColors />
    </QueryClientProvider>
  );
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeSync />
      <div className="flex min-h-screen">
        <aside className="sidebar-bg no-print sticky top-0 hidden h-screen w-60 shrink-0 flex-col p-4 md:flex">
          <div className="mb-8 flex items-center gap-2 px-2">
            <div className="hero-bg grid size-9 place-items-center rounded-lg"><Printer size={18} /></div>
            <span className="font-display text-lg font-bold">Gestão Gráfica</span>
          </div>
          <nav className="space-y-1">
            {nav.map((n) => (
              <Link key={n.to} to={n.to} activeOptions={{ exact: n.to === "/" }}
                className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm opacity-80 transition hover:bg-sidebar-accent hover:opacity-100"
                activeProps={{ className: "bg-sidebar-accent opacity-100 font-semibold" }}>
                <n.icon size={17} />{n.label}
              </Link>
            ))}
          </nav>
        </aside>
        <div className="flex-1 min-w-0">
          <nav className="sidebar-bg no-print flex gap-1 overflow-x-auto p-2 md:hidden">
            {nav.map((n) => (
              <Link key={n.to} to={n.to} activeOptions={{ exact: n.to === "/" }} className="whitespace-nowrap rounded-md px-3 py-1.5 text-xs"
                activeProps={{ className: "bg-sidebar-accent font-semibold" }}>{n.label}</Link>
            ))}
          </nav>
          <main className="mx-auto max-w-7xl p-4 md:p-8"><Outlet /></main>
        </div>
      </div>
      <Toaster richColors />
    </QueryClientProvider>
  );
}
