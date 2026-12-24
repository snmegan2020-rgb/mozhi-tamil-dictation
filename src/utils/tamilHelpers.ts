export interface TextMetrics {
  words: number;
  graphemes: number;
  characters: number;
  readMinutes: number;
}

export function computeTamilMetrics(text: string): TextMetrics {
  const trimmed = text.trim();
  if (!trimmed) {
    return { words: 0, graphemes: 0, characters: 0, readMinutes: 0 };
  }

  const words = trimmed.split(/\s+/).filter(Boolean).length;
  let graphemes = trimmed.length;

  try {
    if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
      const segmenter = new Intl.Segmenter("ta", { granularity: "grapheme" });
      graphemes = Array.from(segmenter.segment(trimmed)).length;
    }
  } catch {
    graphemes = trimmed.length;
  }

  const readMinutes = Math.max(1, Math.ceil(words / 130));
  return {
    words,
    graphemes,
    characters: trimmed.length,
    readMinutes,
  };
}

export function formatDuration(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export function formatRelativeDate(timestamp: number): string {
  const date = new Date(timestamp);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function downloadTextFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

// Complete Tamil Script Matrix Data (247 letters + Grantha)
export const TAMIL_VOWELS = [
  { char: "அ", phonetic: "a", name: "அகரம்" },
  { char: "ஆ", phonetic: "ā", name: "ஆகாரம்" },
  { char: "இ", phonetic: "i", name: "இகரம்" },
  { char: "ஈ", phonetic: "ī", name: "ஈகாரம்" },
  { char: "உ", phonetic: "u", name: "உகரம்" },
  { char: "ஊ", phonetic: "ū", name: "ஊகாரம்" },
  { char: "எ", phonetic: "e", name: "எகரம்" },
  { char: "ஏ", phonetic: "ē", name: "ஏகாரம்" },
  { char: "ஐ", phonetic: "ai", name: "ஐகாரம்" },
  { char: "ஒ", phonetic: "o", name: "ஒகரம்" },
  { char: "ஓ", phonetic: "ō", name: "ஓகாரம்" },
  { char: "ஔ", phonetic: "au", name: "ஔகாரம்" },
];

export const TAMIL_AYUTHAM = { char: "ஃ", phonetic: "akh", name: "ஆய்த எழுத்து" };

export const TAMIL_VOWEL_SIGNS = [
  { sign: "", phonetic: "a" },
  { sign: "ா", phonetic: "ā" },
  { sign: "ி", phonetic: "i" },
  { sign: "ீ", phonetic: "ī" },
  { sign: "ு", phonetic: "u" },
  { sign: "ூ", phonetic: "ū" },
  { sign: "ெ", phonetic: "e" },
  { sign: "ே", phonetic: "ē" },
  { sign: "ை", phonetic: "ai" },
  { sign: "ொ", phonetic: "o" },
  { sign: "ோ", phonetic: "ō" },
  { sign: "ௌ", phonetic: "au" },
];

export const TAMIL_CONSONANT_BASES = [
  { base: "க", mei: "க்", phonetic: "k", group: "Vallinam" },
  { base: "ங", mei: "ங்", phonetic: "ṅ", group: "Mellinam" },
  { base: "ச", mei: "ச்", phonetic: "c", group: "Vallinam" },
  { base: "ஞ", mei: "ஞ்", phonetic: "ñ", group: "Mellinam" },
  { base: "ட", mei: "ட்", phonetic: "ṭ", group: "Vallinam" },
  { base: "ண", mei: "ண்", phonetic: "ṇ", group: "Mellinam" },
  { base: "த", mei: "த்", phonetic: "t", group: "Vallinam" },
  { base: "ந", mei: "ந்", phonetic: "n", group: "Mellinam" },
  { base: "ப", mei: "ப்", phonetic: "p", group: "Vallinam" },
  { base: "ம", mei: "ம்", phonetic: "m", group: "Mellinam" },
  { base: "ய", mei: "ய்", phonetic: "y", group: "Idaiyinam" },
  { base: "ர", mei: "ர்", phonetic: "r", group: "Idaiyinam" },
  { base: "ல", mei: "ல்", phonetic: "l", group: "Idaiyinam" },
  { base: "வ", mei: "வ்", phonetic: "v", group: "Idaiyinam" },
  { base: "ழ", mei: "ழ்", phonetic: "ḻ", group: "Idaiyinam" },
  { base: "ள", mei: "ள்", phonetic: "ḷ", group: "Idaiyinam" },
  { base: "ற", mei: "ற்", phonetic: "ṟ", group: "Vallinam" },
  { base: "ன", mei: "ன்", phonetic: "ṉ", group: "Mellinam" },
];

export const TAMIL_GRANTHA = [
  { char: "ஜ", phonetic: "ja" },
  { char: "ஷ", phonetic: "ṣa" },
  { char: "ஸ", phonetic: "sa" },
  { char: "ஹ", phonetic: "ha" },
  { char: "க்ஷ", phonetic: "kṣa" },
  { char: "ஸ்ரீ", phonetic: "śrī" },
];

export const TAMIL_PUNCTUATION_SNIPPETS = [
  { label: "வணக்கம்", meaning: "Hello / Greetings" },
  { label: "நன்றி", meaning: "Thank you" },
  { label: "தயவுசெய்து", meaning: "Please" },
  { label: "வாழ்த்துகள்", meaning: "Congratulations / Best wishes" },
  { label: "அன்புடன்,", meaning: "With love / Warm regards," },
  { label: "இப்படிக்கு,", meaning: "Yours sincerely," },
];
