import { describe, expect, test } from "bun:test";
import { computePayouts, instructorNamesOf, splitCents } from "./payoutCalculator.js";

const teachers = [
  { id: 1, name: "Ana Ribeiro", commissionRate: 0.5 },
  { id: 2, name: "Rafael Costa", commissionRate: 0.4 },
];
const payout = (result, name) => result.items.find((item) => item.teacher === name);

describe("vínculo por id", () => {
  test("usa studentId mesmo quando o nome da cobrança difere do cadastro", () => {
    const students = [{ id: 10, name: "Helena Martins", teacher: "Ana Ribeiro" }];
    const transactions = [{ studentId: 10, student: "helena  martins (antigo)", amount: 400 }];
    const result = computePayouts({ transactions, students, teachers });
    expect(payout(result, "Ana Ribeiro").baseAmount).toBe(400);
    expect(result.unassigned.count).toBe(0);
  });

  test("homônimos não se misturam: cada cobrança segue o seu studentId", () => {
    const students = [
      { id: 10, name: "João Silva", teacher: "Ana Ribeiro" },
      { id: 11, name: "João Silva", teacher: "Rafael Costa" },
    ];
    const transactions = [
      { studentId: 10, student: "João Silva", amount: 100 },
      { studentId: 11, student: "João Silva", amount: 300 },
    ];
    const result = computePayouts({ transactions, students, teachers });
    expect(payout(result, "Ana Ribeiro").baseAmount).toBe(100);
    expect(payout(result, "Rafael Costa").baseAmount).toBe(300);
  });

  test("cobrança antiga sem id: resolve por nome só se for único", () => {
    const unique = [{ id: 10, name: "Théo Álmeida", teacher: "Ana Ribeiro" }];
    const ok = computePayouts({
      transactions: [{ student: "theo almeida", amount: 50 }],
      students: unique,
      teachers,
    });
    expect(payout(ok, "Ana Ribeiro").baseAmount).toBe(50);

    const ambiguous = [
      { id: 10, name: "João Silva", teacher: "Ana Ribeiro" },
      { id: 11, name: "João Silva", teacher: "Rafael Costa" },
    ];
    const bad = computePayouts({
      transactions: [{ student: "João Silva", amount: 80 }],
      students: ambiguous,
      teachers,
    });
    expect(bad.total).toBe(0);
    expect(bad.unassigned).toEqual({ count: 1, amount: 80 });
  });

  test("cobrança sem aluno correspondente aparece em unassigned", () => {
    const result = computePayouts({
      transactions: [{ studentId: 99, student: "?", amount: 120 }],
      students: [],
      teachers,
    });
    expect(result.unassigned).toEqual({ count: 1, amount: 120 });
  });
});

describe("múltiplos instrutores", () => {
  const students = [
    { id: 10, name: "Helena", teacher: "Ana Ribeiro", teachers: ["Rafael Costa", "ana ribeiro"] },
  ];

  test("lista de instrutores não repete o principal", () => {
    expect(instructorNamesOf(students[0])).toEqual(["Ana Ribeiro", "Rafael Costa"]);
  });

  test("divide a cobrança entre os instrutores e aplica a comissão de cada um", () => {
    const result = computePayouts({ transactions: [{ studentId: 10, amount: 400 }], students, teachers });
    expect(payout(result, "Ana Ribeiro")).toMatchObject({ baseAmount: 200, payout: 100, students: 1 });
    expect(payout(result, "Rafael Costa")).toMatchObject({ baseAmount: 200, payout: 80, students: 1 });
    expect(result.total).toBe(180);
  });

  test("não perde centavos na divisão", () => {
    expect(splitCents(1000, 3)).toEqual([334, 333, 333]);
    const three = [...teachers, { id: 3, name: "Marina Lopes", commissionRate: 1 }];
    const s = [{ id: 10, name: "A", teacher: "Ana Ribeiro", teachers: ["Rafael Costa", "Marina Lopes"] }];
    const result = computePayouts({
      transactions: [{ studentId: 10, amount: 10 }],
      students: s,
      teachers: three,
    });
    const base = result.items.reduce((total, item) => total + item.baseAmount * 100, 0);
    expect(Math.round(base)).toBe(1000);
  });

  test("instrutor desconhecido é ignorado; os demais dividem", () => {
    const s = [{ id: 10, name: "A", teacher: "Fulano Inexistente", teachers: ["Rafael Costa"] }];
    const result = computePayouts({ transactions: [{ studentId: 10, amount: 100 }], students: s, teachers });
    expect(payout(result, "Rafael Costa").baseAmount).toBe(100);
  });

  test("aluno com um só professor continua igual ao comportamento anterior", () => {
    const s = [{ id: 10, name: "A", teacher: "Ana Ribeiro" }];
    const result = computePayouts({ transactions: [{ studentId: 10, amount: 420 }], students: s, teachers });
    expect(payout(result, "Ana Ribeiro")).toMatchObject({ baseAmount: 420, payout: 210, students: 1 });
    expect(payout(result, "Rafael Costa").baseAmount).toBe(0);
  });
});
