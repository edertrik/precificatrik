import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { NovoClienteModal } from "@/components/cliente-form";
import { resetDemo, type Pessoa } from "@/lib/store";

beforeEach(() => { localStorage.clear(); resetDemo(); });

it("cadastra como fornecedor e devolve o ID para vincular à conta", () => {
  const salvos: Pessoa[] = [];
  render(<NovoClienteModal open tipo="fornecedor" onClose={() => {}} onSalvo={(p) => salvos.push(p)} />);
  fireEvent.change(screen.getByLabelText("Nome / Razão social"), { target: { value: "Fornecedor de lona" } });
  fireEvent.click(screen.getByRole("button", { name: "Salvar fornecedor" }));
  const raw = localStorage.getItem("grafica-db-v1");
  if (!raw) throw new Error("Cadastro não persistido");
  const pessoas = (JSON.parse(raw) as { pessoas: Pessoa[] }).pessoas;
  const fornecedor = pessoas.find((p) => p.nome === "Fornecedor de lona");
  expect(fornecedor?.tipo).toBe("fornecedor");
  expect(fornecedor?.id).toBeTruthy();
  expect(salvos[0]?.id).toBe(fornecedor?.id);
});