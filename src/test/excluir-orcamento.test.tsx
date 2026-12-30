import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ComponentType } from "react";
import { seed, type DB } from "@/lib/store";
const estado = vi.hoisted(() => ({ db: null as DB | null, revogar: vi.fn() }));
vi.mock("@/lib/store", async (original) => ({ ...await original<typeof import("@/lib/store")>(), useDB: () => estado.db!, update: (fn: (d: DB) => DB) => { estado.db = fn(estado.db!); } }));
vi.mock("@tanstack/react-router", async (original) => ({ ...await original<typeof import("@tanstack/react-router")>(), Link: ({ children }: { children: React.ReactNode }) => <span>{children}</span> }));
vi.mock("@tanstack/react-start", async (original) => ({ ...await original<typeof import("@tanstack/react-start")>(), useServerFn: (fn: unknown) => fn }));
vi.mock("@/lib/orcamento-online.functions", () => ({ revogarOrcamento: estado.revogar }));
import { Route } from "@/routes/orcamentos.index";
beforeEach(() => { vi.clearAllMocks(); const d = seed(); estado.db = { ...d, orcamentos: [{ ...d.orcamentos[0]!, linkToken: "a".repeat(64), linkChave: "b".repeat(64) }] }; vi.spyOn(window, "confirm").mockReturnValue(true); });
const abrir = () => { const Lista = Route.options.component as ComponentType; render(<Lista />); fireEvent.click(screen.getByRole("button", { name: "Excluir" })); };
describe("excluir orçamento compartilhado", () => {
 it("aguarda revogar o link antes de remover o orçamento local", async () => {
   let concluir!: (x: { ok: true }) => void;
   estado.revogar.mockImplementation(() => new Promise((resolve) => { concluir = resolve; }));
   abrir(); expect(estado.db!.orcamentos).toHaveLength(1);
   concluir({ ok: true }); await waitFor(() => expect(estado.db!.orcamentos).toHaveLength(0));
 });
 it("não exclui se a revogação falhar", async () => {
   estado.revogar.mockRejectedValue(new Error("offline")); abrir();
   await waitFor(() => expect(screen.getByRole("button", { name: "Excluir" })).toBeEnabled());
   expect(estado.db!.orcamentos).toHaveLength(1);
 });
 it("não exclui um compartilhamento antigo sem a chave do publicador", async () => {
   delete estado.db!.orcamentos[0]!.linkChave; abrir();
   expect(estado.revogar).not.toHaveBeenCalled(); expect(estado.db!.orcamentos).toHaveLength(1);
 });
 it("orçamento não compartilhado continua podendo ser excluído sem pedido ao servidor", () => {
   delete estado.db!.orcamentos[0]!.linkToken; delete estado.db!.orcamentos[0]!.linkChave; abrir();
   expect(estado.revogar).not.toHaveBeenCalled(); expect(estado.db!.orcamentos).toHaveLength(0);
 });
});
