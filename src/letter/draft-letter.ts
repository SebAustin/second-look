import Anthropic from "@anthropic-ai/sdk";
import { letterProblems, templateLetter, type LetterRequest } from "./letter";

/**
 * Words the Dispute Letter. The model only rewords a letter built from the Findings;
 * a draft that fails the letter checks is discarded in favour of the template (ADR 0001).
 */

const MODEL = process.env.LETTER_MODEL ?? "claude-opus-5-5";
const MAX_OUTPUT_TOKENS = 16_000;

const SYSTEM = `You edit dispute letters that patients send to a medical provider's billing department. You are given a complete, factually correct letter inside <letter> tags. Rewrite it so it reads as a clear, firm and courteous letter from an ordinary person.

Keep exactly:
- every numbered item, in the same sections and order, with its facts unchanged;
- every dollar amount, code and date, character for character;
- the bracketed placeholders such as [Your name], left unfilled;
- the distinction between billing errors (the patient asks for correction or documentation) and prices far above the Medicare rate (the patient asks for a reduction and does not call them errors);
- the statement that the requests rest on Medicare rules which a private insurer may not follow.

Do not add anything the letter does not already say: no new claims, amounts, deadlines, statutes, or references to regulators. Do not accuse the provider of wrongdoing or mention legal action. The patient decides what to send; write nothing that implies the letter has been sent.

Return only the letter as plain text with blank lines between paragraphs. No markdown, no commentary.`;

export type DraftedLetter = Readonly<{
  letter: string;
  /** "model" when the model's wording passed every check; "template" when the fixed wording was used instead. */
  wording: "model" | "template";
}>;

const modelWording = async (template: string): Promise<string | undefined> => {
  const client = new Anthropic();
  const response = await client.messages.create({
    model: MODEL,
    max_tokens: MAX_OUTPUT_TOKENS,
    system: SYSTEM,
    output_config: { effort: "low" },
    messages: [{ role: "user", content: `<letter>\n${template}\n</letter>` }],
  });
  if (response.stop_reason !== "end_turn") return undefined;
  return response.content
    .flatMap((block) => (block.type === "text" ? [block.text] : []))
    .join("")
    .trim();
};

export async function draftLetter(request: LetterRequest): Promise<DraftedLetter> {
  const template = templateLetter(request);
  try {
    const letter = await modelWording(template);
    if (letter !== undefined) {
      const problems = letterProblems(letter, request);
      if (problems.length === 0) return { letter, wording: "model" };
      console.warn("[letter] model draft rejected", problems);
    }
  } catch (error) {
    if (!(error instanceof Anthropic.APIError)) throw error;
    console.error("[letter] model unavailable, using the template", error.status, error.message);
  }
  return { letter: template, wording: "template" };
}
