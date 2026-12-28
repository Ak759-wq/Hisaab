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
import { type Book, type Row, empty, blank, aggregate, paise } from "./ledger";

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
  const [multiple, reviewMany] = useState(false);
  const amounts = receipts.map(paise);
  const repeat = new Set(amounts).size !== amounts.length;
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
      !data.full &&
      (dated ? rows.some((r) => r.kind === "full") : Number(data.fullDays) > 0)
    )
      questions.full = t(
        "What was the agreed full-day rate?",
        "पूरे दिन की तय मज़दूरी कितनी थी?",
      );
    if (
      !data.half &&
      (dated ? rows.some((r) => r.kind === "half") : Number(data.halfDays) > 0)
    )
      questions.half = t(
        "What was the agreed half-day rate?",
        "आधे दिन की तय मज़दूरी कितनी थी?",
      );
    if (!data.received && !receipts.length)
      questions.received = t(
        "How much did you receive, including advances?",
        "एडवांस सहित कितने रुपये मिले?",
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
    heard(d.transcript || "");
    split(d.receipts ?? []);
    verify(false);
    reviewMany(!!d.reviewPayments);
    set({
      site: d.site || "",
      full: d.full || "",
      half: d.half || "",
      fullDays: String(d.fullDays || ""),
      halfDays: String(d.halfDays || ""),
      received: d.received || "",
    });
    update(
      (d.rows || []).map((r) => ({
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
      !dated &&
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
    if (manual) {
      go("review");
      return;
    }
    const paid = paise(data.received);
    finish({
      ...empty(),
      confirmed: true,
      site: data.site.trim(),
      full: data.full,
      half: data.half,
      work: dated
        ? rows.slice().sort((a, b) => a.date.localeCompare(b.date))
        : aggregate(Number(data.fullDays), Number(data.halfDays)),
      payments: receipts.length
        ? receipts.map((amount) => ({ ...blank(), kind: "received", amount }))
        : paid
          ? [{ ...blank(), kind: "received", amount: data.received }]
          : [],
      noPayment: !receipts.length && paid === 0,
    });
  }
  function field(k: keyof typeof data, label: string) {
    return (
      <label>
        {label}
        <input
          className={questions[k] ? "missing-voice" : undefined}
          aria-describedby={questions[k] ? "ask-" + k : undefined}
          name={k}
          value={data[k]}
          maxLength={k === "site" ? 100 : k.endsWith("Days") ? 4 : 11}
          inputMode={
            k === "site" ? "text" : k.endsWith("Days") ? "numeric" : "decimal"
          }
          placeholder={t("Unknown", "अज्ञात")}
          onChange={(e) => {
            set({ ...data, [k]: e.target.value });
            warn("");
          }}
        />
      </label>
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
                : go(step === "dates" && !transcript ? "manual" : "speak")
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
                  "If you choose voice, your recording goes to Sarvam for processing only after you approve. You can also mention your daily rate.",
                  "बोलने पर आपकी मंज़ूरी के बाद ही रिकॉर्डिंग Sarvam को भेजी जाएगी। आप अपनी रोज़ की दर भी बता सकते हैं।",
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
                </aside>
              )}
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
                    {rows.map((r, i) => (
                      <div className="date-fields" key={i}>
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
                            fullDays: String(
                              rows.filter((r) => r.kind === "full").length ||
                                "",
                            ),
                            halfDays: String(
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
                      <label key={i}>
                        {t("Payment", "भुगतान")} {i + 1} (₹)
                        <input
                          name={"receipt" + i}
                          inputMode="decimal"
                          maxLength={11}
                          value={value}
                          onChange={(e) => {
                            split(
                              receipts.map((v, j) =>
                                i === j ? e.target.value : v,
                              ),
                            );
                            verify(false);
                            warn("");
                          }}
                        />
                      </label>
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
                        "Enter 0 only if you received nothing.",
                        "कुछ नहीं मिला हो तभी 0 लिखें।",
                      )}
                    </p>
                  </>
                )}
              </section>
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
