import {
  TranslateClient,
  TranslateTextCommand,
} from "@aws-sdk/client-translate";
import { getAwsClientOptions } from "./config";

const MAX_TRANSLATE_BYTES = 8500;

function splitTextByByteLimit(text: string, maxBytes: number): string[] {
  const encoder = new TextEncoder();
  if (encoder.encode(text).length <= maxBytes) {
    return [text];
  }

  const lines = text.split(/\r?\n/);
  const chunks: string[] = [];
  let current = "";

  for (const line of lines) {
    const candidate = current ? `${current}\n${line}` : line;
    if (encoder.encode(candidate).length <= maxBytes) {
      current = candidate;
    } else {
      if (current) chunks.push(current);
      if (encoder.encode(line).length <= maxBytes) {
        current = line;
      } else {
        // Fallback: split oversized single line by sentences/spaces
        const words = line.split(" ");
        let piece = "";
        for (const word of words) {
          const next = piece ? `${piece} ${word}` : word;
          if (encoder.encode(next).length <= maxBytes) {
            piece = next;
          } else {
            if (piece) chunks.push(piece);
            piece = word;
          }
        }
        current = piece;
      }
    }
  }

  if (current) chunks.push(current);
  return chunks;
}

export async function translateSpanishToEnglish(text: string): Promise<string> {
  if (!text.trim()) return "";

  const client = new TranslateClient(getAwsClientOptions());
  const chunks = splitTextByByteLimit(text, MAX_TRANSLATE_BYTES);

  const translatedChunks: string[] = [];
  for (const chunk of chunks) {
    const command = new TranslateTextCommand({
      Text: chunk,
      SourceLanguageCode: "es",
      TargetLanguageCode: "en",
    });
    const response = await client.send(command);
    translatedChunks.push(response.TranslatedText ?? chunk);
  }

  return translatedChunks.join("\n");
}
