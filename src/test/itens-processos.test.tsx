import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { Itens } from "@/routes/itens";
import { nav } from "@/routes/__root";
import { resetDemo, type DB } from "@/lib/store";

const gravado = (): DB => JSON.parse(localStorage.getItem("grafica-db-v1") ?? "{}") as DB;

beforeEach(() => {
  localStorage.clear();
  resetDemo();
});

describe("custo de processo dentro de Itens", () => {
  it("inicializa o preço de todos os processos em 20", () => {
    render(<Itens />);
    fireEvent.click(screen.getByRole("button", { name: /^processos/ }));

    expect(gravado().processos.length).toBeGreaterThan(0);
    for (const p of gravado().processos) expect(p.preco).toBe(20);
  });

  it("o menu não oferece mais a tela separada de custos por processo", () => {
    expect(nav.some((n) => (n.to as string) === "/custos-processo")).toBe(false);
    expect(nav.some((n) => (n.to as string) === "/itens")).toBe(true);
  });
});
