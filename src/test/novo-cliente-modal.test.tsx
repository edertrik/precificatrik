import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import { NovoClienteModal } from "@/components/cliente-form";
import { resetDemo, update, type Pessoa } from "@/lib/store";

const pessoas = (): Pessoa[] => (JSON.parse(localStorage.getItem("grafica-db-v1")!) as { pessoas: Pessoa[] }).pessoas;

beforeEach(() => {
  localStorage.clear();
  resetDemo();
});

describe("cadastrar cliente pelo orçamento", () => {
  it.each([
    { pf: false, salvo: "27.701.458/0001-24", digitado: "27701458000124" },
    { pf: true, salvo: "123.456.789-09", digitado: "12345678909" },
  ])("reutiliza documento existente em vez de criar cliente (CPF: $pf)", ({ pf, salvo, digitado }) => {
    const existente: Pessoa = { id: "contato-unico", tipo: "cliente", pf, documento: salvo, nome: "Contato original", telefone: "47999999999", contato: "Ana", email: "ana@example.com", endereco: "Rua A", observacoes: "" };
    update((db) => ({ ...db, pessoas: [existente] }));
    const salvos: Pessoa[] = [];
    render(<NovoClienteModal open onClose={() => {}} onSalvo={(p) => salvos.push(p)} />);
    if (pf) fireEvent.change(screen.getByLabelText("Pessoa"), { target: { value: "pf" } });
    fireEvent.change(screen.getByLabelText(pf ? "CPF" : "CNPJ"), { target: { value: digitado } });
    fireEvent.blur(screen.getByLabelText(pf ? "CPF" : "CNPJ"));
    expect((screen.getByLabelText("Nome / Razão social") as HTMLInputElement).value).toBe("Contato original");
    fireEvent.click(screen.getByRole("button", { name: "Usar cadastro existente" }));
    expect(pessoas()).toEqual([existente]);
    expect(salvos).toEqual([existente]);
  });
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
