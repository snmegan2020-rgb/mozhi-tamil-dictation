export type DictationMode = "tamil" | "auto" | "en_to_ta" | "browser_tamil";

export type StudioTab = "dictation" | "transcribe" | "converter" | "scriptpad";

export type TamilFontStyle = "sans" | "serif";

export interface TranscriptDocument {
  id: string;
  title: string;
  tamilText: string;
  romanization?: string;
  englishMeaning?: string;
  mode: DictationMode | "audio_file" | "converter";
  updatedAt: number;
  createdAt: number;
}

// Use the function form when the new value depends on the current document, so
// updates queued before the next render build on each other.
export type DocumentPatch =
  | Partial<TranscriptDocument>
  | ((doc: TranscriptDocument) => Partial<TranscriptDocument>);

export interface AudioSegment {
  tamil: string;
  phonetic: string;
  english: string;
}

export interface AudioTranscriptionResult {
  rawTranscript: string;
  tamilText: string;
  romanization: string;
  englishMeaning: string;
  segments: AudioSegment[];
}

export interface TamilConversionResult {
  tamilText: string;
  romanization: string;
  englishMeaning: string;
  notes: string;
}
