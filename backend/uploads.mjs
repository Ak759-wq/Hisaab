const signatures = {
  "audio/webm": "1a45dfa3",
  "audio/ogg": "4f676753",
  "audio/wav": "52494646",
  "audio/mp4": "66747970",
  "image/png": "89504e470d0a1a0a",
  "image/jpeg": "ffd8ff",
  "application/pdf": "255044462d",
};
export async function validateUpload(file, type) {
  const head = Buffer.from(await file.slice(0, 16).arrayBuffer());
  const start = type === "audio/mp4" ? 4 : 0;
  if (!head.subarray(start).toString("hex").startsWith(signatures[type]))
    return false;
  if (type === "audio/wav" && head.toString("ascii", 8, 12) !== "WAVE")
    return false;
  if (type === "application/pdf") {
    try {
      const { PDFDocument } = await import("pdf-lib");
      const pdf = await PDFDocument.load(await file.arrayBuffer(), {
        throwOnInvalidObject: true,
        updateMetadata: false,
      });
      return pdf.getPageCount() === 1;
    } catch {
      return false;
    }
  }
  return true;
}
