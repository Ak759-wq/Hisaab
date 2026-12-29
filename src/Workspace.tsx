import { VoiceField, VoiceHint } from "./VoiceField";
import { Attendance, PayChart } from "./Attendance";
import type { useDevice } from "./device";
import React, { useState, useRef, useEffect } from "react";
import {
  Pencil,
  CalendarDays,
  Plus,
  X,
  Trash2,
  NotebookPen,
  Wallet,
  Calculator,
  Files,
  ArrowRight,
  Download,
  Printer,
  Copy,
  Mic,
  FileText,
  AlertCircle,
} from "lucide-react";
import {
  days,
  earnings,
  complete,
  type Book,
  type Row,
  blank,
  rate,
  compare,
  total,
  paise,
  normalizeDigits,
  duplicate,
} from "./ledger";
import type { T } from "./main";
import Provider, { type Draft } from "./Provider";
type Props = {
  device: ReturnType<typeof useDevice>;
  book: Book;
  set: (b: Book) => void;
  t: T;
  hi: boolean;
  scenario: number;
  start: (i: number) => void;
  clear: () => void;
  logo: React.ReactNode;
  lang: React.ReactNode;
};
type List = "work" | "payments" | "second";
type Mode = List | "setup" | "summary";
const money = (n: number | null) =>
  n === null
    ? "—"
    : new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: n % 100 ? 2 : 0,
      }).format(n / 100);
