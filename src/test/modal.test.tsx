import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Modal } from "@/components/kit";

describe("popups não fecham ao clicar fora", () => {
  it("continua aberto ao clicar no fundo escuro", () => {
    let fechado = 0;
    const { container } = render(
      <Modal open onClose={() => fechado++} title="Novo cadastro">
        <p>conteúdo</p>
      </Modal>,
    );
    const fundo = container.firstElementChild as HTMLElement;
    fireEvent.click(fundo);
    expect(fechado).toBe(0);
    expect(screen.getByText("conteúdo")).toBeTruthy();
  });

  it("fecha pelo x de fechar", () => {
    let fechado = 0;
    render(
      <Modal open onClose={() => fechado++} title="Novo cadastro">
        <p>conteúdo</p>
      </Modal>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(fechado).toBe(1);
  });

  it("fecha pelo botão cancelar", () => {
    let fechado = 0;
    render(
      <Modal open onClose={() => fechado++} title="Novo cadastro">
        <button onClick={() => fechado++}>Cancelar</button>
        <button>Salvar cliente</button>
      </Modal>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(fechado).toBe(1);
  });
});
