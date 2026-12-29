import { test } from "node:test";
import assert from "node:assert/strict";
import {
  demo,
  compare,
  total,
  duplicate,
  blank,
  paise,
  workFromTotals,
} from "./src/ledger.ts";
test("confirmed earnings and advance in paise", () =>
  assert.deepEqual(total(demo()), {
    full: 350000,
    half: 35000,
    earned: 385000,
    paid: 200000,
    balance: 185000,
    excluded: [],
  }));
test("unknown half rate leaves a visible exclusion", () => {
  const x = total(demo(2));
  assert.equal(x.excluded[0].date, "2025-12-06");
  assert.equal(x.balance, 150000);
});
test("six matches", () =>
  assert.equal(compare(demo(1)).filter((r) => r.status === "match").length, 6));
test("one absence and correction", () => {
  let b = demo();
  let d = compare(b).filter((r) => r.status !== "match");
  assert.equal(d.length, 1);
  assert.equal(d[0].date, "2025-12-04");
  assert.equal(d[0].diff, 70000);
  b.work[3] = { ...b.work[3], kind: "absent" };
  assert.equal(compare(b)[3].status, "match");
  assert.equal(total(b).balance, 115000);
});
test("missing date stays incomplete", () => {
  const b = demo();
  b.second[0] = { ...blank(), kind: "full" };
  assert.equal(compare(b)[0].status, "incomplete");
  assert.equal(compare(b)[1].status, "worker");
});
test("possible duplicate stays outside confirmed ledger", () => {
  const b = demo(3);
  const r = { ...blank(), amount: "2000.00", kind: "payment" };
  if (!duplicate(b.payments, r)) b.payments.push(r);
  assert.equal(total(b).paid, 200000);
});
test("exact currency and independent rates", () => {
  assert.equal(paise("1.01"), 101);
  assert.equal(paise("4.554"), null);
  assert.equal(total({ ...demo(), half: "410.03" }).balance, 191003);
});

import { aggregate, complete, empty, days } from "./src/ledger.ts";
test("confirmed undated totals count once and do not invent attendance", () => {
  const book = {
    ...empty(),
    full: "700",
    work: aggregate(5, 0),
    payments: [{ ...blank(), kind: "received", amount: "2000" }],
  };
  assert.equal(total(book).balance, 150000);
  assert.equal(complete(book), true);
  assert.deepEqual(compare(book), []);
  assert.equal(days(book.work), 5);
  book.work = aggregate(5, 1);
  assert.equal(complete(book), false);
  assert.equal(total(book).excluded.length, 1);
  book.half = "350";
  assert.equal(total(book).balance, 185000);
  book.payments = [];
  assert.equal(complete(book), true);
  assert.equal(total(book).balance, 385000);
  assert.equal(complete({ ...book, noPayment: true }), true);
});

test("One date within a total of five is counted once", () => {
  const r = { ...blank(), date: "2025-12-04", kind: "full" };
  const work = workFromTotals([r], "5", "1");
  assert.deepEqual(
    work.map((w) => w.count ?? 1),
    [1, 4, 1],
  );
  assert.equal(total({ ...demo(), work }).balance, 185000);
  assert.equal(workFromTotals([r], "0", ""), null);
  assert.deepEqual(workFromTotals([r], "", ""), [r]);
});
