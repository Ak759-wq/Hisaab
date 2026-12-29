import React, { useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { type Book, days, earnings, total } from "./ledger";
import type { T } from "./main";
import "./visuals.css";
const money = (x: number | null) =>
  x === null
    ? "—"
    : "₹" + (x / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 });
export function PayChart({
  earned,
  paid,
  t,
  draft,
}: {
  earned: number | null;
  paid: number | null;
  t: T;
  draft?: boolean;
}) {
  if (earned === null) return null;
  const balance = paid === null ? null : earned - paid;
  const proportion = paid === null ? 0 : paid / Math.max(1, earned, paid);
  return (
    <div className="insight pay-chart" aria-live="polite">
      <div className="insight-head">
        <strong>
          {draft
            ? t("Earned before advances", "एडवांस से पहले कमाई")
            : t("Earnings", "कमाई")}
        </strong>
        <b>{money(earned)}</b>
      </div>
      {paid === null ? (
        <p>
          {t(
            "Confirm money received to see the balance.",
            "शेष देखने के लिए मिली राशि बताएं।",
          )}
        </p>
      ) : (
        <>
          <div className="split-bar" aria-hidden>
            <i style={{ width: proportion * 100 + "%" }} />
          </div>
          <div className="chart-key">
            <span>
              <i />
              {t("Received", "मिले")} <b>{money(paid)}</b>
            </span>
            <span>
              <i />
              {balance! < 0
                ? t("Above earnings", "कमाई से अधिक")
                : t("Remaining", "शेष")}{" "}
              <b>{money(Math.abs(balance!))}</b>
            </span>
          </div>
        </>
      )}
    </div>
  );
}

export function Attendance({
  book,
  t,
  hi,
  draft,
}: {
  book: Book;
  t: T;
  hi: boolean;
  draft?: boolean;
}) {
  const [page, choose] = useState(""),
    [focus, pick] = useState("");
  const work = book.work.filter((r) =>
    ["full", "half", "absent"].includes(r.kind),
  );
  const dated = work
    .filter((r) => /^\d{4}-\d\d-\d\d$/.test(r.date))
    .sort((a, b) => a.date.localeCompare(b.date));
  const months = Array.from(new Set(dated.map((r) => r.date.slice(0, 7))));
  const duplicateDate = dated.some(
    (r, i) => i > 0 && r.date === dated[i - 1].date,
  );
  if (duplicateDate)
    return (
      <div className="insight">
        {t(
          "Duplicate date. Check entries before previewing attendance.",
          "दोहराई तारीख जाँचें।",
        )}
      </div>
    );
  const keys = ["full", "half", "absent"];
  const labels = [t("Full", "पूरा"), t("Half", "आधा"), t("Absent", "अनुपस्थित")];
  const counts = keys.map((k) => days(work, k));
  const undated = days(work) - dated.length;
  const month = months.includes(page) ? page : months.at(-1);
  const index = months.indexOf(month || "");
  const rows = dated.filter((r) => r.date.startsWith(month || ""));
  const selected = rows.find((r) => r.date === focus) ?? rows.at(-1);
  const date = (iso: string) => new Date(iso + "T12:00:00");
  const locale = t.locale;
  const first = month ? date(month + "-01") : null;
  const amount = total({ ...book, work: rows });
  if (!work.length) return null;
  return (
    <div className="insight attendance">
      <div className="insight-head">
        <strong>
          <CalendarDays size={18} />
          {draft
            ? t("Attendance preview", "हाज़िरी की झलक")
            : t("Attendance", "हाज़िरी")}
        </strong>
        <b>
          {days(work, "full") + days(work, "half")}{" "}
          {t(
            days(work, "full") + days(work, "half") === 1
              ? "day worked"
              : "days worked",
            "दिन काम",
          )}
        </b>
      </div>
      <div className="split-bar" aria-hidden>
        {counts.map((n, i) => (
          <i key={i} className={keys[i]} style={{ flex: n }} />
        ))}
      </div>
      <div className="chart-key">
        {counts.map((n, i) => (
          <span key={i}>
            <i className={keys[i]} />
            {labels[i]} <b>{n}</b>
          </span>
        ))}
      </div>
      {undated > 0 && (
        <p>
          {undated}{" "}
          {t(
            "without dates · Add dates to see daily earnings.",
            "बिना तारीख · रोज़ की कमाई देखने के लिए तारीखें जोड़ें।",
          )}
        </p>
      )}
      {first && selected && (
        <>
          <div className="month-nav">
            <button
              type="button"
              disabled={!index}
              aria-label={t("Previous recorded month", "पिछला दर्ज महीना")}
              onClick={() => choose(months[index - 1])}
            >
              <ChevronLeft size={18} />
            </button>
            <strong>
              {first.toLocaleDateString(locale, {
                month: "long",
                year: "numeric",
              })}{" "}
              · {t("Earned", "कमाई")}{" "}
              {amount.excluded.length
                ? t("Rate missing", "दर अधूरी")
                : money(amount.earned)}
            </strong>
            <button
              type="button"
              disabled={index === months.length - 1}
              aria-label={t("Next recorded month", "अगला दर्ज महीना")}
              onClick={() => choose(months[index + 1])}
            >
              <ChevronRight size={18} />
            </button>
          </div>
          <div className="day-grid">
            {Array.from({ length: 7 }, (_, i) =>
              new Date(2024, 0, i + 1).toLocaleDateString(locale, {
                weekday: "short",
              }),
            ).map((d, i) => (
              <small key={i}>{d}</small>
            ))}
            {Array.from(
              {
                length: new Date(
                  first.getFullYear(),
                  first.getMonth() + 1,
                  0,
                ).getDate(),
              },
              (_, i) => {
                const iso = month + "-" + String(i + 1).padStart(2, "0");
                const row = rows.find((r) => r.date === iso);
                const style =
                  i === 0
                    ? { gridColumnStart: ((first.getDay() + 6) % 7) + 1 }
                    : undefined;
                return row ? (
                  <button
                    type="button"
                    style={style}
                    key={iso}
                    className={row.kind}
                    aria-pressed={row === selected}
                    onClick={() => pick(iso)}
                    aria-label={
                      iso +
                      " " +
                      labels[keys.indexOf(row.kind)] +
                      " " +
                      money(earnings(book, row))
                    }
                  >
                    {i + 1}
                    <small>{money(earnings(book, row))}</small>
                  </button>
                ) : (
                  <span key={iso} style={style}>
                    {i + 1}
                  </span>
                );
              },
            )}
          </div>
          <div className="selected-day">
            <strong>
              {date(selected.date).toLocaleDateString(locale, {
                day: "numeric",
                month: "long",
                year: "numeric",
              })}{" "}
              · {labels[keys.indexOf(selected.kind)]}
            </strong>
            <b>{money(earnings(book, selected))}</b>
          </div>
          <p>
            {t(
              "Select a coloured date for earnings. Grey dates have no entry.",
              "कमाई के लिए रंगीन तारीख चुनें। धूसर तारीखों पर कोई जानकारी नहीं है।",
            )}
          </p>
        </>
      )}
    </div>
  );
}
