// Match explicit wage phrases only. Retain the original transcript for review.
const lexicon = {
  "kn-IN": [
    "ದಿನಗೂಲಿ",
    "ಮುಂಗಡ",
    "ಪೂರ್ಣ ದಿನ",
    "ಅರ್ಧ ದಿನ",
    "ಗೈರು",
    "ಪಾವತಿ",
    "ರೂಪಾಯಿ",
    "ದಿನಗಳು",
    "ದಿನ",
    "ಪಡೆದೆ",
    "ಸಿಕ್ಕಿತು",
  ],
  "ta-IN": [
    "தினக்கூலி",
    "முன்பணம்",
    "முழு நாள்",
    "அரை நாள்",
    "வரவில்லை",
    "பணம்",
    "ரூபாய்",
    "நாட்கள்",
    "நாள்",
    "பெற்றேன்",
    "கிடைத்தது",
  ],
  "te-IN": [
    "రోజు కూలీ",
    "అడ్వాన్స్",
    "పూర్తి రోజు",
    "సగం రోజు",
    "గైర్హాజరు",
    "చెల్లింపు",
    "రూపాయలు",
    "రోజులు",
    "రోజు",
    "తీసుకున్నాను",
    "వచ్చింది",
  ],
  "ml-IN": [
    "ദിവസക്കൂലി",
    "മുൻകൂർ",
    "മുഴുവൻ ദിവസം",
    "അര ദിവസം",
    "ഹാജരായില്ല",
    "പണം",
    "രൂപ",
    "ദിവസങ്ങൾ",
    "ദിവസം",
    "വാങ്ങി",
    "കിട്ടി",
  ],
};
export function regionalHints(language) {
  return lexicon[language]?.slice(0, 4);
}
export function regionalField(s) {
  for (const [
    rate,
    advance,
    full,
    half,
    absent,
    payment,
    currency,
    days,
    day,
    ...received
  ] of Object.values(lexicon)) {
    if (s === advance) return "advance";
    if (s === full) return "full";
    if (s === half) return "half";
    if (s === absent) return "absent";
    if (s === payment) return "payment";
    if (received.includes(s)) return "received";
    for (const unit of [currency, days, day]) {
      if (s.endsWith(unit))
        return (
          s.slice(0, -unit.length).trim() +
          (unit === currency ? " rupees" : " days")
        );
    }
  }
  return s;
}
export function regionalEvidence(s) {
  if (!/[\u0b80-\u0d7f]/u.test(s)) return s;
  return s
    .replace(/(₹)\s+/gu, "$1")
    .replace(/(\d+)\s*(?:ರೂಪಾಯಿ|ரூபாய்|రూపాయలు|രൂപ)/gu, "$1 rupees")
    .replace(
      /(\d+) (?:ದಿನಗಳು? ಕೆಲಸ ಮಾಡಿದೆ|ದಿನ ಕೆಲಸ ಮಾಡಿದೆ|நாட்கள் வேலை செய்தேன்|நாள் வேலை செய்தேன்|రోజులు పని చేశాను|రోజులు పనిచేశాను|ദിവസം ജോലി ചെയ്തു|ദിവസങ്ങൾ ജോലി ചെയ്തു)(?=$|[\s.,!?])/gu,
      "$1 days.",
    )
    .replace(
      /(?:ದಿನಗೂಲಿ|ದಿನಕ್ಕೆ|தினக்கூலி|ஒரு நாளைக்கு|రోజు కూలీ|రోజుకు|రోజుకి|ദിവസക്കൂലി|ദിവസം കൂലി) (₹?\d+(?:\.\d+)?(?: rupees)?)(?=$|[\s.,!?])/gu,
      "daily rate $1",
    )
    .replace(
      /(?:ಮುಂಗಡ|முன்பணம்|అడ్వాన్స్|മുൻകൂർ) (₹?\d+(?:\.\d+)?(?: rupees)?)/gu,
      "$1 advance",
    )
    .replace(
      /(₹?\d+(?:\.\d+)?(?: rupees)?)(?: (?:ಮುಂಗಡವಾಗಿ|ಮುಂಗಡ|முன்பணம்|முன்பணமாக|అడ్వాన్స్|മുൻകൂർ|അഡ്വാൻസ്|advance))? (?:ಪಡೆದೆ|ಸಿಕ್ಕಿತು|பெற்றேன்|கிடைத்தது|తీసుకున్నాను|వచ్చింది|വാങ്ങി|കിട്ടി|ലഭിച്ചു)(?=$|[.,!?])/gu,
      "i received $1",
    )
    .replace(/(?:ನನ್ನ|என்|నా|എന്റെ) daily rate/gu, "daily rate")
    .replace(
      /(?:ನನಗೆ|எனக்கு|నాకు|എനിക്ക്|ನಾನು|நான்|నేను|ഞാൻ) i received/gu,
      "i received",
    )
    .replace(/(?:ಮತ್ತು|மற்றும்|మరియు|കൂടാതെ) /gu, "and ")
    .replace(/(daily rate ₹?\d+(?: rupees)?) (?=i received)/gu, "$1. ")
    .replace(
      /(₹?\d+(?: rupees)?) (?:ಗಳಿಸಿದೆ|சம்பாதித்தேன்|సంపాదించాను|നേടി)(?=$|[.,!?])/gu,
      "earned $1",
    )
    .replace(/(?:ನಾನು|நான்|నేను|ഞാൻ) earned/gu, "i earned")
    .replace(/(?:ಇಂದು|இன்று|ఈరోజు|ഇന്ന്) (?:i )?earned/gu, "today i earned");
}
const narrationLabels = {
  "kn-IN": [
    "ಕಾಲ್ಪನಿಕ ಉದಾಹರಣೆ",
    "ದಾಖಲಾದ ಗಳಿಕೆ",
    "ದಾಖಲಾದ ಪಾವತಿ",
    "ಅಂದಾಜು ಬಾಕಿ",
    "ಭಾಗಶಃ ಬಾಕಿ",
    "ದರ ಇಲ್ಲದ ದಿನಗಳು",
    "ಪರಿಶೀಲಿಸಬೇಕಾದ ದಿನಗಳು",
    "ರೂಪಾಯಿ",
    "ಪೈಸೆ",
    "ಋಣಾತ್ಮಕ",
  ],
  "ta-IN": [
    "கற்பனை உதாரணம்",
    "பதிவு செய்த கூலி",
    "பெற்றதாகப் பதிவான தொகை",
    "தோராயமான பாக்கி",
    "பகுதி பாக்கி",
    "கூலி விகிதம் இல்லாத நாட்கள்",
    "சரிபார்க்க வேண்டிய நாட்கள்",
    "ரூபாய்",
    "பைசா",
    "மைனஸ்",
  ],
  "te-IN": [
    "కల్పిత ఉదాహరణ",
    "నమోదైన సంపాదన",
    "నమోదైన చెల్లింపులు",
    "అంచనా బాకీ",
    "పాక్షిక బాకీ",
    "కూలీ రేటు లేని రోజులు",
    "తనిఖీ చేయాల్సిన రోజులు",
    "రూపాయలు",
    "పైసలు",
    "మైనస్",
  ],
  "ml-IN": [
    "സാങ്കൽപ്പിക ഉദാഹരണം",
    "രേഖപ്പെടുത്തിയ വരുമാനം",
    "രേഖപ്പെടുത്തിയ തുക ലഭിച്ചത്",
    "ഏകദേശ ബാക്കി",
    "ഭാഗിക ബാക്കി",
    "കൂലി നിരക്കില്ലാത്ത ദിവസങ്ങൾ",
    "പരിശോധിക്കേണ്ട ദിവസങ്ങൾ",
    "രൂപ",
    "പൈസ",
    "മൈനസ്",
  ],
};
export function regionalNarration({
  language_code,
  earned,
  paid,
  demo,
  excluded,
  issues,
}) {
  const [
    fiction,
    wages,
    receipts,
    balance,
    partial,
    missing,
    check,
    rs,
    paise,
    minus,
  ] = narrationLabels[language_code];
  function cash(n) {
    const x = Math.abs(n);
    return (
      (n < 0 ? minus + " " : "") +
      Math.floor(x / 100) +
      " " +
      rs +
      (x % 100 ? " " + (x % 100) + " " + paise : "")
    );
  }
  return (
    [
      demo && fiction,
      wages + " " + cash(earned),
      receipts + " " + cash(paid),
      (excluded ? partial : balance) + " " + cash(earned - paid),
      excluded && missing + " " + excluded,
      issues && check + " " + issues,
    ]
      .filter(Boolean)
      .join(". ") + "."
  );
}
