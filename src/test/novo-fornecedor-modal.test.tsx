import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, expect, it } from "vitest";
import { NovoClienteModal } from "@/components/cliente-form";
import { resetDemo, update, type Pessoa } from "@/lib/store";

beforeEach(() => { localStorage.clear(); resetDemo(); });

it("usa cliente com CNPJ existente como fornecedor sem duplicar ou mudar o cadastro", () => {
  const existente: Pessoa = { id: "cliente-existente", tipo: "cliente", pf: false, documento: "27.701.458/0001-24", nome: "Empresa única", telefone: "47999999999", contato: "", email: "", endereco: "", observacoes: "" };
  update((db) => ({ ...db, pessoas: [existente] }));
  const salvos: Pessoa[] = [];
  render(<NovoClienteModal open tipo="fornecedor" onClose={() => {}} onSalvo={(p) => salvos.push(p)} />);
  fireEvent.change(screen.getByLabelText("CNPJ"), { target: { value: "27701458000124" } });
  fireEvent.click(screen.getByRole("button", { name: "Salvar fornecedor" }));
  const raw = localStorage.getItem("grafica-db-v1");
  if (!raw) throw new Error("Cadastro não persistido");
  expect((JSON.parse(raw) as { pessoas: Pessoa[] }).pessoas).toEqual([existente]);
  expect(salvos).toEqual([existente]);
});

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