import "@fontsource-variable/noto-sans-kannada";
import "@fontsource-variable/noto-sans-tamil";
import "@fontsource-variable/noto-sans-telugu";
import "@fontsource-variable/noto-sans-malayalam";
import { useDevice } from "./device";
import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  ArrowUp,
  HardHat,
  Wheat,
  Spool,
  CalendarDays,
  CircleAlert,
  MapPin,
  ChevronDown,
  Globe2,
  ArrowDown,
  AudioLines,
  Mic,
  NotebookPen,
  Scale,
  Files,
  FileText,
  LockKeyhole,
} from "lucide-react";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/source-serif-4/standard.css";
import "@fontsource-variable/source-serif-4/standard-italic.css";
import "./style.css";
import "./home.css";
import Intake from "./Intake";
import "./journey.css";
import Workspace from "./Workspace";
import { demo, empty, type Book } from "./ledger";
import "@fontsource-variable/noto-sans-bengali";
import "@fontsource-variable/noto-sans-devanagari";
import "@fontsource-variable/noto-sans-gujarati";
import "@fontsource-variable/noto-sans-gurmukhi";
import "@fontsource-variable/noto-sans-oriya";
import bn from "./locales/bn.json";
import mr from "./locales/mr.json";
import gu from "./locales/gu.json";
import pa from "./locales/pa.json";
import or from "./locales/or.json";
import kn from "./locales/kn.json";
import ta from "./locales/ta.json";
import te from "./locales/te.json";
import ml from "./locales/ml.json";
const names = {
  en: "English",
  hi: "हिन्दी",
  kn: "ಕನ್ನಡ",
  ta: "தமிழ்",
  te: "తెలుగు",
  ml: "മലയാളം",
  bn: "বাংলা",
  mr: "मराठी",
  gu: "ગુજરાતી",
  pa: "ਪੰਜਾਬੀ",
  or: "ଓଡ଼ିଆ",
};
const messages: Record<string, Record<string, string>> = {
  kn,
  ta,
  te,
  ml,
  bn,
  mr,
  gu,
  pa,
  or,
};
export type T = ((en: string, hi: string) => string) & { locale: string };
function App() {
  const device = useDevice();
  const [language, toggle] = useState(device.initialLanguage),
    hi = language === "hi",
    [example, setExample] = useState<Book | null>(null),
    [home, show] = useState(!device.personal),
    [scenario, choose] = useState(-1);
  const book = scenario < 0 ? device.personal : example;
  const set = (next: Book) =>
    scenario < 0 ? device.setPersonal(next, language) : setExample(next);
  const t: T = Object.assign(
    (a: string, b: string) => (hi ? b : (messages[language]?.[a] ?? a)),
    { locale: language + "-IN" },
  );
  useEffect(() => {
    document.documentElement.lang = language;
  }, [language]);
  useEffect(() => {
    if (!device.personal?.confirmed || device.saved) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = true;
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [device.personal?.confirmed, device.saved]);
  const go = (landing: boolean) => {
    show(landing);
    window.scrollTo(0, 0);
  };
  function start(i: number) {
    if (
      book &&
      scenario >= 0 &&
      !confirm(
        t(
          "Leave this fictional example and discard demo changes?",
          "डेमो में किए बदलाव हटाकर आगे बढ़ें?",
        ),
      )
    )
      return;
    if (i >= 0) setExample(demo(i));
    else if (!device.personal) device.setPersonal(empty(), language);
    choose(i);
    go(false);
  }
  const [scene, setScene] = useState(0);
  const [expanded, expand] = useState(false);
  const scenes = [
    { name: t("Construction", "निर्माण कार्य"), image: "site", Icon: HardHat },
    { name: t("Agriculture", "खेती"), image: "farm", Icon: Wheat },
    { name: t("Textiles", "कपड़ा उद्योग"), image: "textile", Icon: Spool },
  ];
  const current = scenes[scene];
  const logo = (
    <button
      className="brand"
      onClick={() => go(true)}
      aria-label={t("Hisaab home", "हिसाब का मुख्य पृष्ठ")}
    >
      <svg
        width="43"
        height="43"
        viewBox="0 0 48 48"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.7"
        strokeLinecap="round"
      >
        <path d="M4 21q10 0 20 7 10-7 20-7v16q-10 0-20 7-10-7-20-7zM24 28v16M4 29q10 0 20 7 10-7 20-7" />
        <path fill="#ffbe38" stroke="none" d="M13 20a11 11 0 0 1 22 0l-11 5z" />
        {Array.from({ length: 7 }, (_, i) => (
          <path
            key={i}
            transform={"rotate(" + (i - 3) * 26 + " 24 20)"}
            d="M24 2v4"
            stroke="#ffbe38"
          />
        ))}
      </svg>
      Hisaab
    </button>
  );
  const lang = (
    <label className="language">
      <Globe2 size={18} aria-hidden />
      <select
        aria-label={t("Language", "भाषा")}
        value={language}
        onChange={(e) => toggle(e.target.value as keyof typeof names)}
      >
        {Object.entries(names).map(([code, name]) => (
          <option key={code} value={code} lang={code}>
            {name}
          </option>
        ))}
      </select>
      <ChevronDown size={14} aria-hidden />
    </label>
  );
  const how = t("How it works", "कैसे काम करता है"),
    preview = t("Sample record", "नमूना रिकॉर्ड"),
    privacy = t("Privacy", "गोपनीयता");
  const cta = (
    <button className="pill" onClick={() => start(0)}>
      {t("Try the demo", "डेमो आज़माएँ")} <ArrowUpRight size={20} />
    </button>
  );
  if (!home && book && scenario < 0 && !book.confirmed)
    return (
      <Intake
        {...{ logo, lang, t, hi }}
        finish={(data) => {
          set(data);
          window.scrollTo(0, 0);
        }}
        back={() => {
          device.setPersonal(null, language);
          go(true);
        }}
      />
    );
  if (!home && book)
    return (
      <Workspace
        device={device}
        {...{ book, set, t, hi, scenario, start, logo, lang }}
        clear={() => {
          if (scenario >= 0) setExample(null);
          else if (!device.setPersonal(null, language)) return;
          choose(-1);
          go(true);
        }}
      />
    );
  return (
    <>
      <section className="hero" id="top">
        <div className="scenery" aria-hidden="true">
          {scenes.map(({ image }, i) => (
            <div
              className={"landscape " + (i === scene ? "visible-scene" : "")}
              key={image}
              style={{ backgroundImage: "url(/" + image + ".webp)" }}
            />
          ))}
        </div>
        <header>
          {logo}
          <nav>
            <a className="active" href="#top">
              {t("Home", "होम")}
            </a>
            <a href="#how">{how}</a>
            <a href="#preview">{preview}</a>
            <a href="#privacy">{privacy}</a>
          </nav>
          <div className="flex items-center gap-[2vw]">
            {lang}
            <button className="pill" onClick={() => start(-1)}>
              {device.personal
                ? t("My record", "मेरा रिकॉर्ड")
                : t("Start a record", "रिकॉर्ड बनाएँ")}{" "}
              <ArrowUpRight size={18} />
            </button>
          </div>
        </header>
        <div className="pitch">
          <div className="eyebrow">
            <AudioLines size={24} color="#ffc448" />
            {t("Voice-first wage tracker", "बोलकर मज़दूरी का हिसाब रखें")}
          </div>
          <h1>
            {t("Your work.", "आपका काम।")}
            <br />
            {t("Your ", "आपका ")}
            <span>
              {t("record.", "हिसाब।")}
              <svg viewBox="0 0 320 20" preserveAspectRatio="none">
                <path
                  fill="#ffbc2f"
                  d="M0 17Q66 -1 204 3Q300 5 319 13L289 10L307 15Q182 4 21 19L37 15L5 19Z"
                />
              </svg>
            </span>
          </h1>
          <p>
            {t(
              "Log workdays, track payments, and check",
              "अपनी भाषा में काम लिखें, भुगतान देखें और",
            )}
            <br className="hidden sm:block" />{" "}
            {t("your wages in your language.", "हाज़िरी मिलाएँ।")}
          </p>
          <div className="choices">
            <button className="pill" onClick={() => start(-1)}>
              <Mic size={20} />
              {device.personal?.confirmed
                ? t("Continue my record", "मेरा रिकॉर्ड खोलें")
                : t("Tell us about your work", "अपने काम के बारे में बताएँ")}
            </button>
            <button
              className="under"
              aria-describedby="demo-caption"
              onClick={() => (book && scenario >= 0 ? go(false) : start(0))}
            >
              {t("See how Hisaab works", "हिसाब कैसे काम करता है देखें")}{" "}
              <ArrowUpRight size={17} />
              <span id="demo-caption">
                {t("Fictional demo", "काल्पनिक डेमो")}
              </span>
            </button>
          </div>
        </div>
        <div className="scene-bar">
          <span className="scene-name" aria-live="polite">
            <current.Icon strokeWidth={1.6} size={27} />
            {current.name}
          </span>
          <a className="scroll" href="#how">
            {t("Scroll to explore", "आगे देखें")}
            <ArrowDown size={16} />
          </a>
          <div className="controls">
            <span className="counter">
              0{scene + 1}{" "}
              <i>
                <b style={{ width: ((scene + 1) * 100) / 3 + "%" }} />
              </i>{" "}
              03
            </span>
            <button
              aria-label={t("Previous illustration", "पिछला चित्र")}
              onClick={() => setScene((scene + 2) % 3)}
            >
              <ChevronLeft size={20} />
            </button>
            <button
              aria-label={t("Next illustration", "अगला चित्र")}
              onClick={() => setScene((scene + 1) % 3)}
            >
              <ChevronRight size={20} />
            </button>
          </div>
        </div>
      </section>
      <main className="story">
        <section id="how">
          <div className="intro">
            <h2>{how}</h2>
            <p>
              {t(
                "A site register tracks attendance, but a cash advance can be easy to forget. Keep both in one place and check your pay day by day.",
                "हाज़िरी साइट के रजिस्टर में और एडवांस नकद हो तो हफ़्ते का हिसाब मिलाना मुश्किल होता है। हिसाब में तारीख, दर और भुगतान साथ रखकर हर दिन जाँचें।",
              )}
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-7 mt-12">
            {[NotebookPen, Scale, Files, FileText].map((Icon, i) => (
              <article key={i}>
                <div className="step">
                  <Icon size={30} strokeWidth={1.6} />
                  <span>0{i + 1}</span>
                </div>
                <h3>
                  {
                    [
                      t("Record your work", "काम लिखें"),
                      t("Check your hisaab", "हिसाब जाँचें"),
                      t("Compare records", "हाज़िरी मिलाएँ"),
                      t("Choose what’s next", "अगला कदम चुनें"),
                    ][i]
                  }
                </h3>
                {
                  [
                    t(
                      "Speak or enter dates and agreed rates. Review before saving.",
                      "तारीख और दर बोलें या लिखें। सहेजने से पहले जाँचें।",
                    ),
                    t(
                      "See how each advance or payment changes your balance.",
                      "हर भुगतान और एडवांस का असर देखें।",
                    ),
                    t(
                      "Find dates to clarify with a second attendance sheet.",
                      "दूसरे रिकॉर्ड से अंतर वाली तारीखें देखें।",
                    ),
                    t(
                      "Keep a summary or share it with someone you trust.",
                      "सारांश रखें या किसी भरोसेमंद व्यक्ति को दिखाएँ।",
                    ),
                  ][i]
                }
              </article>
            ))}
          </div>
        </section>
        <section
          id="preview"
          className="grid md:grid-cols-2 gap-10 items-center"
        >
          <div>
            <small>
              <CalendarDays size={20} />
              {t("Fictional demo", "काल्पनिक डेमो")}
            </small>
            <h2>{t("A week at Green Park", "ग्रीन पार्क में एक हफ़्ता")}</h2>
            <p>
              {t(
                "Five full days at ₹700 and a half-day at ₹350. See how a ₹2,000 advance changes the balance, then check the attendance for 4 December.",
                "₹700 पर पाँच पूरे दिन और ₹350 पर आधा दिन। 4 दिसंबर को दूसरे रिकॉर्ड में अनुपस्थिति है।",
              )}
            </p>
            {cta}
          </div>
          <div className="paper">
            <div className="ledger-heading">
              <MapPin size={20} />
              <h3>Green Park construction site</h3>
            </div>
            <small>{t("1 – 6 December 2025", "1 – 6 दिसंबर 2025")}</small>
            {[
              t("Recorded earnings", "दर्ज कमाई"),
              t("Payments recorded", "मिली राशि"),
              t("Estimated balance", "अनुमानित शेष"),
            ].map((s, i) => (
              <div className="line" key={s}>
                {s}
                <b>{["₹3,850", "₹2,000", "₹1,850"][i]}</b>
              </div>
            ))}
            <div className="difference">
              <button
                aria-expanded={expanded}
                onClick={() => expand(!expanded)}
              >
                <CircleAlert size={18} />
                {t("4 December · ₹700 to clarify", "4 दिसंबर · ₹700 का अंतर जाँचें")}
                <ChevronDown size={19} />
              </button>
              {expanded && (
                <div>
                  <p>
                    {t(
                      "Your record shows a full day. The second record shows an absence.",
                      "अपने रिकॉर्ड में पूरा दिन है। दूसरे रिकॉर्ड में अनुपस्थिति है।",
                    )}
                  </p>
                  <b>
                    {t(
                      "₹700 − ₹0 = ₹700 difference",
                      "₹700 − ₹0 = ₹700 का अंतर",
                    )}
                  </b>
                </div>
              )}
            </div>
          </div>
        </section>
        <section id="privacy">
          <small>
            <LockKeyhole size={19} />
            {privacy}
          </small>
          <h2>{t("You choose what to share.", "आपका रिकॉर्ड आपके हाथ में।")}</h2>
          <p>
            {t(
              "Only entries you confirm count toward your estimate. Check differences with the other record holder. Unsaved records clear when you reload or close the tab. Anyone using this browser may see a saved record. Only optional voice and document tools send content to Sarvam.",
              "केवल पुष्टि की गई जानकारी जुड़ती है। अंतर की जाँच करें। यह कानूनी निष्कर्ष नहीं है। बिना सहेजा रिकॉर्ड टैब बंद या रीलोड करने पर मिट जाता है। इस ब्राउज़र पर दूसरे लोग सहेजा रिकॉर्ड देख सकते हैं। वैकल्पिक AI इस्तेमाल करने पर ही संबंधित जानकारी Sarvam को जाती है। सारांश साझा करना आपका निर्णय है।",
            )}
          </p>
          {cta}
        </section>
      </main>
      <footer>
        {logo}
        <span>{t("Your work. Your record.", "आपका काम। आपका हिसाब।")}</span>
        <a href="#top">
          {t("Back to top", "ऊपर जाएँ")}
          <ArrowUp size={17} />
        </a>
      </footer>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
