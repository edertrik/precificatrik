import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { Itens } from "@/routes/itens";
import { nav } from "@/routes/__root";
import { resetDemo, type DB } from "@/lib/store";

const gravado = (): DB => JSON.parse(localStorage.getItem("grafica-db-v1")!) as DB;

beforeEach(() => {
  localStorage.clear();
  resetDemo();
});

describe("custo de processo dentro de Itens", () => {
  it("edita os minutos de cada etapa na aba Processos", () => {
    render(<Itens />);
    fireEvent.click(screen.getByRole("button", { name: /^processos/ }));

    const input = screen.getAllByLabelText(/^Corte de /)[0]!;
    const nome = (input.getAttribute("aria-label") ?? "").replace("Corte de ", "");
    fireEvent.change(input, { target: { value: "10" } });

    expect(gravado().processos.find((p) => p.nome === nome)?.tempos?.corte).toBe(10);
    expect(screen.getByText("R$ 2,50")).toBeTruthy();
  });

  it("o menu não oferece mais a tela separada de custos por processo", () => {
    expect(nav.some((n) => (n.to as string) === "/custos-processo")).toBe(false);
    expect(nav.some((n) => (n.to as string) === "/itens")).toBe(true);
  });
});