export default function Workspace({
  book: b,
  device,
  set,
  t,
  hi,
  scenario,
  start,
  clear,
  logo,
  lang,
}: Props) {
  const [tab, go] = useState(scenario < 0 ? 4 : 2),
    [mode, open] = useState<Mode | null>(null),
    [index, edit] = useState(-1),
    [rows, update] = useState<Row[]>([blank()]),
    [setup, fields] = useState(b),
    [error, warn] = useState(""),
    [transcript, said] = useState("");
  const [skip, skipSave] = useState(false);
  const [message, compose] = useState<string | null>(null);
  const modal = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (mode) {
      modal.current?.showModal();
      modal.current?.scrollTo(0, 0);
    } else modal.current?.close();
  }, [mode]);
  const demo = scenario >= 0,
    fiction = t("Fictional demo", "काल्पनिक डेमो"),
    unknown = t("Unknown", "अज्ञात"),
    site = t("Worksite", "कार्यस्थल"),
    rates = t("Site & rates", "साइट और दरें"),
    day = t("Date", "तारीख"),
    note = t("Note (optional)", "टिप्पणी (वैकल्पिक)"),
    amount = t("Amount (₹)", "राशि (₹)"),
    summary = t("Summary", "सारांश"),
    confirmLabel = t("Confirm & save", "पुष्टि करके सहेजें");
  const titles = [
    t("My Work", "मेरा काम"),
    t("Payments", "भुगतान"),
    t("My Hisaab", "मेरा हिसाब"),
    t("Compare Records", "रिकॉर्ड मिलाएँ"),
  ];
  const kinds: Record<string, string> = {
    full: t("Full day", "पूरा दिन"),
    half: t("Half-day", "आधा दिन"),
    absent: t("Absent", "अनुपस्थित"),
    advance: t("Advance", "एडवांस"),
    received: t("Received at setup", "शुरुआत में मिली राशि"),
    payment: t("Payment", "भुगतान"),
  };
  const status: Record<string, string> = {
    match: t("Match", "समान"),
    different: t("Needs clarification", "अंतर जाँचें"),
    worker: t("Worker only", "केवल अपना"),
    second: t("Second record only", "केवल दूसरा"),
    incomplete: t("Cannot compare", "मिलान अधूरा"),
  };
  const names = {
      work: t("Worker’s record", "अपना रिकॉर्ड"),
      second: t("Second record", "दूसरा रिकॉर्ड"),
      payments: titles[1],
    },
    uploaded = t("Uploaded record", "अपलोड किया रिकॉर्ड");
  const date = (s: string) =>
    s
      ? new Date(s + "T00:00:00").toLocaleDateString(hi ? "hi-IN" : "en-IN", {
          day: "numeric",
          month: "short",
          year: "numeric",
        })
      : t("Date unknown", "तारीख अज्ञात");
  const labels = [
    t("Add work", "काम जोड़ें"),
    t("Add payment", "भुगतान जोड़ें"),
    t("View summary", "सारांश देखें"),
    t("Add second record", "दूसरा रिकॉर्ड जोड़ें"),
  ];
  const list: List = tab === 1 ? "payments" : tab === 3 ? "second" : "work";
  const v = total(b),
    ready = complete(b),
    hasPaid = b.payments.length > 0 || b.noPayment,
    undated = b.work.filter((r) => r.count),
    missing = [
      !b.work.length ? t("Days worked", "काम के दिन") : "",
      ...["full", "half"]
        .filter((k) => v.excluded.some((r) => r.kind === k))
        .map((k) => kinds[k] + t(" rate", " की दर")),
      !hasPaid ? t("Money received", "मिली राशि") : "",
    ]
      .filter(Boolean)
      .join(", "),
    dateNote = t(
      "Work totals without dates are excluded from attendance comparison. Edit them in My Work to add dates.",
      "बिना तारीख वाले दिन हाज़िरी मिलान में शामिल नहीं हैं। मेरा काम में उन्हें बदलकर तारीखें भरें।",
    ),
    comparison = compare(b),
    issues = comparison.filter((r) => r.status !== "match"),
    noRate = t("Excluded · confirm rate", "शामिल नहीं · दर भरें");
  const partial =
    v.excluded.length > 0
      ? t("Partial balance", "आंशिक शेष")
      : t("Estimated balance", "अनुमानित शेष");
  const details = ["full", "half"].map((k) => [
    kinds[k] +
      " · " +
      days(b.work, k) +
      " × " +
      (b[k as "full" | "half"] ? money(rate(b, k)) : unknown),
    days(b.work, k) && !b[k as "full" | "half"]
      ? unknown
      : money(k === "full" ? v.full : v.half),
  ]);
  const lines = [
    ...details,
    [
      v.excluded.length
        ? t("Known earnings", "ज्ञात कमाई")
        : t("Recorded earnings", "दर्ज कमाई"),
      b.work.length > v.excluded.length ? money(v.earned) : unknown,
    ],
    [t("Money received", "प्राप्त राशि"), hasPaid ? money(v.paid) : unknown],
    [partial, ready ? money(v.balance) : unknown],
  ];
  const difference = (r: (typeof comparison)[number]) =>
    status[r.status] +
    (r.status === "different"
      ? " · " + (r.diff === null ? unknown : money(Math.abs(r.diff)))
      : "");
  const when = (r: Row) =>
    r.count
      ? r.count +
        t(
          r.count === 1 ? " day · Undated" : " days · Undated",
          " दिन · बिना तारीख",
        )
      : date(r.date);
  const recordLine = (r: Row) =>
    [
      when(r),
      kinds[r.kind],
      r.amount ? money(paise(r.amount)) : money(earnings(b, r)),
      r.note,
    ]
      .filter(Boolean)
      .join(" · ");
  const estimate = t(
    "Based on your confirmed entries. Earnings minus money received.",
    "आपकी पुष्टि की गई कमाई में से प्राप्त राशि घटाई गई है।",
  );
  const noteOnDifferences = t(
    "A difference needs clarification. Either record may need correction.",
    "अंतर की जाँच करें। किसी भी रिकॉर्ड में सुधार की ज़रूरत हो सकती है।",
  );
  const disclaimer = t(
    "Clarify differences with the other record holder. This estimate is not legal advice.",
    "दूसरा रिकॉर्ड रखने वाले से अंतर पूछें। यह अनुमान कानूनी सलाह नहीं है।",
  );
  const report = [
    "Hisaab · " + summary,
    demo ? fiction : "",
    site + " · " + (b.site || unknown),
    undated.length ? dateNote : "",
    missing ? t("Missing · ", "अधूरा · ") + missing : "",
    names.work,
    ...b.work.map(recordLine),
    names.payments,
    ...b.payments.map(recordLine),
    estimate,
    ...lines.map((l) => l.join("   ")),
    ...v.excluded.map((r) => when(r) + " · " + noRate),
    names.second,
    b.second.length
      ? comparison
          .map((r) =>
            [
              date(r.date),
              names.work + " · " + (kinds[r.a?.kind || ""] || "—"),
              (r.c?.upload ? uploaded : names.second) +
                " · " +
                (kinds[r.c?.kind || ""] || "—"),
              difference(r),
            ].join(" / "),
          )
          .join("\n")
      : t("No second record", "कोई दूसरा रिकॉर्ड नहीं"),
    noteOnDifferences,
    disclaimer,
  ].join("\n");
  const storageText = device.saved
    ? t(
        "Saved on this device. Confirmed edits are saved automatically.",
        "इस डिवाइस पर सहेजा गया। पुष्टि किए गए बदलाव अपने आप सहेजे जाएँगे।",
      )
    : t(
        "Unsaved · Reloading or closing this tab clears your record.",
        "सहेजा नहीं गया · टैब बंद या रीलोड करने पर रिकॉर्ड मिटेगा।",
      );
  const sharingText = [
    demo ? fiction : "",
    t(
      "Hisaab · Estimate based on my entries",
      "हिसाब · मेरी एंट्री के आधार पर अनुमान",
    ),
    ...lines.map((l) => l.join(" · ")),
    missing ? t("Missing · ", "अधूरा · ") + missing : "",
    ...issues
      .filter((r) => r.status === "different")
      .map((r) => date(r.date) + " · " + difference(r)),
    disclaimer,
  ]
    .filter(Boolean)
    .join("\n");
  function show(m: Mode, i = -1) {
    compose(null);
    open(m);
    warn("");
    said("");
    fields(b);
    edit(i);
    update([i >= 0 ? b[m as List][i] : blank()]);
  }
  function close() {
    open(null);
    warn("");
    said("");
    update([blank()]);
  }
  function patch(i: number, r: Partial<Row>) {
    update(rows.map((x, j) => (i === j ? { ...x, ...r } : x)));
    warn("");
  }
  const askDate = t(
    "Enter each date including the year. Counts alone cannot be compared.",
    "साल सहित हर तारीख लिखें। केवल संख्या से मिलान नहीं होगा।",
  );
  const dup = t(
    "Possible duplicate. Save only if this is a separate payment.",
    "दोहरा भुगतान हो सकता है। अलग भुगतान होने पर ही सहेजें।",
  );
  function save() {
    if (mode === "setup") {
      if (
        (setup.full && !paise(setup.full)) ||
        (setup.half && !paise(setup.half))
      )
        return warn(
          t(
            "Use positive rates with up to two decimals or leave them unknown.",
            "साइट और सही दरें दो दशमलव तक भरें।",
          ),
        );
      set({ ...setup, site: setup.site.trim() });
    } else if (mode && mode !== "summary") {
      if (
        changingRates &&
        ((setup.full && !paise(setup.full)) ||
          (setup.half && !paise(setup.half)))
      )
        return warn(t("Check the proposed rates.", "प्रस्तावित दरें जाँचें।"));
      const overlap =
        uploadDraft && index < 0
          ? b.second.filter((e) => rows.some((r) => r.date === e.date))
          : [];
      const existing = b[mode].filter(
        (entry, i) => i !== index && !overlap.includes(entry),
      );
      if (setup.site.trim() !== b.site)
        return warn(
          t(
            "Use the current worksite or start a new record.",
            "मौजूदा साइट चुनें या नया रिकॉर्ड शुरू करें।",
          ),
        );
      let possible = false;
      for (const r of rows) {
        if (!r.kind) return warn(t("Choose an entry type.", "प्रकार चुनें।"));
        if (mode === "payments") {
          if (!paise(r.amount))
            return warn(
              t(
                "Enter a positive amount with up to two decimals.",
                "सही राशि दो दशमलव तक भरें।",
              ),
            );
          if (duplicate(existing, r)) possible = true;
        } else {
          if (mode === "work" && r.count !== undefined) {
            if (!Number.isInteger(r.count) || r.count < 1 || r.count > 9999)
              return warn(t("Enter 1 to 9999 days.", "1 से 9999 दिन भरें।"));
            existing.push(r);
            continue;
          }
          if (!r.date) return warn(askDate);
          if (existing.some((e) => e.date === r.date))
            return warn(
              date(r.date) +
                " · " +
                t(
                  "Already entered. Edit the existing date.",
                  "पहले से दर्ज है। मौजूदा तारीख बदलें।",
                ),
            );
        }
        existing.push(r);
      }
      if (
        overlap.length &&
        !confirm(
          t(
            "Replace second-record entries for these dates? ",
            "इन तारीखों का दूसरा रिकॉर्ड बदलें? ",
          ) + overlap.map((r) => date(r.date)).join(", "),
        )
      )
        return;
      if (
        changingRates &&
        !confirm(
          t(
            "Apply these changed rates to all work at this site?",
            "इस साइट के सभी दिनों की दरें बदलें?",
          ),
        )
      )
        return;
      if (
        mode === "work" &&
        index < 0 &&
        undated.length &&
        rows.some((r) => r.date && r.kind !== "absent") &&
        !confirm(
          t(
            "Are these additional days? Confirm only if they are outside your existing total. Otherwise cancel and select Replace total with dates in My Work.",
            "क्या ये अतिरिक्त दिन हैं? पहले से गिने दिनों के लिए रद्द करें और मेरा काम में कुल दिनों की जगह तारीखें भरें।",
          ),
        )
      )
        return;
      if (possible && !confirm(dup)) return;
      if (mode === "payments" && duplicateDraft) ignore(true);
      set({
        ...b,
        ...(mode === "payments" ? { noPayment: false } : {}),
        ...(changingRates ? { full: setup.full, half: setup.half } : {}),
        [mode]: existing.sort((a, c) => a.date.localeCompare(c.date)),
      });
    }
    close();
  }
  function remove() {
    if (
      index >= 0 &&
      mode &&
      mode !== "summary" &&
      mode !== "setup" &&
      confirm(t("Delete this entry?", "यह एंट्री हटाएँ?"))
    ) {
      set({ ...b, [mode]: b[mode].filter((_, i) => i !== index) });
      close();
    }
  }
  const editBtn = (l: List, r: Row) => (
    <button
      aria-label={t("Edit ", "बदलें ") + names[l] + " " + when(r)}
      onClick={() => show(l, b[l].indexOf(r))}
    >
      <Pencil size={17} />
      {tab === 3 && flagged.some((f) => f.date === r.date) && t("Edit", "बदलें")}
    </button>
  );
  const table = (l: List) => (
    <>
      {!b[l].length && <p>{t("No entries yet.", "अभी कोई एंट्री नहीं।")}</p>}
      {b[l].map((r, i) => (
        <div className="line" key={i}>
          <div>
            <b>{when(r)}</b>
            <p>
              {kinds[r.kind]} {r.note && " · " + r.note}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {l === "payments"
              ? money(paise(r.amount))
              : rate(b, r.kind) === null
                ? noRate
                : money(earnings(b, r))}
            {editBtn(l, r)}
          </div>
        </div>
      ))}
    </>
  );
  const explain = ready
    ? t(
        "You recorded " +
          money(v.earned) +
          " of work and " +
          money(v.paid) +
          " received. Your estimated balance is " +
          money(v.balance) +
          ".",
        "आपकी दर्ज कमाई " +
          money(v.earned) +
          " है और आपको " +
          money(v.paid) +
          " मिले। अनुमानित शेष " +
          money(v.balance) +
          " है।",
      )
    : t("To calculate your balance, check ", "शेष निकालने के लिए जाँचें · ") +
      missing +
      ".";
  const next = [1, 2, 3, 2][tab];
  const samples = t("Simulated transcript", "काल्पनिक आवाज़ का पाठ");
  const fullDate = (s: string) =>
    new Date(s + "T00:00:00").toLocaleDateString(hi ? "hi-IN" : "en-IN", {
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  const flagged = issues.filter((r) => r.status === "different");
  const daySample = "2025-12-07";
  function sampleDraft() {
    show("work");
    said(
      t(
        "I worked a full day on 7 December 2025.",
        "मैंने 7 दिसंबर 2025 को पूरा दिन काम किया।",
      ),
    );
    update([{ ...blank(), date: daySample, kind: "full" }]);
  }

  const totals = {
    earned: v.earned,
    paid: v.paid,
    excluded: days(v.excluded),
    issues: b.second.length ? issues.length : 0,
    demo,
  };
  function review(target: List | "setup", d: Draft) {
    show(target);
    said(d.transcript || uploaded);
    fields({
      ...b,
      site: d.site || b.site,
      full: d.full || (target === "setup" ? "" : b.full),
      half: d.half || (target === "setup" ? "" : b.half),
    });
    if (target !== "setup")
      update(
        (d.rows || []).map((r) => ({
          date: r.date || "",
          note: r.note || "",
          kind: (target === "payments"
            ? ["advance", "payment"]
            : ["full", "half", "absent"]
          ).includes(r.kind)
            ? r.kind
            : "",
          amount: target === "payments" ? r.amount || "" : "",
          upload: !d.transcript,
        })),
      );
  }
  const dateShortcuts = undated.map(
    (r, i) =>
      r.count! <= 100 && (
        <button
          className="assign-dates"
          key={i}
          onClick={() => {
            show("work", b.work.indexOf(r));
            update(
              Array.from({ length: r.count! }, () => ({
                ...blank(),
                kind: r.kind,
                note: r.note,
              })),
            );
          }}
        >
          <CalendarDays size={17} />
          {t("Add dates to", "तारीखें जोड़ें")} · {r.count} × {kinds[r.kind]}
        </button>
      ),
  );
  const changingRates =
    mode === "work" &&
    !!transcript &&
    (setup.full !== b.full || setup.half !== b.half);
  const uploadDraft = mode === "second" && rows.some((r) => r.upload);
  const duplicateDraft =
    scenario === 3 &&
    b.payments.length === 1 &&
    duplicate(b.payments, { ...blank(), amount: "2000" });
  const [dismiss, ignore] = useState(false);
  return (
    <div className="workspace">
      <header>
        {logo}
        {lang}
      </header>
      <main>
        <div className="bar flex-wrap">
          {demo ? (
            <label className="case">
              {fiction}
              <select
                value={scenario}
                onChange={(e) => {
                  start(+e.target.value);
                  ignore(false);
                  go(2);
                }}
              >
                {[
                  t("Attendance difference", "हाज़िरी में अंतर"),
                  t("Matching records", "समान रिकॉर्ड"),
                  t("Missing rate", "अधूरी दर"),
                  t("Duplicate payment", "दोहरा भुगतान"),
                ].map((a, i) => (
                  <option value={i} key={a}>
                    {a}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <span>{t("Personal record", "मेरा रिकॉर्ड")}</span>
          )}
          <button
            onClick={() => {
              if (
                confirm(
                  !demo && device.stored
                    ? t(
                        "Delete this record from the browser and close it?",
                        "ब्राउज़र से रिकॉर्ड हटाकर बंद करें?",
                      )
                    : t("Clear this entire session?", "पूरा रिकॉर्ड हटाएँ?"),
                )
              )
                clear();
            }}
          >
            <Trash2 size={16} />
            {demo
              ? t("Clear demo data", "डेमो हटाएँ")
              : t("Clear my data", "डेटा हटाएँ")}
          </button>
        </div>
        <div className="bar flex-wrap my-5">
          <h2>{b.site || t("My work record", "मेरा काम")}</h2>
          <button onClick={() => show("setup")}>
            <Pencil size={16} />
            {rates}
          </button>
        </div>
        <div className="session-note">
          <span>
            {demo
              ? t(
                  "Fictional entries · No Sarvam calls",
                  "काल्पनिक एंट्री · Sarvam का उपयोग नहीं",
                )
              : storageText}
          </span>
          <button onClick={() => show("summary")}>
            <FileText size={17} />
            {t("Review & export", "देखें और डाउनलोड करें")}
          </button>
        </div>
        {!demo && (
          <section className="device">
            {device.failed && (
              <p role="alert">
                {t(
                  "Browser storage is unavailable or changed. Your latest edits may be unsaved. Download a copy before reloading.",
                  "ब्राउज़र स्टोरेज उपलब्ध नहीं है या बदल गया है। नए बदलाव शायद न सहेजे गए हों। रीलोड से पहले कॉपी डाउनलोड करें।",
                )}
              </p>
            )}
            {(!skip || device.stored) && (
              <p>
                {t(
                  "Anyone using this browser may see your saved record. Clearing browser data or losing this device can erase it.",
                  "इस ब्राउज़र का उपयोग करने वाला कोई भी व्यक्ति सहेजा रिकॉर्ड देख सकता है। ब्राउज़र का डेटा मिटने या डिवाइस खोने से रिकॉर्ड खो सकता है।",
                )}
              </p>
            )}
            {device.stored ? (
              <button
                className="forget"
                onClick={() => {
                  if (
                    confirm(
                      t(
                        "Delete the saved copy? This tab will stay open without saving.",
                        "सहेजी कॉपी हटाएँ? यह टैब बिना सहेजे खुला रहेगा।",
                      ),
                    ) &&
                    device.remove()
                  )
                    skipSave(true);
                }}
              >
                <Trash2 size={16} />
                {t("Delete saved record", "सहेजा रिकॉर्ड हटाएँ")}
              </button>
            ) : (
              <>
                <button
                  className="remember"
                  onClick={() => (skip ? skipSave(false) : device.save(hi))}
                >
                  {skip
                    ? t("Review saving options", "सहेजने के विकल्प देखें")
                    : t("Save on this device", "इस डिवाइस पर सहेजें")}
                </button>
                {!skip && (
                  <button className="skip" onClick={() => skipSave(true)}>
                    {t("Continue without saving", "बिना सहेजे आगे बढ़ें")}
                  </button>
                )}
              </>
            )}
          </section>
        )}
        {tab === 4 ? (
          <section className="paper result">
            <small>{titles[2]}</small>
            <div className="answer">
              <div>{t("Estimated balance", "अनुमानित शेष")}</div>
              <h2>
                {ready
                  ? money(v.balance)
                  : t("Details needed", "जानकारी चाहिए")}
              </h2>
              <p>{explain}</p>
            </div>
            <div className="two-fields">
              {lines.slice(2, 4).map(([label, value]) => (
                <div key={label}>
                  <p>{label}</p>
                  <strong>{value}</strong>
                </div>
              ))}
            </div>
            {v.excluded.length > 0 && (
              <aside>
                {days(v.excluded)} · {noRate}{" "}
                <button onClick={() => show("setup")}>{rates}</button>
              </aside>
            )}
            {ready && v.earned > 0 && v.balance === 0 && (
              <button className="review-paid" onClick={() => go(1)}>
                {t(
                  "Review payments counted toward this balance",
                  "इस हिसाब में शामिल भुगतान जाँचें",
                )}
              </button>
            )}
            {!hasPaid && !v.excluded.length && (
              <aside>
                <p>
                  {t(
                    "Have you received any money? Add a payment below or confirm none.",
                    "क्या आपको पैसे मिले? नीचे भुगतान जोड़ें या पुष्टि करें कि कुछ नहीं मिला।",
                  )}
                </p>
                <button onClick={() => set({ ...b, noPayment: true })}>
                  {t("Confirm I received nothing", "पुष्टि करें कि कुछ नहीं मिला")}
                </button>
              </aside>
            )}
            {ready && <PayChart earned={v.earned} paid={v.paid} t={t} />}
            <Attendance book={b} t={t} hi={hi} />
            {dateShortcuts}
            <details>
              <summary>{t("How this is calculated", "गणना कैसे हुई")}</summary>
              {lines.map(([l, n]) => (
                <div className="line" key={l}>
                  {l}
                  <b>{n}</b>
                </div>
              ))}
              <p>{estimate}</p>
            </details>
            {!mode && ready && (
              <Provider
                key={JSON.stringify(totals) + hi}
                summary={totals}
                context="total"
                t={t}
                hi={hi}
              />
            )}
            <div className="result-actions">
              <button onClick={() => show("work")}>
                <NotebookPen />
                {t("Add more work", "और काम जोड़ें")}
              </button>
              <button onClick={() => show("payments")}>
                <Wallet />
                {t("Add a payment", "भुगतान जोड़ें")}
              </button>
              <button onClick={() => go(3)}>
                <Files />
                {t("Compare another record", "दूसरा रिकॉर्ड मिलाएँ")}
              </button>
              <button className="pill" onClick={() => go(0)}>
                {t("See details", "विवरण देखें")}
                <ArrowRight size={17} />
              </button>
            </div>
          </section>
        ) : (
          <>
            {!demo && (
              <button className="back-answer" onClick={() => go(4)}>
                ← {t("Back to my balance", "मेरे शेष पर लौटें")}
              </button>
            )}
            <div className="tabs">
              {[NotebookPen, Wallet, Calculator, Files].map((I, i) => (
                <button key={i} aria-pressed={tab === i} onClick={() => go(i)}>
                  <I size={20} />
                  {titles[i]}
                </button>
              ))}
            </div>
            {duplicateDraft && !dismiss && (
              <aside>
                {t(
                  "Unconfirmed ₹2,000 advance excluded. ",
                  "अपुष्ट ₹2,000 एडवांस शामिल नहीं। ",
                )}
                {dup}
                <div className="flex gap-5">
                  <button
                    onClick={() => {
                      show("payments");
                      update([{ ...blank(), amount: "2000", kind: "advance" }]);
                    }}
                  >
                    {t("Review", "जाँचें")}
                  </button>
                  <button onClick={() => ignore(true)}>
                    {t("Dismiss", "छोड़ें")}
                  </button>
                </div>
              </aside>
            )}
            <section className="paper">
              <div className="bar flex-wrap">
                <h3>{tab === 0 ? names.work : titles[tab]}</h3>
                <button
                  className="pill"
                  onClick={() => show(tab === 2 ? "summary" : list)}
                >
                  {tab !== 2 && <Plus size={18} />}
                  {labels[tab]}
                  {tab === 2 && <ArrowRight size={18} />}
                </button>
              </div>
              {demo &&
                tab === 0 &&
                !b.work.some((r) => r.date === daySample) && (
                  <div className="provider">
                    <div className="tool-row">
                      <button className="button" onClick={sampleDraft}>
                        <Mic size={18} />
                        {t("Review sample draft", "नमूना ड्राफ्ट जाँचें")}
                      </button>
                      <p>
                        {t(
                          "Simulated transcript for 7 December. Review or cancel before saving.",
                          "7 दिसंबर का काल्पनिक पाठ। सहेजने से पहले जाँचें या रद्द करें।",
                        )}
                      </p>
                    </div>
                  </div>
                )}
              {!demo && !mode && (tab === 0 || tab === 3) && (
                <Provider
                  key={tab + "-" + scenario + "-" + hi}
                  context={list}
                  scan={tab === 3}
                  t={t}
                  hi={hi}
                  onDraft={(d) => review(list, d)}
                />
              )}
              {!demo && ready && tab === 2 && !mode && (
                <Provider
                  key={JSON.stringify(totals) + hi}
                  summary={totals}
                  context="total"
                  t={t}
                  hi={hi}
                />
              )}
              {tab === 0 && (
                <>
                  <Attendance book={b} t={t} hi={hi} />
                  {dateShortcuts}
                </>
              )}
              {tab === 2 && ready && (
                <PayChart earned={v.earned} paid={v.paid} t={t} />
              )}
              {tab === 3 && !!undated.length && (
                <aside>
                  {dateNote} <button onClick={() => go(0)}>{titles[0]}</button>
                </aside>
              )}
              {tab === 3 && b.second.length > 0 && (
                <>
                  {flagged.map((r) => (
                    <section className="flag" key={r.date}>
                      <div className="flag-title">
                        <AlertCircle size={21} />
                        <b>
                          {fullDate(r.date)} <span>{status.different}</span>
                        </b>
                      </div>
                      <div className="sources">
                        {(
                          [
                            ["work", r.a],
                            ["second", r.c],
                          ] as const
                        ).map(
                          ([l, x]) =>
                            x && (
                              <div key={l}>
                                <div>
                                  {x.upload
                                    ? uploaded
                                    : l === "work"
                                      ? names.work
                                      : names.second}
                                </div>
                                <strong>{kinds[x.kind]}</strong>
                                {editBtn(l, x)}
                              </div>
                            ),
                        )}
                      </div>
                      <div className="impact">
                        <span>
                          {r.diff === null
                            ? t(
                                "Confirm the rate to estimate the difference",
                                "अंतर के अनुमान के लिए दर दर्ज करें",
                              )
                            : t(
                                "Estimated difference at confirmed rates",
                                "तय दरों पर अनुमानित अंतर",
                              )}
                        </span>
                        <b>
                          {r.diff === null ? (
                            <button onClick={() => show("setup")}>
                              {rates}
                            </button>
                          ) : (
                            money(Math.abs(r.diff))
                          )}
                        </b>
                      </div>
                      <p>{noteOnDifferences}</p>
                    </section>
                  ))}
                  <div className="stats">
                    {comparison.length - issues.length} {t("matched", "समान")} ·{" "}
                    {issues.length} {t("to review", "जाँचें")}
                  </div>
                </>
              )}
              {tab === 2 ? (
                <>
                  <p>{ready ? estimate : explain}</p>
                  {lines.map(([l, n], i) => (
                    <div
                      key={l}
                      className={"line " + (i === 4 ? "balance" : "")}
                    >
                      {l}
                      <b>{n}</b>
                    </div>
                  ))}
                  {!!v.excluded.length && (
                    <aside>
                      {noRate} · {v.excluded.map((r) => when(r)).join(", ")}{" "}
                      <button onClick={() => show("setup")}>{rates}</button>
                    </aside>
                  )}
                  {!!b.second.length &&
                    (issues.length ? (
                      issues.map((r) => (
                        <aside key={r.date}>
                          <button onClick={() => go(3)}>
                            {date(r.date)} · {difference(r)}{" "}
                            <ArrowRight size={16} />
                          </button>
                        </aside>
                      ))
                    ) : (
                      <p>✓ {status.match}</p>
                    ))}
                </>
              ) : tab === 3 ? (
                <>
                  <p>
                    {t(
                      "Compare attendance for this site. Amounts use your rates.",
                      "इस साइट की हाज़िरी मिलाएँ। आपकी दरें लागू हैं।",
                    )}
                  </p>
                  {!b.second.length && (
                    <p>
                      {t(
                        "Add dates manually or use document extraction when available.",
                        "तारीख खुद भरें या उपलब्ध होने पर दस्तावेज़ पढ़ें।",
                      )}
                    </p>
                  )}
                  {comparison
                    .filter((r) => r.status !== "different")
                    .map((r) => (
                      <div className="comparison" key={r.date}>
                        <b>{date(r.date)}</b>
                        {(
                          [
                            ["work", r.a],
                            ["second", r.c],
                          ] as const
                        ).map(([l, x]) => (
                          <div key={l}>
                            <p>{x?.upload ? uploaded : names[l]}</p>
                            {x ? (
                              <>
                                {kinds[x.kind]} {editBtn(l, x)}
                              </>
                            ) : (
                              <button
                                onClick={() => {
                                  show(l);
                                  update([{ ...blank(), date: r.date }]);
                                }}
                              >
                                + {t("Add", "जोड़ें")}
                              </button>
                            )}
                          </div>
                        ))}
                        <strong
                          className={
                            r.status === "match"
                              ? "text-emerald-700"
                              : "text-amber-800"
                          }
                        >
                          {difference(r)}
                        </strong>
                      </div>
                    ))}
                  <p className="mt-4">{disclaimer}</p>
                </>
              ) : (
                table(list)
              )}
              <div className="bar mt-6 flex-wrap">
                {tab === 2 || tab === 3 ? (
                  <button onClick={() => go(tab === 2 ? 0 : 2)}>
                    {tab === 3 ? titles[2] : titles[0]}
                  </button>
                ) : (
                  <button onClick={() => show("summary")}>{summary}</button>
                )}
                <button
                  className="button"
                  onClick={() => {
                    if (tab === 3) show("summary");
                    else {
                      go(next);
                      window.scrollTo(0, 0);
                    }
                  }}
                >
                  {tab === 3 ? t("Review summary", "सारांश देखें") : titles[next]}{" "}
                  <ArrowRight size={17} />
                </button>
              </div>
            </section>
          </>
        )}
        <p className="my-6">{demo ? fiction : storageText}</p>
      </main>
      <dialog ref={modal} onCancel={close}>
        {mode && (
          <>
            <div className="bar">
              <h3>
                {mode === "summary"
                  ? summary
                  : mode === "setup"
                    ? rates
                    : names[mode]}
              </h3>
              <button aria-label={t("Close", "बंद करें")} onClick={close}>
                <X />
              </button>
            </div>
            {mode === "summary" ? (
              <>
                <p>
                  {t(
                    "Keep a copy for your records. Choose what you share.",
                    "अपने लिए कॉपी डाउनलोड करें। क्या साझा करना है, आप चुनें।",
                  )}
                </p>
                {message === null ? (
                  <button
                    className="share-start"
                    onClick={() => compose(sharingText)}
                  >
                    {t(
                      "Share summary on WhatsApp",
                      "WhatsApp पर सारांश साझा करें",
                    )}
                  </button>
                ) : (
                  <section className="share-review">
                    {!demo && <VoiceHint t={t} />}
                    <VoiceField
                      demo={demo}
                      hi={hi}
                      t={t}
                      field="text"
                      label={t("Add to message", "संदेश में जोड़ें")}
                      setValue={(v) =>
                        compose((message + "\n" + v).slice(0, 3500))
                      }
                    >
                      <label>
                        {t("Review and edit your message", "संदेश जाँचें और बदलें")}
                        <textarea
                          autoFocus
                          rows={9}
                          maxLength={3500}
                          value={message}
                          onChange={(e) => compose(e.target.value)}
                        />
                      </label>
                    </VoiceField>
                    <p>
                      {t(
                        "WhatsApp will open with this text. The person you select will see these wage details if you send it.",
                        "WhatsApp में यह संदेश खुलेगा। भेजने पर आपके चुने हुए व्यक्ति को मज़दूरी की यह जानकारी दिखेगी।",
                      )}
                    </p>
                    {message.length > 3500 && (
                      <p role="alert">
                        {t(
                          "Shorten your message to 3,500 characters.",
                          "संदेश को 3,500 अक्षरों तक छोटा करें।",
                        )}
                      </p>
                    )}
                    <button
                      disabled={!message.trim() || message.length > 3500}
                      onClick={() =>
                        window.open(
                          "https://wa.me/?text=" + encodeURIComponent(message),
                          "_blank",
                          "noopener,noreferrer",
                        )
                      }
                    >
                      {t("Continue to WhatsApp", "WhatsApp खोलें")}
                    </button>
                    <button onClick={() => compose(null)}>
                      {t("Cancel", "रद्द करें")}
                    </button>
                  </section>
                )}
                <pre>{report}</pre>
                <div className="export-actions flex flex-wrap gap-4 mt-5">
                  <button
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(report);
                        warn(t("Copied", "कॉपी हुआ"));
                      } catch {
                        warn(
                          t(
                            "Select and copy the text above",
                            "ऊपर का पाठ चुनकर कॉपी करें",
                          ),
                        );
                      }
                    }}
                  >
                    <Copy />
                    {t("Copy", "कॉपी")}
                  </button>
                  <a
                    href={
                      "data:text/plain;charset=utf-8," +
                      encodeURIComponent(report)
                    }
                    download="Hisaab.txt"
                  >
                    <Download />
                    {t("Download", "डाउनलोड")}
                  </a>
                  <button onClick={() => window.print()}>
                    <Printer />
                    {t("Print", "प्रिंट")}
                  </button>
                </div>
                {!demo && ready && (
                  <Provider context="summary" summary={totals} t={t} hi={hi} />
                )}
              </>
            ) : (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  save();
                }}
              >
                {!demo && <VoiceHint t={t} />}
                {demo ? (
                  <small>{fiction}</small>
                ) : (
                  mode === "setup" && <p>{storageText}</p>
                )}
                {!demo && index < 0 && !transcript && mode !== "work" && (
                  <Provider
                    context={mode}
                    t={t}
                    hi={hi}
                    onDraft={(d) => review(mode, d)}
                  />
                )}
                {transcript && (
                  <aside>
                    <b>
                      {demo
                        ? samples
                        : uploadDraft
                          ? t(
                              "Uploaded sheet · Review before comparing",
                              "अपलोड की गई शीट · मिलान से पहले जाँचें",
                            )
                          : t("Transcript · Unconfirmed", "आवाज़ का पाठ · अपुष्ट")}
                    </b>
                    {!uploadDraft && <div>{transcript}</div>}
                  </aside>
                )}
                {mode === "setup" || transcript ? (
                  <VoiceField
                    demo={demo}
                    hi={hi}
                    t={t}
                    field="text"
                    label={site}
                    setValue={(v) => fields({ ...setup, site: v })}
                  >
                    <label>
                      {site}
                      <input
                        maxLength={100}
                        value={setup.site}
                        onChange={(e) =>
                          fields({ ...setup, site: e.target.value })
                        }
                      />
                    </label>
                  </VoiceField>
                ) : (
                  <p>
                    {site} · {b.site || unknown}
                  </p>
                )}
                {(mode === "setup" || (mode === "work" && transcript)) && (
                  <>
                    {mode === "work" && (
                      <p>
                        {t(
                          "Current site rates (full / half)",
                          "मौजूदा दरें (पूरी / आधी)",
                        )}{" "}
                        · {money(rate(b, "full"))} / {money(rate(b, "half"))}.{" "}
                        {t(
                          "Check the draft below. Unspoken rates retain their current values.",
                          "नीचे जाँचें। जो दरें नहीं बताईं वे पहले जैसी रहेंगी।",
                        )}
                      </p>
                    )}
                    {(["full", "half"] as const).map((k) => (
                      <VoiceField
                        key={k}
                        demo={demo}
                        hi={hi}
                        t={t}
                        field="amount"
                        label={kinds[k]}
                        setValue={(v) => fields({ ...setup, [k]: v })}
                      >
                        <label>
                          {kinds[k]} (₹)
                          <input
                            inputMode="decimal"

                            placeholder={unknown}
                            maxLength={11}
                            value={setup[k]}
                            onChange={(e) =>
                              fields({
                                ...setup,
                                [k]: normalizeDigits(e.target.value),
                              })
                            }
                          />
                        </label>
                      </VoiceField>
                    ))}
                    <p>
                      {t(
                        "Leave the half-day rate empty if unknown. Changes apply to all dates.",
                        "आधे दिन की दर अज्ञात हो तो खाली छोड़ें। बदलाव सभी तारीखों पर लागू होंगे।",
                      )}
                    </p>
                  </>
                )}
                {mode !== "setup" && (
                  <>
                    {mode === "work" && !!undated.length && index < 0 && (
                      <aside>
                        {t(
                          "Add only new days. For dates already counted, edit the undated total in My Work.",
                          "सिर्फ़ नए दिन जोड़ें। पहले गिने गए दिनों के लिए मेरा काम में कुल दिन बदलें।",
                        )}
                      </aside>
                    )}
                    {mode === "work" &&
                      index < 0 &&
                      rows.length === 1 &&
                      !transcript && (
                        <button
                          type="button"
                          onClick={() =>
                            update([
                              rows[0].count === undefined
                                ? { ...blank(), count: 0 }
                                : blank(),
                            ])
                          }
                        >
                          {rows[0].count === undefined
                            ? t(
                                "Use a total without dates",
                                "बिना तारीख के कुल दिन",
                              )
                            : t("Use a date", "तारीख लिखें")}
                        </button>
                      )}
                    {mode !== "payments" &&
                      rows.every((r) => r.count === undefined) && (
                        <p>{askDate}</p>
                      )}
                    {rows.map((r, i) => (
                      <fieldset key={i}>
                        {r.count !== undefined ? (
                          <>
                            <VoiceField
                              demo={demo}
                              hi={hi}
                              t={t}
                              field="count"
                              label={t("Number of days", "कुल दिन")}
                              setValue={(v) => patch(i, { count: Number(v) })}
                            >
                              <label>
                                {t("Number of days", "कुल दिन")}
                                <input
                                  inputMode="numeric"
                                  required
                                  maxLength={4}
                                  value={r.count || ""}
                                  onChange={(e) => {
                                    const count = normalizeDigits(
                                      e.target.value,
                                    );
                                    if (/^\d*$/.test(count))
                                      patch(i, { count: Number(count) });
                                  }}
                                />
                              </label>
                            </VoiceField>
                            {r.count > 0 &&
                              r.count <= 100 &&
                              rows.length === 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    update(
                                      Array.from({ length: r.count! }, () => ({
                                        ...blank(),
                                        kind: r.kind,
                                        note: r.note,
                                      })),
                                    )
                                  }
                                >
                                  {t(
                                    "Replace total with dates",
                                    "कुल दिनों की जगह तारीखें लिखें",
                                  )}
                                </button>
                              )}
                          </>
                        ) : (
                          <>
                            {" "}
                            <VoiceField
                              demo={demo}
                              hi={hi}
                              t={t}
                              field="date"
                              label={t("Date", "तारीख") + " " + (i + 1)}
                              setValue={(v) => patch(i, { date: v })}
                            >
                              <label>
                                {day}
                                {mode === "payments" &&
                                  t(" (optional)", " (वैकल्पिक)")}
                                <input
                                  type="date"
                                  required={mode !== "payments"}
                                  value={r.date}
                                  onChange={(e) =>
                                    patch(i, { date: e.target.value })
                                  }
                                />
                              </label>
                            </VoiceField>
                          </>
                        )}
                        <VoiceField
                          demo={demo}
                          hi={hi}
                          t={t}
                          field="kind"
                          label={t("Type", "प्रकार") + " " + (i + 1)}
                          setValue={(v) => patch(i, { kind: v })}
                        >
                          <label>
                            {t("Type", "प्रकार")}
                            <select
                              required
                              value={r.kind}
                              onChange={(e) =>
                                patch(i, { kind: e.target.value })
                              }
                            >
                              <option value="">{t("Choose", "चुनें")}</option>
                              {(mode === "payments"
                                ? r.kind === "received"
                                  ? ["received", "advance", "payment"]
                                  : ["advance", "payment"]
                                : r.count !== undefined
                                  ? ["full", "half"]
                                  : ["full", "half", "absent"]
                              ).map((k) => (
                                <option key={k} value={k}>
                                  {kinds[k]}
                                </option>
                              ))}
                            </select>
                          </label>
                        </VoiceField>
                        {mode === "payments" && (
                          <VoiceField
                            demo={demo}
                            hi={hi}
                            t={t}
                            field="amount"
                            label={amount}
                            setValue={(v) => patch(i, { amount: v })}
                          >
                            <label>
                              {amount}
                              <input
                                required
                                inputMode="decimal"
                                maxLength={11}
                                value={r.amount}
                                onChange={(e) =>
                                  patch(i, {
                                    amount: normalizeDigits(e.target.value),
                                  })
                                }
                              />
                            </label>
                          </VoiceField>
                        )}
                        {r.kind === "half" &&
                          !(mode === "work" ? setup.half : b.half) && (
                            <aside>{noRate}</aside>
                          )}
                        <VoiceField
                          demo={demo}
                          hi={hi}
                          t={t}
                          field="text"
                          label={note}
                          setValue={(v) => patch(i, { note: v })}
                        >
                          <label>
                            {note}
                            <input
                              maxLength={200}
                              value={r.note}
                              onChange={(e) =>
                                patch(i, { note: e.target.value })
                              }
                            />
                          </label>
                        </VoiceField>
                        {rows.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              update(rows.filter((_, j) => i !== j))
                            }
                          >
                            {t("Remove", "हटाएँ")}
                          </button>
                        )}
                      </fieldset>
                    ))}
                    {mode === "work" && (
                      <Attendance
                        t={t}
                        hi={hi}
                        draft
                        book={{
                          ...b,
                          full: transcript ? setup.full : b.full,
                          half: transcript ? setup.half : b.half,
                          work: rows,
                        }}
                      />
                    )}
                    {index < 0 && (
                      <button
                        type="button"
                        onClick={() => update([...rows, blank()])}
                      >
                        + {t("Another entry", "एक और एंट्री")}
                      </button>
                    )}
                  </>
                )}
                <div className="bar mt-5">
                  {index >= 0 && (
                    <button type="button" onClick={remove}>
                      <Trash2 />
                      {t("Delete", "हटाएँ")}
                    </button>
                  )}
                  {index < 0 && (
                    <button type="button" onClick={close}>
                      {t("Cancel", "रद्द करें")}
                    </button>
                  )}
                  <button className="pill">
                    {uploadDraft && index < 0
                      ? t("Confirm & compare", "पुष्टि करें और मिलाएँ")
                      : confirmLabel}
                  </button>
                </div>
              </form>
            )}
            {error && <aside role="alert">{error}</aside>}
          </>
        )}
      </dialog>
    </div>
  );
}
