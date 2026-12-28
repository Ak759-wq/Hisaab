import React, { useState, useRef, useEffect } from "react";
import {
  Mic,
  Send,
  ScanLine,
  Volume2,
  Square,
  LoaderCircle,
} from "lucide-react";
import type { T } from "./main";
import type { Row } from "./ledger";
export type Draft = {
  fullDays?: number;
  halfDays?: number;
  received?: string;
  receipts?: string[];
  reviewPayments?: boolean;
  site?: string;
  full?: string;
  half?: string;
  rows?: Row[];
  transcript?: string;
};
type Summary = {
  earned: number;
  paid: number;
  excluded: number;
  issues: number;
  demo: boolean;
};
type Caps = {
  protection?: string;
  voice: boolean;
  document: boolean;
  tts: boolean;
};
export default function Provider({
  context,
  t,
  hi,
  onDraft,
  summary,
  scan = false,
}: {
  context: string;
  t: T;
  hi: boolean;
  onDraft?: (r: Draft) => void;
  summary?: Summary;
  scan?: boolean;
}) {
  const [caps, cap] = useState<Caps | null>(),
    [busy, set] = useState(""),
    [msg, say] = useState(""),
    [recording, rec] = useState(false),
    [clip, setClip] = useState<Blob | null>(null),
    [elapsed, tick] = useState(0),
    [audio, play] = useState(""),
    [script, caption] = useState("");
  const mic = useRef<MediaRecorder | null>(null),
    alive = useRef(true),
    picker = useRef<HTMLInputElement>(null),
    player = useRef<HTMLAudioElement>(null),
    abort = useRef(new AbortController());
  useEffect(() => {
    if (!recording) return;
    const start = Date.now();
    const timer = setInterval(
      () => tick(Math.min(28, Math.floor((Date.now() - start) / 1000))),
      500,
    );
    return () => clearInterval(timer);
  }, [recording]);
  const mode = summary ? "tts" : scan ? "document" : "voice";
  useEffect(() => {
    const control = abort.current;
    fetch("/api/status", {
      signal: AbortSignal.any([control.signal, AbortSignal.timeout(8000)]),
    })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then(cap)
      .catch(() => cap(null));
    return () => {
      alive.current = false;
      control.abort();
      mic.current?.stream.getTracks().forEach((x) => x.stop());
    };
  }, []);
  const language = hi ? "hi-IN" : "en-IN";
  const manual = summary
    ? t("Your written summary is still available.", "लिखित सारांश उपलब्ध है।")
    : t("You can enter details manually.", "जानकारी खुद भर सकते हैं।");
  const missing = summary
    ? t("Audio is not configured.", "ऑडियो सेट अप नहीं है।")
    : scan
      ? t(
          "Document extraction is not configured.",
          "दस्तावेज़ पढ़ने की सुविधा सेट अप नहीं है।",
        )
      : t("Voice input is not configured.", "आवाज़ की सुविधा सेट अप नहीं है।");
  const blocked = caps?.protection === "blocked" && caps[mode];
  const paused = t(
    "Live services are paused. You can still type your details.",
    "लाइव सुविधा बंद है। आप जानकारी खुद भर सकते हैं।",
  );
  async function send(file?: Blob) {
    if (file && (!file.size || file.size > (scan ? 4000000 : 1500000))) {
      say(
        !scan
          ? t(
              "Record a shorter clip up to 1.5 MB.",
              "1.5 MB तक की छोटी रिकॉर्डिंग करें।",
            )
          : t("Use a nonempty file up to 4 MB.", "4 MB तक की फ़ाइल चुनें।"),
      );
      return;
    }
    set(
      summary
        ? t("Preparing audio…", "ऑडियो बन रहा है…")
        : scan
          ? t("Reading attendance…", "हाज़िरी पढ़ रहे हैं…")
          : t(
              "Transcribing and checking entries…",
              "आवाज़ से जानकारी निकाल रहे हैं…",
            ),
    );
    say("");
    const form = new FormData();
    if (file) {
      form.append("file", file);
      form.append("language", language);
      form.append("context", context);
    }
    try {
      const response = await fetch("/api/" + mode, {
        method: "POST",
        redirect: "error",
        headers: file
          ? { "X-Hisaab": "1" }
          : { "X-Hisaab": "1", "Content-Type": "application/json" },
        body: file
          ? form
          : JSON.stringify({ ...summary, language_code: language }),
        signal: AbortSignal.any([
          abort.current.signal,
          AbortSignal.timeout(96000),
        ]),
      });
      const data: Draft & { audio?: string; text?: string; error?: string } =
        await response.json();
      if (!alive.current) return;
      if (!response.ok) {
        const reason =
          data.error === "budget_unavailable"
            ? paused
            : data.error === "budget_limit"
              ? t(
                  "Usage limit reached. Allow 10 seconds between requests and up to three attempts per hour.",
                  "उपयोग सीमा पूरी हुई। 10 सेकंड का अंतर रखें। एक घंटे में तीन प्रयास तक।",
                )
              : data.error === "unreadable_file"
                ? t(
                    "Check the file format. PDFs must have one readable page.",
                    "फ़ाइल जाँचें। PDF में एक पठनीय पन्ना होना चाहिए।",
                  )
                : response.status === 429
                  ? t("Too many requests. Try later.", "कुछ देर बाद कोशिश करें।")
                  : response.status === 503
                    ? missing
                    : response.status === 504
                      ? t("Request timed out.", "समय सीमा समाप्त।")
                      : data.error === "provider_access"
                        ? t(
                            "Sarvam denied access. Check the account configuration.",
                            "Sarvam की अनुमति नहीं मिली।",
                          )
                        : scan
                          ? t(
                              "Could not extract the sheet. Try a clearer photo.",
                              "शीट पढ़ नहीं सके। साफ़ तस्वीर चुनें।",
                            )
                          : summary
                            ? t("Could not create audio.", "ऑडियो नहीं बन सका।")
                            : t(
                                "Could not extract entries.",
                                "जानकारी नहीं मिल सकी।",
                              );
        say([data.transcript, reason, manual].filter(Boolean).join(" "));
        return;
      }
      if (summary) {
        if (!data.audio) throw Error();
        const url = "data:audio/wav;base64," + data.audio;
        caption(data.text || "");
        play(url);
        if (player.current) {
          player.current.src = url;
          await player.current
            .play()
            .catch(() =>
              say(t("Press play in the audio controls.", "ऑडियो में प्ले दबाएँ।")),
            );
        }
      } else if (
        context === "intake"
          ? data.transcript
          : context === "setup"
            ? data.site || data.full || data.half
            : data.rows?.length
      ) {
        onDraft?.(data);
      } else
        say(
          [
            data.transcript,
            t(
              "No entries found. Please include specific dates.",
              "जानकारी नहीं मिली। पूरी तारीखें दें।",
            ),
            manual,
          ].join(" "),
        );
    } catch {
      say(t("Request failed or timed out. ", "अनुरोध पूरा नहीं हुआ। ") + manual);
    } finally {
      set("");
    }
  }
  async function speak() {
    if (recording) {
      if (mic.current?.state === "recording") mic.current.stop();
      return;
    }
    let stream: MediaStream | undefined;
    try {
      say("");
      set(t("Waiting for microphone…", "माइक की प्रतीक्षा है…"));
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!alive.current) {
        stream.getTracks().forEach((x) => x.stop());
        return;
      }
      const mimeType = [
        "audio/webm;codecs=opus",
        "audio/mp4",
        "audio/ogg;codecs=opus",
      ].find((m) => MediaRecorder.isTypeSupported(m));
      if (!mimeType) throw Error();
      const m = new MediaRecorder(stream, { mimeType });
      mic.current = m;
      const chunks: Blob[] = [];
      let failed = false;
      m.ondataavailable = (e) => chunks.push(e.data);
      m.onerror = () => {
        failed = true;
        say(t("Recording failed. ", "रिकॉर्डिंग विफल। ") + manual);
      };
      m.onstop = () => {
        clearTimeout(timer);
        m.stream.getTracks().forEach((x) => x.stop());
        rec(false);
        if (alive.current && !failed)
          setClip(new Blob(chunks, { type: mimeType.split(";")[0] }));
      };
      m.start();
      tick(0);
      rec(true);
      const timer = setTimeout(() => {
        if (m.state === "recording") m.stop();
      }, 28000);
    } catch {
      stream?.getTracks().forEach((x) => x.stop());
      say(t("Microphone unavailable. ", "माइक उपलब्ध नहीं है। ") + manual);
    } finally {
      set("");
    }
  }
  const Icon = busy
    ? LoaderCircle
    : clip
      ? Send
      : recording
        ? Square
        : summary
          ? Volume2
          : scan
            ? ScanLine
            : Mic;
  const intake = context === "intake";
  const label = clip
    ? t("Send to Sarvam", "Sarvam को भेजें")
    : recording
      ? t("Stop & review", "रोकें और देखें")
      : intake
        ? busy ||
          (!caps?.voice || blocked
            ? t("Voice unavailable", "आवाज़ उपलब्ध नहीं")
            : t("Tap to speak", "बोलने के लिए दबाएँ"))
        : summary
          ? t("Listen to my hisaab", "मेरा हिसाब सुनें")
          : scan
            ? t("Upload attendance sheet", "हाज़िरी शीट अपलोड करें")
            : context === "work"
              ? t("Speak to add work", "बोलकर काम जोड़ें")
              : t("Speak to fill in details", "बोलकर जानकारी भरें");
  const info = intake
    ? t("Ready · Up to 28 seconds", "तैयार · 28 सेकंड तक")
    : summary
      ? t(
          "Sends only calculation totals and counts to Sarvam.",
          "केवल हिसाब की राशियाँ और गिनती Sarvam को जाएगी।",
        )
      : scan
        ? t(
            "Send a JPG, PNG or single-page PDF to Sarvam (4 MB max).",
            "4 MB तक की JPG, PNG या एक पन्ने की PDF Sarvam को भेजें।",
          )
        : t(
            "Send up to 28 seconds to Sarvam. Include the day, month and year.",
            "28 सेकंड तक की आवाज़ Sarvam को भेजें। पूरा दिन, महीना और साल बोलें।",
          );
  return (
    <div
      className={"provider " + (caps?.[mode] && !blocked ? "" : "unavailable")}
    >
      <div className="tool-row">
        <button
          className={"button " + (recording ? "is-recording" : "")}
          type="button"
          disabled={
            !!busy ||
            caps === undefined ||
            !!(intake && (!caps?.voice || blocked))
          }
          onClick={() => {
            if (blocked) return say(paused + " " + manual);
            if (!caps?.[mode])
              return say(
                caps === null
                  ? t("Cannot reach the service. ", "सेवा नहीं मिल रही। ") +
                      manual
                  : missing + " " + manual,
              );
            if (clip) {
              setClip(null);
              send(clip);
            } else if (scan) picker.current?.click();
            else if (!summary) speak();
            else if (audio) player.current?.play().catch(() => say(manual));
            else send();
          }}
        >
          <Icon size={19} className={busy ? "motion-safe:animate-spin" : ""} />
          {label}
        </button>
        <p role="status">
          {recording
            ? t("Recording · ", "रिकॉर्डिंग जारी है · ") +
              elapsed +
              t(" of 28 seconds", " / 28 सेकंड")
            : busy && intake
              ? t(
                  "Please wait. You’ll review the details before confirming.",
                  "कृपया रुकें। पुष्टि से पहले आप जानकारी जाँच सकेंगे।",
                )
              : caps === undefined
                ? t("Checking availability…", "उपलब्धता जाँच रहे हैं…")
                : caps === null
                  ? t("Service unavailable.", "सेवा उपलब्ध नहीं है।")
                  : blocked
                    ? paused
                    : caps[mode]
                      ? info
                      : missing}
        </p>
      </div>
      {clip && (
        <button type="button" onClick={() => setClip(null)}>
          {t("Discard recording", "रिकॉर्डिंग हटाएँ")}
        </button>
      )}
      {scan && (
        <input
          type="file"
          hidden
          ref={picker}
          aria-label={label}
          accept="image/jpeg,image/png,application/pdf"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (
              f &&
              ["image/jpeg", "image/png", "application/pdf"].includes(f.type)
            )
              send(f);
            else say(t("Use a JPG, PNG or PDF.", "JPG, PNG या PDF चुनें।"));
            e.target.value = "";
          }}
        />
      )}
      {summary && (
        <>
          <audio
            ref={player}
            controls
            hidden={!audio}
            onError={() =>
              say(t("Audio playback failed.", "ऑडियो नहीं चल सका।"))
            }
          />
          {script && <p>{script}</p>}
        </>
      )}
      <div role="status">
        {busy || msg || (recording ? t("Recording…", "रिकॉर्डिंग जारी है…") : "")}
      </div>
    </div>
  );
}
