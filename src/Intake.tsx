import { VoiceField, VoiceHint } from "./VoiceField";
import { Attendance, PayChart } from "./Attendance";
import React, { useState, useEffect, useRef } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Keyboard,
  CalendarDays,
  Check,
  X,
  MapPin,
  Wallet,
  Coins,
} from "lucide-react";
import type { T } from "./main";
import Provider, { type Draft } from "./Provider";
import {
  type Book,
  type Row,
  empty,
  blank,
  aggregate,
  paise,
  normalizeDigits,
  workFromTotals,
  days,
} from "./ledger";

type Step = "speak" | "manual" | "dates" | "review";
export default function Intake({
  t,
  hi,
  logo,
  lang,
  back,
  finish,
}: {
  t: T;
  hi: boolean;
  logo: React.ReactNode;
  lang: React.ReactNode;
  back: () => void;
  finish: (book: Book) => void;
}) {
  const [step, move] = useState<Step>("speak");
  const [data, set] = useState({
    gross: "",
    site: "",
    full: "",
    half: "",
    fullDays: "",
    halfDays: "",
    received: "",
  });
  const [rows, update] = useState<Row[]>([]);
  const [receipts, split] = useState<string[]>([]);
  const [checked, verify] = useState(false);
  const [includeTotals, showTotals] = useState(false);
  const [recovery, recover] = useState("");
  const [unclear, markUnclear] = useState(false);
  const [suggestion, suggest] = useState("");
  const [multiple, reviewMany] = useState(false);
  const amounts = receipts.map(paise);
  const repeat = new Set(amounts).size !== amounts.length;
  const [todayDraft, markToday] = useState(false);
  const [transcript, heard] = useState("");
  const [error, warn] = useState("");
  const [asked, ask] = useState("");
  const title = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
  }, [step]);
  const manual = step === "manual";
  const counts = data.fullDays + "|" + data.halfDays;
  const n = Number(data.fullDays) + Number(data.halfDays);
  const dated = rows.length > 0;
  const mixed = dated && includeTotals;
  const preview = workFromTotals(
    rows,
    dated && !mixed ? "" : data.fullDays,
    dated && !mixed ? "" : data.halfDays,
  );
  const gross = paise(data.gross);
  const fullCount = days(preview || [], "full"),
    halfCount = days(preview || [], "half");
  const single =
    fullCount && !halfCount ? "full" : halfCount && !fullCount ? "half" : null;
  const count = fullCount + halfCount;
  const average =
    single && gross && gross % count === 0 ? String(gross / count / 100) : "";
  const fullRate = data.full || (single === "full" ? average : "");
  const halfRate = data.half || (single === "half" ? average : "");
  const priced =
    (!fullCount || paise(fullRate)) && (!halfCount || paise(halfRate));
  const computed = priced
    ? fullCount * (paise(fullRate) || 0) + halfCount * (paise(halfRate) || 0)
    : null;
  // Keep the calculated amount out of the draft so editing rates or days recalculates it.
  const [editingTotal, setEditingTotal] = useState(false);
  const autoTotal =
    !data.gross && count > 0 && computed !== null ? String(computed / 100) : "";
  const paidPreview = receipts.length
    ? amounts.every((a) => a !== null)
      ? amounts.reduce<number>((a, b) => a + (b || 0), 0)
      : null
    : data.received.trim()
      ? paise(data.received)
      : 0;
  const [confirmedPayment, confirmPayment] = useState<number | null>(null);
  const checkFull =
    !receipts.length &&
    paidPreview !== null &&
    paidPreview > 0 &&
    paidPreview === (gross ?? computed) &&
    confirmedPayment !== paidPreview;
  const duplicates =
    new Set(rows.filter((r) => r.date).map((r) => r.date)).size !==
    rows.filter((r) => r.date).length;
  const conflict =
    !!data.gross && (!gross || (count > 0 && computed !== gross));
  const questions: Partial<Record<keyof typeof data, string>> = {};
  if (transcript && !manual) {
    const missingFull =
      !dated &&
      !data.fullDays &&
      ((!n && !/आध[ाे] दिन|half[- ]days?/i.test(transcript)) ||
        /पूरे दिन|पूरा दिन|\bfull[- ]days?\b/i.test(transcript));
    const missingHalf =
      !dated &&
      !data.halfDays &&
      /आधा दिन|आधे दिन काम|\bhalf[- ]days?\b(?! (?:rate|wage))/i.test(
        transcript,
      );
    if (missingFull)
      questions.fullDays = t(
        "How many full days did you work?",
        "आपने कितने पूरे दिन काम किया?",
      );
    if (missingHalf)
      questions.halfDays = t(
        "How many half-days did you work?",
        "आपने कितने आधे दिन काम किया?",
      );
    if (
      !fullRate &&
      (rows.some((r) => r.kind === "full") ||
        ((!dated || mixed) && Number(data.fullDays) > 0))
    )
      questions.full = t(
        "What was the agreed full-day rate?",
        "पूरे दिन की तय मज़दूरी कितनी थी?",
      );
    if (
      !halfRate &&
      (rows.some((r) => r.kind === "half") ||
        ((!dated || mixed) && Number(data.halfDays) > 0))
    )
      questions.half = t(
        "What was the agreed half-day rate?",
        "आधे दिन की तय मज़दूरी कितनी थी?",
      );
  }
  function focusField(name: string) {
    const input = document.querySelector<HTMLInputElement>(
      '.intake input[name="' + name + '"]',
    );
    input?.focus({ preventScroll: true });
    input?.scrollIntoView({ block: "center" });
  }
  function go(s: Step) {
    warn("");
    move(s);
  }
  function receive(d: Draft) {
    confirmPayment(null);
    showTotals(!!d.rows?.length && !!(d.fullDays || d.halfDays));
    recover(d.recovery || "");
    markUnclear(!!d.ambiguousPayment);
    suggest(d.paymentQuestion || "");
    heard(d.transcript || "");
    split(d.receipts ?? []);
    verify(false);
    reviewMany(!!d.reviewPayments);
    set({
      gross: d.gross || "",
      site: d.site || "",
      full: d.full || "",
      half: d.half || "",
      fullDays: String(d.fullDays || ""),
      halfDays: String(d.halfDays || ""),
      received: d.received || "",
    });
    // Interpret "aaj" in the worker's local timezone. Leave day type
    // unselected until the worker confirms full or half.
    markToday(!!d.earnedToday);
    const now = new Date();
    const localDate = [
      now.getFullYear(),
      String(now.getMonth() + 1).padStart(2, "0"),
      String(now.getDate()).padStart(2, "0"),
    ].join("-");
    update(
      d.earnedToday
        ? [{ ...blank(), date: localDate }]
        : (d.rows || []).map((r) => ({
            ...blank(),
            date: r.date || "",
            kind: r.kind || "",
          })),
    );
    ask("");
    go("review");
  }
  function editRow(i: number, values: Partial<Row>) {
    update(rows.map((r, j) => (i === j ? { ...r, ...values } : r)));
    warn("");
  }
  function addDates() {
    showTotals(false);
    const entries = aggregate(
      Number(data.fullDays),
      Number(data.halfDays),
    ).flatMap((r) =>
      Array.from({ length: r.count || 0 }, () => ({
        ...blank(),
        kind: r.kind,
      })),
    );
    update(entries.length ? entries : [blank()]);
    go("review");
  }
  function submit() {
    const gap = questions.fullDays
      ? "fullDays"
      : questions.halfDays
        ? "halfDays"
        : null;
    if (gap) {
      warn(questions[gap]!);
      focusField(gap);
      return;
    }
    if (
      (!dated || mixed) &&
      [data.fullDays, data.halfDays].some((v) => v && !/^\d{1,4}$/.test(v))
    )
      return warn(t("Enter a whole number of days.", "दिनों की पूरी संख्या लिखें।"));
    if (!dated && !n)
      return warn(
        t(
          "How many days did you work? Enter a total or add dates.",
          "आपने कितने दिन काम किया? कुल दिन या तारीखें लिखें।",
        ),
      );
    if (gross && !count && dated && rows.every((r) => r.kind))
      return warn(
        t(
          "Choose a worked day for these earnings.",
          "इस कमाई के लिए काम का दिन चुनें।",
        ),
      );
    if (dated && rows.some((r) => !r.date || !r.kind))
      return warn(
        t(
          "Choose a date and type for each day, or use totals.",
          "हर दिन की तारीख और प्रकार चुनें या कुल दिन लिखें।",
        ),
      );
    if (new Set(rows.map((r) => r.date)).size !== rows.length)
      return warn(
        t(
          "A date appears twice. Check the entries.",
          "एक तारीख दो बार है। जाँचें।",
        ),
      );
    if ([data.full, data.half].some((v) => v && !paise(v)))
      return warn(
        t(
          "Enter positive rates up to two decimals or leave unknown rates blank.",
          "दरें दो दशमलव तक लिखें या अज्ञात दर खाली छोड़ें।",
        ),
      );
    if (conflict)
      return warn(
        t(
          "Check the total against the days and rates, or clear the total to use rates only.",
          "कुल कमाई, दिन और दरें मिलाएँ या केवल दरें रखने के लिए कुल कमाई हटाएँ।",
        ),
      );
    if (receipts.length && (amounts.some((a) => !a) || !checked))
      return warn(
        t(
          "Check each payment and confirm that each was received separately.",
          "हर भुगतान जाँचें और पुष्टि करें कि सभी अलग-अलग मिले थे।",
        ),
      );
    if (data.received && paise(data.received) === null)
      return warn(t("Check the amount received.", "मिली राशि जाँचें।"));
    if (!dated && asked !== counts && n <= 100) {
      go("dates");
      return;
    }
    const work = workFromTotals(
      rows,
      dated && !mixed ? "" : data.fullDays,
      dated && !mixed ? "" : data.halfDays,
    );
    if (!work)
      return warn(
        t(
          "A total is smaller than the number of dates of that type. Check both totals and dates.",
          "कुल दिन उसी प्रकार की तारीखों से कम हैं। दिन और तारीखें जाँचें।",
        ),
      );
    if (manual) {
      go("review");
      return;
    }
    if (checkFull) {
      document.getElementById("check-full-payment")?.focus();
      return;
    }
    const paid = paise(data.received);
    finish({
      ...empty(),
      confirmed: true,
      site: data.site.trim(),
      full: fullRate,
      half: halfRate,
      work,
      payments: receipts.length
        ? receipts.map((amount) => ({ ...blank(), kind: "received", amount }))
        : paid
          ? [{ ...blank(), kind: "received", amount: data.received }]
          : [],
      noPayment: !receipts.length && paid === 0,
    });
  }
  function change(k: keyof typeof data, value: string) {
    confirmPayment(null);
    set({ ...data, [k]: value });
    warn("");
  }
  function field(k: keyof typeof data, label: string) {
    return (
      <VoiceField
        hi={hi}
        t={t}
        field={k === "site" ? "text" : k.endsWith("Days") ? "count" : "amount"}
        label={label}
        setValue={(v) => change(k, v)}
      >
        <label>
          {label}
          <input
            className={questions[k] ? "missing-voice" : undefined}
            aria-describedby={questions[k] ? "ask-" + k : undefined}
            name={k}
            value={
              k === "full"
                ? fullRate
                : k === "half"
                  ? halfRate
                  : k === "gross" && !editingTotal && !duplicates && autoTotal
                    ? autoTotal
                    : data[k]
            }
            onFocus={k === "gross" ? () => setEditingTotal(true) : undefined}
            onBlur={k === "gross" ? () => setEditingTotal(false) : undefined}
            maxLength={k === "site" ? 100 : k.endsWith("Days") ? 4 : 11}
            inputMode={
              k === "site" ? "text" : k.endsWith("Days") ? "numeric" : "decimal"
            }
            placeholder={
              k === "received"
                ? "0"
                : k === "gross" && !duplicates && autoTotal
                  ? autoTotal
                  : t("Unknown", "अज्ञात")
            }
            onChange={(e) => {
              const value =
                k === "site" ? e.target.value : normalizeDigits(e.target.value);
              change(k, value);
              warn("");
            }}
          />
        </label>
      </VoiceField>
    );
  }
  const prompt = t(
    "Tell me where you worked, how many days you worked and how much you were paid.",
    "बताइए आपने कहाँ काम किया, कितने दिन काम किया और आपको कितना भुगतान मिला।",
  );
  const full = t("Full day", "पूरा दिन"),
    half = t("Half-day", "आधा दिन");
  const datesHint = t(
    "You can calculate wages using totals. To compare attendance day by day, add dates.",
    "कुल दिनों से कमाई निकाल सकते हैं। हर दिन की हाज़िरी मिलाने के लिए तारीखें जोड़ें।",
  );
  return (
    <div className="workspace entry">
      <header>
        {logo}
        {lang}
      </header>
      <main>
        <div className="entry-nav">
          <button
            onClick={() =>
              step === "speak"
                ? back()
                : go(
                    step === "dates"
                      ? transcript
                        ? "review"
                        : "manual"
                      : "speak",
                  )
            }
          >
            <ArrowLeft size={17} />
            {t("Back", "वापस")}
          </button>
          <small>{t("Personal record", "मेरा रिकॉर्ड")}</small>
        </div>
        <section className={"paper intake " + step}>
          <h2 ref={title} tabIndex={-1}>
            {step === "speak"
              ? prompt
              : step === "dates"
                ? t(
                    "Do you know which dates you worked?",
                    "क्या आपको काम की तारीखें याद हैं?",
                  )
                : manual
                  ? t("Enter your work details", "काम की जानकारी भरें")
                  : t("Is this correct?", "क्या यह सही है?")}
          </h2>
          {step === "speak" ? (
            <>
              <p className="notice">
                {t(
                  "After confirming, you can save on this device. Otherwise, reloading or closing the tab clears your record.",
                  "पुष्टि के बाद आप इस डिवाइस पर सहेज सकते हैं। वरना टैब बंद या रीलोड करने पर रिकॉर्ड मिट जाएगा।",
                )}
              </p>
              <Provider
                key={String(hi)}
                context="intake"
                hi={hi}
                t={t}
                onDraft={receive}
              />
              <p>
                {t(
                  "Stopping the recording sends it to Sarvam. You can discard it while recording. Review the details before saving.",
                  "रोकते ही रिकॉर्डिंग Sarvam को जाएगी। बोलते समय इसे रद्द कर सकते हैं। सहेजने से पहले जानकारी जाँचें।",
                )}
              </p>
              <button
                className="pill manual-entry"
                onClick={() => go("manual")}
              >
                <Keyboard size={21} />
                {t("Enter manually", "खुद जानकारी भरें")}
              </button>
            </>
          ) : step === "dates" ? (
            <>
              <p>{datesHint}</p>
              <button className="pill" onClick={addDates}>
                <CalendarDays size={19} />
                {t("Yes, add dates", "हाँ, तारीखें जोड़ें")}
              </button>
              <button
                onClick={() => {
                  ask(counts);
                  go("review");
                }}
              >
                {t("No, continue with the total", "नहीं, कुल दिनों से आगे बढ़ें")}
              </button>
            </>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
            >
              {!manual && transcript && (
                <aside>
                  <b>{t("I heard", "मैंने सुना")}</b>
                  <div>{transcript}</div>
                  {recovery && (
                    <p role="status">
                      {recovery}{" "}
                      {t(
                        "Automatic extraction failed. Check the fields read from the transcript and fill any gaps.",
                        "जानकारी अपने आप नहीं निकल सकी। सुने गए शब्दों से भरी जानकारी जाँचें और खाली जगह भरें।",
                      )}
                    </p>
                  )}
                </aside>
              )}
              {gross !== null && !duplicates && (
                <PayChart
                  earned={gross}
                  paid={checkFull ? null : paidPreview}
                  t={t}
                  draft
                />
              )}
              {todayDraft && rows.length === 1 && rows[0].date && (
                <div className="today-choice">
                  <strong>
                    {new Date(rows[0].date + "T12:00:00").toLocaleDateString(
                      hi ? "hi-IN" : "en-IN",
                      { dateStyle: "medium" },
                    )}{" "}
                    · {t("How long did you work?", "कितना काम किया?")}
                  </strong>
                  <div>
                    {[full, half].map((label, i) => {
                      const kind = i ? "half" : "full";
                      return (
                        <button
                          type="button"
                          key={kind}
                          aria-pressed={rows[0].kind === kind}
                          onClick={() => editRow(0, { kind })}
                        >
                          {label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              <VoiceHint t={t} />
              {Object.keys(questions).length > 0 && (
                <div className="voice-check">
                  <strong>
                    {t("Please check these details", "इन जानकारियों की जाँच करें")}
                  </strong>
                  {Object.entries(questions).map(([name, question]) => (
                    <button
                      key={name}
                      id={"ask-" + name}
                      type="button"
                      onClick={() => focusField(name)}
                    >
                      {question}
                    </button>
                  ))}
                  {(questions.fullDays || questions.halfDays) && (
                    <p>
                      {t(
                        "Enter the missing day count, or 0 if none. You can also add individual dates.",
                        "छूटे दिनों की संख्या लिखें। ऐसे दिन नहीं थे तो 0 लिखें। आप तारीखें भी जोड़ सकते हैं।",
                      )}
                    </p>
                  )}
                </div>
              )}
              <p>
                {manual
                  ? t("Enter the details you know.", "जो जानकारी पता है वह भरें।")
                  : t(
                      "Check each detail before confirming.",
                      "पुष्टि से पहले जानकारी जाँचें।",
                    )}{" "}
                {t(
                  "Clear a field to mark it unknown.",
                  "अज्ञात जानकारी खाली छोड़ें।",
                )}
              </p>
              <section>
                <h3>
                  <MapPin />
                  {t("Where you worked", "काम की जगह")}
                </h3>
                {field("site", t("Worksite", "कार्यस्थल"))}
              </section>
              <section>
                <h3>
                  <CalendarDays />
                  {t("Days worked", "काम के दिन")}
                </h3>
                {dated ? (
                  <>
                    {mixed && (
                      <>
                        <p>
                          {t(
                            "These totals include the dates below. Any remaining days will stay undated. Clear a total to use just the listed dates for that type.",
                            "नीचे दी गई तारीखें कुल दिनों में शामिल हैं। बाकी दिन बिना तारीख रहेंगे। किसी प्रकार के सिर्फ़ तारीख वाले दिन गिनने के लिए उसका कुल खाली करें।",
                          )}
                        </p>
                        <div className="two-fields">
                          {field(
                            "fullDays",
                            t("Full days in total", "कुल पूरे दिन"),
                          )}
                          {field(
                            "halfDays",
                            t("Half-days in total", "कुल आधे दिन"),
                          )}
                        </div>
                      </>
                    )}
                    {rows.map((r, i) => (
                      <div className="date-fields" key={i}>
                        <VoiceField
                          hi={hi}
                          t={t}
                          field="date"
                          label={t("Date", "तारीख") + " " + (i + 1)}
                          setValue={(v) => editRow(i, { date: v })}
                        >
                          <label>
                            {t("Date", "तारीख")}
                            <input
                              type="date"
                              value={r.date}
                              onChange={(e) =>
                                editRow(i, { date: e.target.value })
                              }
                            />
                          </label>
                        </VoiceField>
                        <VoiceField
                          hi={hi}
                          t={t}
                          field="kind"
                          label={t("Type", "प्रकार") + " " + (i + 1)}
                          setValue={(v) => editRow(i, { kind: v })}
                        >
                          <label>
                            {t("Type", "प्रकार")}
                            <select
                              value={r.kind}
                              onChange={(e) =>
                                editRow(i, { kind: e.target.value })
                              }
                            >
                              <option value="">{t("Choose", "चुनें")}</option>
                              <option value="full">{full}</option>
                              <option value="half">{half}</option>
                              <option value="absent">
                                {t("Absent", "अनुपस्थित")}
                              </option>
                            </select>
                          </label>
                        </VoiceField>
                        <button
                          type="button"
                          aria-label={
                            t("Remove date", "तारीख हटाएँ") + " " + (i + 1)
                          }
                          onClick={() => update(rows.filter((_, j) => i !== j))}
                        >
                          <X size={18} />
                        </button>
                      </div>
                    ))}
                    <div className="bar flex-wrap">
                      <button
                        type="button"
                        onClick={() => update([...rows, blank()])}
                      >
                        {t("+ Add date", "+ तारीख जोड़ें")}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          set({
                            ...data,
                            fullDays:
                              (mixed && data.fullDays) ||
                              String(
                                rows.filter((r) => r.kind === "full").length ||
                                  "",
                              ),
                            halfDays:
                              (mixed && data.halfDays) ||
                              String(
                                rows.filter((r) => r.kind === "half").length ||
                                  "",
                              ),
                          });
                          update([]);
                        }}
                      >
                        {t("Use totals instead", "सिर्फ़ कुल दिन लिखें")}
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="two-fields">
                      {field("fullDays", t("Full days", "पूरे दिन"))}
                      {field("halfDays", t("Half-days", "आधे दिन"))}
                    </div>
                    <p>{datesHint}</p>
                    {n <= 100 && (
                      <button type="button" onClick={addDates}>
                        {t("+ Add dates", "+ तारीखें जोड़ें")}
                      </button>
                    )}
                  </>
                )}
              </section>
              <section>
                <h3>
                  <Coins />
                  {t("Agreed rates", "तय मज़दूरी")}
                </h3>
                {field(
                  "gross",
                  t(
                    "Total earned before advances (₹, optional)",
                    "एडवांस से पहले कुल कमाई (₹, वैकल्पिक)",
                  ),
                )}
                {autoTotal && !duplicates && (
                  <p className="mic-hint">
                    {t(
                      "Calculated from your days and rates. Change the days or rates to update it.",
                      "दिन और दर से कुल निकाला है। आप खुद भी कुल भर सकते हैं।",
                    )}
                  </p>
                )}
                {single && average && !data[single] && (
                  <p className="mic-hint">
                    {t("Calculated average", "गणना की गई औसत दर")} · ₹
                    {data.gross} ÷ {count} = ₹{average}.{" "}
                    {t(
                      "Confirm this rate applies to each day at this site.",
                      "जाँचें कि यह दर इस साइट के हर दिन पर लागू है।",
                    )}
                  </p>
                )}
                {conflict && (
                  <aside>
                    {t(
                      "Check the total and rates. For mixed days or uneven amounts, enter the actual rates.",
                      "कुल राशि और दरें जाँचें। अलग-अलग दिनों या असमान राशि के लिए सही दरें भरें।",
                    )}
                  </aside>
                )}
                <div className="two-fields">
                  {field("full", full + " (₹)")}
                  {field("half", half + " (₹)")}
                </div>
              </section>
              <section>
                <h3>
                  <Wallet />
                  {t("Money received", "मिली राशि")}
                </h3>
                {receipts.length ? (
                  <div className="receipts">
                    <p>
                      {t(
                        "Check each amount. Include only money you already received.",
                        "हर राशि जाँचें। केवल मिले हुए पैसे शामिल करें।",
                      )}
                    </p>
                    {receipts.map((value, i) => (
                      <VoiceField
                        key={i}
                        hi={hi}
                        t={t}
                        field="amount"
                        label={t("Payment", "भुगतान") + " " + (i + 1)}
                        setValue={(v) => {
                          split(receipts.map((x, j) => (i === j ? v : x)));
                          verify(false);
                          warn("");
                        }}
                      >
                        <label>
                          {t("Payment", "भुगतान")} {i + 1} (₹)
                          <input
                            name={"receipt" + i}
                            inputMode="decimal"
                            maxLength={11}
                            value={value}
                            onChange={(e) => {
                              split(
                                receipts.map((v, j) =>
                                  i === j ? normalizeDigits(e.target.value) : v,
                                ),
                              );
                              verify(false);
                              warn("");
                            }}
                          />
                        </label>
                      </VoiceField>
                    ))}
                    {amounts.every((a) => a !== null && a > 0) && (
                      <p>
                        {t("Total received", "कुल मिली राशि")} · ₹
                        {(
                          amounts.reduce<number>(
                            (sum, x) => sum + (x ?? 0),
                            0,
                          ) / 100
                        ).toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                      </p>
                    )}
                    {repeat && (
                      <aside>
                        {t(
                          "Possible duplicate. If these refer to the same payment, enter one total instead.",
                          "दोहरा भुगतान हो सकता है। एक ही भुगतान है तो कुल राशि एक बार भरें।",
                        )}
                      </aside>
                    )}
                    <label className="confirm-receipts">
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={(e) => {
                          verify(e.target.checked);
                          warn("");
                        }}
                      />
                      {t(
                        "I received each payment separately.",
                        "मुझे हर भुगतान अलग से मिला।",
                      )}
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        split([]);
                        verify(false);
                        warn("");
                        reviewMany(true);
                        set({ ...data, received: "" });
                      }}
                    >
                      {t("Enter one total instead", "कुल राशि एक बार भरें")}
                    </button>
                  </div>
                ) : (
                  <>
                    {unclear && !data.received && (
                      <aside>
                        {t(
                          "The recording does not clearly say how much you received. Leave this blank if unsure. Exclude amounts still owed or spent.",
                          "रिकॉर्डिंग में मिली राशि स्पष्ट नहीं है। पक्का न हो तो खाली छोड़ें। बकाया और खर्च की रकम शामिल न करें।",
                        )}
                        {suggestion && (
                          <button
                            type="button"
                            onClick={() => {
                              set({ ...data, received: suggestion });
                              warn("");
                            }}
                          >
                            {t(
                              "I confirm my total received was ₹" + suggestion,
                              "मुझे कुल ₹" + suggestion + " मिले",
                            )}
                          </button>
                        )}
                      </aside>
                    )}
                    {multiple && (
                      <aside>
                        {t(
                          "Several amounts were mentioned. Enter the total received once. Exclude money still due.",
                          "कई राशियाँ सुनाई दीं। केवल मिली हुई कुल राशि एक बार भरें। बकाया शामिल न करें।",
                        )}
                      </aside>
                    )}
                    {field(
                      "received",
                      t(
                        "Total received, including advances (₹)",
                        "एडवांस सहित कुल राशि (₹)",
                      ),
                    )}
                    <p>
                      {t(
                        "Optional. Leave blank to deduct ₹0. You can add payments later.",
                        "वैकल्पिक। खाली छोड़ने पर ₹0 कटेंगे। भुगतान बाद में भी जोड़ सकते हैं।",
                      )}
                    </p>
                    {checkFull && (
                      <aside id="check-full-payment" tabIndex={-1} role="alert">
                        <p>
                          {t(
                            "This payment equals your entire earnings. Have you received the full amount?",
                            "यह राशि आपकी पूरी कमाई के बराबर है। क्या आपको सारे पैसे मिल गए हैं?",
                          )}
                        </p>
                        <button
                          type="button"
                          className="confirm-full-payment"
                          onClick={() => confirmPayment(paidPreview)}
                        >
                          {t("Yes, I received ₹", "हाँ, मुझे ₹")}
                          {(paidPreview / 100).toLocaleString("en-IN")}
                          {hi ? " मिले" : ""}
                        </button>
                      </aside>
                    )}
                    {checkFull && (
                      <button
                        type="button"
                        className="nothing-received"
                        onClick={() => change("received", "0")}
                      >
                        {t(
                          "I haven’t received any money",
                          "मुझे अभी तक कुछ नहीं मिला",
                        )}
                      </button>
                    )}
                  </>
                )}
              </section>
              {preview && preview.length > 0 && (
                <Attendance
                  book={{
                    ...empty(),
                    work: preview,
                    full: fullRate,
                    half: halfRate,
                  }}
                  hi={hi}
                  t={t}
                  draft
                />
              )}
              {gross === null && preview && !duplicates && count > 0 && (
                <PayChart
                  earned={gross ?? computed}
                  paid={checkFull ? null : paidPreview}
                  t={t}
                  draft
                />
              )}
              {error && <aside role="alert">{error}</aside>}
              <button className="pill submit-entry">
                {manual
                  ? t("Review details", "जानकारी जाँचें")
                  : t("Confirm & see my hisaab", "पुष्टि करें और हिसाब देखें")}
                {manual ? <ArrowRight size={18} /> : <Check size={18} />}
              </button>
            </form>
          )}
        </section>
      </main>
    </div>
  );
}
