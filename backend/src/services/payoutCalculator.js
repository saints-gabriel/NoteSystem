/**
 * Cálculo de repasses docentes, sem acesso a banco (fácil de testar).
 *
 * Regras:
 *  - A cobrança é ligada ao aluno pelo `studentId`. O nome só é usado como
 *    último recurso, para cobranças antigas sem id, e apenas quando identifica
 *    um único aluno (homônimos nunca são adivinhados).
 *  - Um aluno pode ter vários instrutores: o professor principal (`teacher`)
 *    mais os de `teachers`. O valor pago é dividido em partes iguais entre eles.
 *  - A divisão é feita em centavos: nenhum centavo se perde nem é criado.
 *  - Cobranças que não puderam ser atribuídas a ninguém aparecem em `unassigned`
 *    em vez de sumirem do cálculo em silêncio.
 */

const normalize = (value) =>
  String(value ?? "")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase();

const toCents = (amount) => Math.round(Number(amount || 0) * 100);
const fromCents = (cents) => cents / 100;

/** Divide `cents` em `parts` partes inteiras; os centavos que sobram vão para as primeiras. */
export function splitCents(cents, parts) {
  const base = Math.floor(cents / parts);
  const remainder = cents - base * parts;
  return Array.from({ length: parts }, (_, index) => base + (index < remainder ? 1 : 0));
}

/** Nomes de instrutores do aluno, sem repetição (principal primeiro). */
export function instructorNamesOf(student) {
  const names = [student.teacher, ...(Array.isArray(student.teachers) ? student.teachers : [])];
  const seen = new Set();
  return names.filter((name) => {
    const key = normalize(name);
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/** Aluno da cobrança: por id; sem id, só por nome único (nunca entre homônimos). */
function createStudentResolver(students) {
  const byId = new Map(students.map((student) => [student.id, student]));
  const byName = new Map();
  for (const student of students) {
    const key = normalize(student.name);
    byName.set(key, byName.has(key) ? null : student); // null = nome ambíguo
  }
  return (transaction) => {
    if (transaction.studentId != null) return byId.get(transaction.studentId) ?? null;
    return byName.get(normalize(transaction.student)) ?? null;
  };
}

/**
 * @param {{ transactions: object[], students: object[], teachers: object[] }} data
 *   `transactions` já deve conter apenas as cobranças pagas do período.
 */
export function computePayouts({ transactions, students, teachers }) {
  const studentOf = createStudentResolver(students);
  const teacherByName = new Map(teachers.map((teacher) => [normalize(teacher.name), teacher]));

  const totals = new Map(teachers.map((teacher) => [teacher.id, { cents: 0, studentIds: new Set() }]));
  const unassigned = { count: 0, amount: 0 };

  for (const transaction of transactions) {
    const cents = toCents(transaction.amount);
    const student = studentOf(transaction);
    const instructors = student
      ? instructorNamesOf(student)
          .map((name) => teacherByName.get(normalize(name)))
          .filter(Boolean)
      : [];

    if (!instructors.length) {
      unassigned.count += 1;
      unassigned.amount += cents;
      continue;
    }
    splitCents(cents, instructors.length).forEach((share, index) => {
      const entry = totals.get(instructors[index].id);
      entry.cents += share;
      entry.studentIds.add(student.id);
    });
  }

  const items = teachers.map((teacher) => {
    const { cents, studentIds } = totals.get(teacher.id);
    return {
      teacher: teacher.name,
      commissionRate: teacher.commissionRate,
      students: studentIds.size,
      baseAmount: fromCents(cents),
      payout: Math.round(cents * teacher.commissionRate) / 100,
    };
  });

  return {
    items,
    total: Math.round(items.reduce((sum, item) => sum + item.payout * 100, 0)) / 100,
    unassigned: { count: unassigned.count, amount: fromCents(unassigned.amount) },
  };
}
