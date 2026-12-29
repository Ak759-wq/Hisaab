export type Row = {
  date: string;
  kind: string;
  amount: string;
  note: string;
  upload?: boolean;
  count?: number;
};
export type Book = {
  confirmed?: boolean;
  noPayment?: boolean;
  site: string;
  full: string;
  half: string;
  work: Row[];
  payments: Row[];
  second: Row[];
};
export const blank = (): Row => ({ date: "", kind: "", amount: "", note: "" });
export const empty = (): Book => ({
  site: "",
  full: "",
  half: "",
  work: [],
  payments: [],
  second: [],
});
export function demo(i = 0): Book {
  const work = Array.from({ length: 6 }, (_, j) => ({
    ...blank(),
    date: "2025-12-0" + (j + 1),
    kind: j === 5 ? "half" : "full",
  }));
  const payments = [{ ...blank(), kind: "advance", amount: "2000" }];
  return {
    site: "Green Park construction site",
    full: "700",
    half: i === 2 ? "" : "350",
    work,
    payments,
    second: work.map((r, j) =>
      j === 3 && i === 0 ? { ...r, kind: "absent" } : { ...r },
    ),
  };
}
export function normalizeDigits(text: string) {
  return text.replace(/[०-९]/g, (d) => String(d.charCodeAt(0) - 2406));
}
export function paise(raw: string) {
  if (!/^\d{1,8}(\.\d{1,2})?$/.test(raw)) return null;
  const [a, b = ""] = raw.split(".");
  return Number(a) * 100 + Number(b.padEnd(2, "0"));
}
export function rate(b: Book, k: string) {
  return k === "absent"
    ? 0
    : k === "full"
      ? paise(b.full)
      : k === "half"
        ? paise(b.half)
        : null;
}
export function duplicate(rows: Row[], r: Row) {
  return rows.some(
    (x) =>
      paise(x.amount) === paise(r.amount) &&
      (!x.date || !r.date || x.date === r.date),
  );
}
export function days(rows: Row[], kind?: string) {
  return rows.reduce(
    (sum, r) => sum + (!kind || r.kind === kind ? (r.count ?? 1) : 0),
    0,
  );
}
export function earnings(b: Book, r: Row) {
  const cost = rate(b, r.kind);
  return cost === null ? null : cost * (r.count ?? 1);
}
export function aggregate(full: number, half: number): Row[] {
  return [full, half].flatMap((count, i) =>
    count > 0 ? [{ ...blank(), kind: i ? "half" : "full", count }] : [],
  );
}
// Dated work is already part of the stated total. Only the remainder
// should be saved as undated work. A blank total means use the dates.
export function workFromTotals(
  rows: Row[],
  full: string,
  half: string,
): Row[] | null {
  const remaining = (kind: string, value: string) =>
    value === ""
      ? 0
      : Number(value) - rows.filter((r) => r.kind === kind).length;
  const f = remaining("full", full),
    h = remaining("half", half);
  if (![f, h].every((n) => Number.isInteger(n) && n >= 0 && n <= 9999))
    return null;
  return [...rows]
    .sort((a, b) => a.date.localeCompare(b.date))
    .concat(aggregate(f, h));
}
export function complete(b: Book) {
  return (
    b.work.length > 0 &&
    b.work.every((r) => rate(b, r.kind) !== null) &&
    (b.payments.length > 0 || !!b.noPayment)
  );
}
export function total(b: Book) {
  const sum = (kind: string) =>
    b.work
      .filter((r) => r.kind === kind)
      .reduce((s, r) => s + (earnings(b, r) ?? 0), 0);
  const full = sum("full"),
    half = sum("half"),
    earned = full + half;
  const paid = b.payments.reduce((s, r) => s + (paise(r.amount) ?? 0), 0);
  return {
    full,
    half,
    earned,
    paid,
    balance: earned - paid,
    excluded: b.work.filter((r) => rate(b, r.kind) === null),
  };
}
export function compare(b: Book) {
  const dates = [
    ...new Set(
      [...b.work, ...b.second].filter((r) => !r.count).map((r) => r.date),
    ),
  ].sort();
  return dates.map((date) => {
    const a = b.work.find((r) => r.date === date),
      c = b.second.find((r) => r.date === date);
    const x = rate(b, a?.kind ?? ""),
      y = rate(b, c?.kind ?? "");
    return {
      date,
      a,
      c,
      status:
        !date || (a && !a.kind) || (c && !c.kind)
          ? "incomplete"
          : !a
            ? "second"
            : !c
              ? "worker"
              : a.kind === c.kind
                ? "match"
                : "different",
      diff: x === null || y === null ? null : x - y,
    };
  });
}
