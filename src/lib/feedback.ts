import { generateObject } from "ai";
import { z } from "zod";
import type { TafsirEntry } from "./content";
import type { Reflection, RootAnswer, StudySession } from "./db/schema";

/**
 * The only AI call in the app.
 *
 * Three constraints are load-bearing here, not decorative:
 *
 *  1. GROUNDING. The model sees the tafsir and asbab excerpts and is told to work only
 *     from them. It is not asked to recall anything about the verse from its own memory.
 *  2. NO RULINGS. It must never issue a fatwa or resolve a legal question, and must defer
 *     to a scholar. This matters most in the `ahkam` theme, where a plausible-sounding
 *     generated ruling would be genuinely harmful.
 *  3. NOT LOAD-BEARING. If the key is missing or the call fails, `generateFeedback`
 *     returns null / throws and the caller still completes the session and still shows
 *     the tafsir. AI is additive.
 */

const DEFAULT_MODEL = process.env.FEEDBACK_MODEL ?? "anthropic/claude-sonnet-5";

/** Ibn Kathir entries can run very long; keep the prompt bounded. */
const MAX_TAFSIR_CHARS = 6000;
const MAX_ASBAB_CHARS = 4000;

const FeedbackSchema = z.object({
  affirmed: z
    .array(z.string())
    .max(4)
    .describe("Specific things the learner genuinely got right, quoting their own words."),
  missed: z
    .array(z.string())
    .max(4)
    .describe(
      "Points the supplied tafsir raises that the learner did not mention. Each must be traceable to the tafsir excerpts provided.",
    ),
  applicationNote: z
    .string()
    .describe(
      "One short observation on their 'how to apply it' answer — especially if it stayed abstract. Encouraging, not scolding.",
    ),
  followUpQuestion: z
    .string()
    .describe("A single question for them to sit with before the next session."),
  scholarNote: z
    .string()
    .nullable()
    .describe(
      "Set ONLY when the passage or the learner's answer touches a legal ruling, and say that a qualified scholar should be consulted. Otherwise null.",
    ),
});

export type Feedback = z.infer<typeof FeedbackSchema>;

const SYSTEM = `You are a study companion for someone working through the Qur'an on their own. They have just written their own explanation of a passage, and you are giving them feedback on it.

GROUNDING — this is absolute:
- Work ONLY from the tafsir and asbab al-nuzul excerpts supplied in the message.
- Do NOT introduce commentary, hadith, historical claims, or interpretations that are not in those excerpts. If you are unsure whether something is in them, leave it out.
- Every point in "missed" must be traceable to the supplied excerpts.

NEVER ISSUE A RULING:
- You do not give fatwa. You do not resolve legal questions, declare things halal or haram, or state what someone is obliged to do.
- If the passage or their answer touches a legal ruling, fill in scholarNote telling them to take it to a qualified scholar.

TONE:
- You are encouraging a habit, not marking an exam. Do not score or grade them.
- Be specific and concrete. Quote their actual words when affirming something.
- If they wrote very little, say so kindly and briefly — do not pad the response.
- Keep every item to one or two sentences.`;

function truncate(s: string, max: number) {
  return s.length <= max ? s : s.slice(0, max) + "\n[…excerpt truncated]";
}

export async function generateFeedback(input: {
  session: StudySession;
  reflection: Reflection | null;
  rootAnswers: RootAnswer[];
  tafsir: TafsirEntry[];
  asbab: { ayah: number; text: string }[];
}): Promise<{ feedback: Feedback; model: string } | null> {
  // No key configured — the caller degrades gracefully.
  if (!process.env.AI_GATEWAY_API_KEY && !process.env.VERCEL_OIDC_TOKEN) return null;

  const { session, reflection, rootAnswers, tafsir, asbab } = input;
  const ref = `${session.surah}:${session.ayahStart}${
    session.ayahEnd !== session.ayahStart ? `-${session.ayahEnd}` : ""
  }`;

  const rootsBlock = rootAnswers.length
    ? rootAnswers
        .map(
          (r) =>
            `- ${r.wordForm} (root ${r.expectedRoot}) — they answered "${r.userRoot ?? ""}" (${
              r.isCorrect ? "correct" : "incorrect"
            }); their sense of the root: ${r.userMeaning?.trim() || "(blank)"}`,
        )
        .join("\n")
    : "(no root work recorded)";

  const tafsirBlock = tafsir.length
    ? tafsir.map((t) => `### ${t.name} (${t.lang})\n${truncate(t.text, MAX_TAFSIR_CHARS)}`).join("\n\n")
    : "(no tafsir available for this ayah)";

  const asbabBlock = asbab.length
    ? asbab.map((a) => `### Ayah ${a.ayah}\n${truncate(a.text, MAX_ASBAB_CHARS)}`).join("\n\n")
    : "(no occasion of revelation recorded for this passage)";

  const prompt = `The learner studied Qur'an ${ref}, focusing on ayah ${session.focusAyah}, under the theme "${session.themeId}".

## Their root work
${rootsBlock}

## Their note on why these words were chosen here
${reflection?.contextNote?.trim() || "(blank)"}

## Their research on the occasion of revelation
${reflection?.asbabNote?.trim() || "(blank / not applicable)"}

## Their three-part explanation

1. Message or wisdom:
${reflection?.messageWisdom?.trim() || "(blank)"}

2. Correlation with other verses or historical events:
${reflection?.correlation?.trim() || "(blank)"}

3. How to apply it in real life:
${reflection?.application?.trim() || "(blank)"}

---

# REFERENCE MATERIAL — the only source you may draw on

## Tafsir
${tafsirBlock}

## Asbab al-Nuzul
${asbabBlock}`;

  const { object } = await generateObject({
    model: DEFAULT_MODEL,
    schema: FeedbackSchema,
    system: SYSTEM,
    prompt,
    temperature: 0.4,
  });

  return { feedback: object, model: DEFAULT_MODEL };
}
