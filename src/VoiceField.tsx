import React, { useRef } from "react";
import type { T } from "./main";
import Provider from "./Provider";

type Field = "text" | "amount" | "count" | "kind" | "date";
export function VoiceField({
  children,
  t,
  hi,
  demo,
  field,
  label,
  setValue,
}: {
  children: React.ReactNode;
  t: T;
  hi: boolean;
  demo?: boolean;
  field: Field;
  label: string;
  setValue: (v: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <div className="voice-field" ref={ref}>
      {children}
      {!demo && (
        <Provider
          context="field"
          t={t}
          hi={hi}
          field={field}
          title={label}
          apply={(v) => {
            const input = ref.current?.querySelector<
              HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
            >("input,select,textarea");
            if (!input) return false;
            if (input instanceof HTMLSelectElement) {
              if (!Array.from(input.options).some((o) => o.value === v))
                return false;
            } else if (input.maxLength > 0 && v.length > input.maxLength)
              return false;
            setValue(v);
            return true;
          }}
        />
      )}
    </div>
  );
}
export function VoiceHint({ t }: { t: T }) {
  return (
    <p className="mic-hint">
      {t(
        "Tap a mic to fill one field. Tap stop to send audio to Sarvam. For dates, say the day, month and year.",
        "एक जानकारी भरने के लिए माइक दबाएँ। रोकते ही आवाज़ Sarvam को जाएगी। तारीख के लिए दिन, महीना और साल बोलें।",
      )}
    </p>
  );
}
