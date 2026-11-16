import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { NovoClienteModal } from "@/components/cliente-form";
import { resetDemo, type Pessoa } from "@/lib/store";

const pessoas = (): Pessoa[] => (JSON.parse(localStorage.getItem("grafica-db-v1")!) as { pessoas: Pessoa[] }).pessoas;

beforeEach(() => {
  localStorage.clear();
  resetDemo();
});

describe("cadastrar cliente pelo orçamento", () => {
  it("salva o cliente no navegador e devolve o cadastro para seleção", () => {
    const salvos: Pessoa[] = [];
    render(<NovoClienteModal open onClose={() => {}} onSalvo={(p) => salvos.push(p)} nomeInicial="Loja Teste" />);
    fireEvent.change(screen.getByLabelText("Nome / Razão social"), { target: { value: "Loja Teste" } });
    fireEvent.click(screen.getByRole("button", { name: "Salvar cliente" }));

    const gravado = pessoas().find((p) => p.nome === "Loja Teste");
    expect(gravado).toBeTruthy();
    expect(gravado?.tipo).toBe("cliente");
    expect(gravado?.id).toBeTruthy();
    expect(salvos[0]?.id).toBe(gravado?.id);
  });

  it("não salva sem nome", () => {
    const antes = pessoas().length;
    const salvos: Pessoa[] = [];
    render(<NovoClienteModal open onClose={() => {}} onSalvo={(p) => salvos.push(p)} />);
    fireEvent.click(screen.getByRole("button", { name: "Salvar cliente" }));
    expect(pessoas()).toHaveLength(antes);
    expect(salvos).toHaveLength(0);
  });
});
