import { describe, expect, test } from "bun:test";
import { RESOURCES } from "./resources.js";
import { ROLES } from "./roles.js";

describe("permissões de cobranças (issue #21)", () => {
  test("professor não lê, cria nem altera cobranças", () => {
    for (const action of ["read", "create", "update"]) {
      expect(RESOURCES.transactions[action]).not.toContain(ROLES.TEACHER);
    }
  });

  test("administrador continua com acesso total às cobranças", () => {
    for (const action of ["read", "create", "update"]) {
      expect(RESOURCES.transactions[action]).toContain(ROLES.ADMIN);
    }
  });

  test("aluno não acessa cobranças pela API genérica", () => {
    for (const action of ["read", "create", "update"]) {
      expect(RESOURCES.transactions[action]).not.toContain(ROLES.STUDENT);
    }
  });
});
