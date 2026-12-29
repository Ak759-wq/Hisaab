import React, {
  useSyncExternalStore,
  useState,
  useRef,
  useEffect,
} from "react";
import {
  RefreshCw,
  Mic,
  ScanLine,
  Volume2,
  Square,
  LoaderCircle,
} from "lucide-react";
import type { T } from "./main";
import type { Row } from "./ledger";
export type Draft = {
  gross?: string;
  earnedToday?: boolean;
  value?: string;
  fullDays?: number;
  halfDays?: number;
  received?: string;
  receipts?: string[];
  reviewPayments?: boolean;
  ambiguousPayment?: boolean;
  recovery?: string;
  paymentQuestion?: string;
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
  voice: boolean;
  document: boolean;
  tts: boolean;
};
let active: AbortController | undefined;
// All field mics share one status check. Never retry a recording or a paid POST.
let availability: Caps | null | undefined;
let checking = false,
  expires = 0;
const listeners = new Set<() => void>();
function publish(next: Caps | null | undefined) {
  availability = next;
  listeners.forEach((notify) => notify());
}
async function readStatus(): Promise<Caps> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch("/api/status", {
      cache: "no-store",
      signal: controller.signal,
    });
    if (!response.ok) throw Error();
    const result = await response.json();
    if (
      !["voice", "document", "tts"].every(
        (key) => typeof result?.[key] === "boolean",
      )
    )
      throw Error();
    return result;
  } finally {
    clearTimeout(timeout);
  }
}
async function checkStatus() {
  if (checking) return;
  checking = true;
  if (!availability) publish(undefined);
  try {
    let result;
    try {
      result = await readStatus();
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 750));
      if (!listeners.size) return;
      result = await readStatus();
    }
    expires = Date.now() + 15000;
    publish(result);
  } catch {
    expires = 0;
    if (!availability) publish(null);
  } finally {
    checking = false;
  }
}
function recoverStatus() {
  if (availability === null) void checkStatus();
}
function subscribeStatus(notify: () => void) {
  listeners.add(notify);
  if (listeners.size === 1) {
    window.addEventListener("online", recoverStatus);
    window.addEventListener("focus", recoverStatus);
  }
  if (Date.now() >= expires) void checkStatus();
  return () => {
    listeners.delete(notify);
    if (!listeners.size) {
      window.removeEventListener("online", recoverStatus);
      window.removeEventListener("focus", recoverStatus);
    }
  };
}
const getStatus = () => availability;
export default function Provider({
  field,
  title,
  apply,
  context,
  t,
  hi,
  onDraft,
  summary,
  scan = false,
}: {
  field?: string;
  title?: string;
  apply?: (v: string) => boolean;
  context: string;
  t: T;
  hi: boolean;
  onDraft?: (r: Draft) => void;
  summary?: Summary;
  scan?: boolean;
}) {
  const caps = useSyncExternalStore(subscribeStatus, getStatus),
    [busy, set] = useState(""),
    [msg, say] = useState(""),
    [recording, rec] = useState(false),
    [elapsed, tick] = useState(0),
    [audio, play] = useState(""),
    [script, caption] = useState("");
  const latest = useRef(apply);
  latest.current = apply;
  const discard = useRef(false);
  const mic = useRef<MediaRecorder | null>(null),
    alive = useRef(true),
    picker = useRef<HTMLInputElement>(null),
    player = useRef<HTMLAudioElement>(null),
    abort = useRef(new AbortController());
  useEffect(() => {
    if (!recording) return;
    const start = Date.now();
    const timer = setInterval(
      () => tick(Math.floor((Date.now() - start) / 1000)),
      500,
    );
    return () => clearInterval(timer);
  }, [recording]);
  const mode = summary ? "tts" : scan ? "document" : "voice";
  useEffect(() => {
    const control = abort.current;

    return () => {
      alive.current = false;
      control.abort();
      if (active === control) active = undefined;
      mic.current?.stream.getTracks().forEach((x) => x.stop());
    };
  }, []);
  const language = t.locale;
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
  async function send(file?: Blob) {
    if (file && !file.size) {
      say(
        t(
          "No audio captured. Speak for a moment before stopping.",
          "आवाज़ नहीं मिली। रोकने से पहले कुछ देर बोलें।",
        ),
      );
      return;
    }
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
      if (field) form.append("field", field);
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
          data.error === "unreadable_file"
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
        if (context === "intake" && data.transcript && onDraft) {
          const messages: Record<string, string> = {
            extraction_truncated: t(
              "The extraction stopped before it finished.",
              "जानकारी निकलने से पहले प्रक्रिया रुक गई।",
            ),
            extraction_invalid: t(
              "The extracted response was unreadable.",
              "निकाली गई जानकारी पढ़ी नहीं जा सकी।",
            ),
            extraction_provider_error: t(
              "The extraction service returned an error.",
              "जानकारी निकालने वाली सेवा में त्रुटि आई।",
            ),
            extraction_unavailable: t(
              "The extraction service did not respond correctly.",
              "जानकारी निकालने वाली सेवा से सही जवाब नहीं मिला।",
            ),
          };
          onDraft({ ...data, recovery: messages[data.error || ""] || reason });
          return;
        }
        say([data.transcript, reason, manual].filter(Boolean).join(" "));
        return;
      }
      if (field) {
        const ok = !!data.value && latest.current?.(data.value);
        say(
          (data.transcript || "") +
            " · " +
            (ok
              ? t("Check this value", "मान जाँचें")
              : field === "date"
                ? t(
                    "Say day, month and year, e.g. 4 December 2025.",
                    "दिन, महीना और साल बोलें, जैसे 4 दिसंबर 2025।",
                  )
                : t("Check the field or type it.", "जाँचें या खुद भरें।")),
        );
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
    if (active)
      return say(
        t("Finish the other recording first.", "पहले दूसरी रिकॉर्डिंग पूरी करें।"),
      );
    active = abort.current;
    discard.current = false;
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
      const m = new MediaRecorder(stream, {
        mimeType,
        audioBitsPerSecond: 48000,
      });
      mic.current = m;
      const chunks: Blob[] = [];
      let failed = false;
      let bytes = 0;
      m.ondataavailable = (e) => {
        chunks.push(e.data);
        bytes += e.data.size;
        // Reserve space for the last chunk without cutting off at a fixed time.
        if (bytes >= 1_450_000 && m.state === "recording") {
          say(
            t(
              "Recording stopped near the upload size limit.",
              "फ़ाइल की सीमा के पास रिकॉर्डिंग रोक दी गई।",
            ),
          );
          m.stop();
        }
      };
      m.onerror = () => {
        failed = true;
        say(t("Recording failed. ", "रिकॉर्डिंग विफल। ") + manual);
      };
      m.onstop = () => {
        m.stream.getTracks().forEach((x) => x.stop());
        rec(false);
        const release = () => {
          if (active === abort.current) active = undefined;
        };
        if (alive.current && !failed && !discard.current)
          void send(new Blob(chunks, { type: mimeType.split(";")[0] })).finally(
            release,
          );
        else release();
      };
      m.start(500);
      tick(0);
      rec(true);
    } catch {
      if (active === abort.current) active = undefined;
      stream?.getTracks().forEach((x) => x.stop());
      say(t("Microphone unavailable. ", "माइक उपलब्ध नहीं है। ") + manual);
    } finally {
      set("");
    }
  }
  const retryLabel = t("Check connection again", "कनेक्शन फिर जाँचें");
  const Icon =
    caps === null
      ? RefreshCw
      : busy
        ? LoaderCircle
        : recording
          ? Square
          : summary
            ? Volume2
            : scan
              ? ScanLine
              : Mic;
  const intake = context === "intake";
  const label = recording
    ? t("Stop & send", "रोकें और भेजें")
    : intake
      ? busy ||
        (!caps?.voice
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
    ? t("Ready · 1.5 MB per recording", "तैयार · प्रति रिकॉर्डिंग 1.5 MB")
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
            "Stopping sends audio to Sarvam (1.5 MB max). Include day, month and year.",
            "रोकते ही रिकॉर्डिंग Sarvam को जाएगी (1.5 MB तक)। पूरा दिन, महीना और साल बोलें।",
          );
  const cancel = recording && (
    <button
      className="cancel-voice"
      type="button"
      onClick={() => {
        discard.current = true;
        if (mic.current?.state === "recording") mic.current.stop();
      }}
    >
      {t("Discard recording", "रिकॉर्डिंग हटाएँ")}
    </button>
  );
  if (field) {
    const name =
      caps === null
        ? retryLabel
        : recording
          ? label
          : (!caps?.voice ? missing + " " : "") +
            t("Speak · ", "बोलें · ") +
            title;
    return (
      <div className="voice-control">
        <button
          className={"field-mic " + (recording ? "is-recording" : "")}
          type="button"
          aria-label={name}
          title={name}
          disabled={!!busy || caps === undefined || caps?.voice === false}
          onClick={caps === null ? recoverStatus : speak}
        >
          <Icon size={17} className={busy ? "animate-spin" : ""} />
        </button>
        {(msg || busy || recording) && (
          <div role="status">
            {recording ? label + " · " + elapsed + "s" : busy || msg} {cancel}
          </div>
        )}
      </div>
    );
  }
  return (
    <div
      className={
        "provider " + (caps === null || caps?.[mode] ? "" : "unavailable")
      }
    >
      <div className="tool-row">
        <button
          className={"button " + (recording ? "is-recording" : "")}
          type="button"
          disabled={
            !!busy || caps === undefined || !!(intake && caps?.voice === false)
          }
          onClick={() => {
            if (caps === null) return recoverStatus();
            if (!caps?.[mode]) return say(missing + " " + manual);
            if (scan) picker.current?.click();
            else if (!summary) speak();
            else if (audio) player.current?.play().catch(() => say(manual));
            else send();
          }}
        >
          <Icon size={19} className={busy ? "motion-safe:animate-spin" : ""} />
          {caps === null
            ? retryLabel
            : caps === undefined
              ? t("Checking availability…", "उपलब्धता जाँच रहे हैं…")
              : label}
        </button>
        <p role="status">
          {recording
            ? t("Recording · ", "रिकॉर्डिंग जारी है · ") +
              elapsed +
              t(" seconds", " सेकंड")
            : busy && intake
              ? t(
                  "Please wait. You’ll review the details before confirming.",
                  "कृपया रुकें। पुष्टि से पहले आप जानकारी जाँच सकेंगे।",
                )
              : caps === undefined
                ? t("Checking availability…", "उपलब्धता जाँच रहे हैं…")
                : caps === null
                  ? t(
                      "Couldn’t check the connection. Try again or enter details manually.",
                      "कनेक्शन जाँच नहीं पाए। फिर कोशिश करें या जानकारी खुद भरें।",
                    )
                  : caps[mode]
                    ? info
                    : missing}
        </p>
      </div>
      {cancel}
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
