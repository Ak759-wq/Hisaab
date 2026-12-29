import { z } from "zod";
import { useEffect, useState } from "react";
import type { Book } from "./ledger";

// Persist a whitelist of confirmed ledger fields, never a provider draft or file.
const key = "hisaab.record.v1";
const amount = z.string().regex(/^(?:\d{1,8}(?:\.\d{1,2})?)?$/);
const row = z.object({
  date: z.union([z.literal(""), z.iso.date()]),
  kind: z.enum(["full", "half", "absent", "received", "advance", "payment"]),
  amount,
  note: z.string(),
  count: z.number().int().positive().max(9999).optional(),
  upload: z.boolean().optional(),
});
const schema = z.object({
  hi: z.boolean(),
  language: z
    .enum(["en", "hi", "kn", "ta", "te", "ml", "bn", "mr", "gu", "pa", "or"])
    .optional(),
  book: z.object({
    confirmed: z.literal(true),
    noPayment: z.boolean().optional(),
    site: z.string(),
    full: amount,
    half: amount,
    work: z.array(row),
    payments: z.array(row),
    second: z.array(row),
  }),
});
function read() {
  try {
    const raw = localStorage.getItem(key);
    if (raw !== null) {
      try {
        return { ...schema.parse(JSON.parse(raw)), raw };
      } catch {
        return { raw, issue: true } as const;
      }
    }
  } catch {
    return { raw: null, issue: true } as const;
  }
  return null;
}
export function useDevice() {
  const [initial] = useState(read);
  const [snapshot, sync] = useState(initial?.raw ?? null);
  const [failed, fail] = useState(!!initial && "issue" in initial);
  const [personal, update] = useState<Book | null>(
    initial && "book" in initial ? initial.book : null,
  );
  useEffect(() => {
    function changed(e: StorageEvent) {
      if (e.key === key || e.key === null) {
        sync(null);
        fail(true);
      }
    }
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, []);
  function write(book: Book | null, language: string) {
    try {
      if (localStorage.getItem(key) !== snapshot) {
        fail(true);
        return false;
      }
      const next = book
        ? JSON.stringify(
            schema.parse({ book, hi: language === "hi", language }),
          )
        : null;
      if (next) localStorage.setItem(key, next);
      else localStorage.removeItem(key);
      sync(next);
      fail(false);
      return true;
    } catch {
      fail(true);
      return false;
    }
  }
  return {
    initialLanguage:
      initial && "hi" in initial
        ? (initial.language ?? (initial.hi ? "hi" : "en"))
        : "en",
    personal,
    saved: !!snapshot && !failed,
    failed,
    stored: snapshot !== null,
    setPersonal(book: Book | null, language: string) {
      if (snapshot !== null && (!failed || !book)) {
        const ok = write(book, language);
        if (!book && !ok) return false;
      }
      update(book);
      return true;
    },
    save: (language: string) =>
      personal?.confirmed && write(personal, language),
    remove: () => write(null, "en"),
  };
}
