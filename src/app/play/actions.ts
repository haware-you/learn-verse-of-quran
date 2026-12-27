"use server";

import { redirect } from "next/navigation";
import { getCurrentUserId } from "@/lib/auth";
import { answerStep, hintStep, startGuessRound, type AnswerResult } from "@/lib/play/queries";

/**
 * Same reveal discipline as app/actions.ts: which option is right leaves the server only
 * after an answer has been saved.
 *
 * `answerGuess` deliberately does not revalidate. That would re-render the round page under
 * the reader and replace the feedback for their last answer with the result screen.
 */

export async function startGuess() {
  const roundId = await startGuessRound(await getCurrentUserId());
  redirect(`/play/${roundId}`);
}

export async function answerGuess(
  roundId: string,
  at: { itemIndex: number; attempt: number },
  choice: number,
): Promise<AnswerResult | null> {
  return answerStep(await getCurrentUserId(), roundId, at, choice);
}

export async function hintGuess(roundId: string, itemIndex: number): Promise<number[] | null> {
  return hintStep(await getCurrentUserId(), roundId, itemIndex);
}
