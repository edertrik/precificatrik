import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ComponentType } from "react";
import { congelarOrcamento, seed, type DB } from "@/lib/store";

const estado = vi.hoisted(() => ({ db: null as DB | null }));
const servicos = vi.hoisted(() => ({ compartilhar: vi.fn(), ver: vi.fn(), aviso: vi.fn(), pdf: vi.fn() }));
vi.mock("@/lib/store", async (original) => ({
  ...await original<typeof import("@/lib/store")>(),
  useDB: () => estado.db!,
  update: (fn: (db: DB) => DB) => { estado.db = fn(estado.db!); },
}));
vi.mock("@tanstack/react-router", async (original) => ({ ...await original<typeof import("@tanstack/react-router")>(), useNavigate: () => vi.fn() }));
vi.mock("@tanstack/react-start", async (original) => ({ ...await original<typeof import("@tanstack/react-start")>(), useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/orcamento-online.functions", () => ({ compartilharOrcamento: servicos.compartilhar, verOrcamento: servicos.ver }));
vi.mock("@/lib/aviso-pronto", () => ({ enviarAvisoPronto: servicos.aviso }));
vi.mock("@/lib/pdf-orcamento", () => ({ baixarPdfOrcamento: servicos.pdf }));
import { Route } from "@/routes/orcamentos.$id";

beforeEach(() => {
  vi.clearAllMocks();
  const db = seed();
  const o = congelarOrcamento(db, db.orcamentos.find((x) => x.id === "o2")!);
  // Catalogue costs change after approval. Untouched lines must not be repriced.
  estado.db = { ...db, materiais: db.materiais.map((m) => ({ ...m, preco: m.preco * 4 })), orcamentos: [o] };
  vi.spyOn(Route, "useParams").mockReturnValue({ id: o.id });
  servicos.ver.mockResolvedValue(null);
  servicos.compartilhar.mockResolvedValue({ token: "a".repeat(64), chave: "b".repeat(64) });
  servicos.aviso.mockReturnValue("nenhum");
  Object.defineProperty(navigator, "clipboard", { value: { writeText: vi.fn().mockResolvedValue(undefined) }, configurable: true });
});

describe("ações do pedido durante a edição aprovada", () => {
  it.each(["Link de aprovação", "Avisar cliente", "Baixar PDF"])("%s preserva a data da alteração e o custo aprovado", async (acao) => {
    const original = structuredClone(estado.db!.orcamentos[0]!);
    const Editor = Route.options.component as ComponentType;
    render(<Editor />);
    fireEvent.click(await screen.findAllByRole("button", { name: "Editar" }).then((xs) => xs[0]!));
    fireEvent.change(screen.getByLabelText("Valor da criação de arte"), { target: { value: "51" } });
    fireEvent.click(screen.getAllByRole("button", { name: acao })[0]!);
    if (acao === "Link de aprovação") await waitFor(() => expect(screen.getAllByText(/Link de aprovação:/).length).toBeGreaterThan(0));
    await waitFor(() => expect(screen.getByText(/Status: aprovado · Alterado em/)).toBeTruthy());
    const salvo = estado.db!.orcamentos[0]!;
    expect(salvo.alteracoes).toHaveLength(1);
    expect(salvo.data).toBe(original.data);
    expect(salvo.linhas.map((l) => l.congelado)).toEqual(original.linhas.map((l) => l.congelado));
    // A subsequent output action must not overwrite the recorded date or costs.
    fireEvent.click(screen.getAllByRole("button", { name: "Baixar PDF" })[0]!);
    expect(estado.db!.orcamentos[0]!.alteracoes).toEqual(salvo.alteracoes);
    expect(estado.db!.orcamentos[0]!.linhas.map((l) => l.congelado)).toEqual(original.linhas.map((l) => l.congelado));
    expect(servicos.pdf).toHaveBeenLastCalledWith(expect.anything(), expect.objectContaining({ alteracoes: salvo.alteracoes, linhas: salvo.linhas }));
  });
});
