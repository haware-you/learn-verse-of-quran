import Link from "next/link";
import { notFound } from "next/navigation";
import { Star } from "lucide-react";
import { getCurrentUserId } from "@/lib/auth";
import { getPool } from "@/lib/play/guess";
import { getResult, getRound, viewStep } from "@/lib/play/queries";
import { GuessRound } from "@/components/play/guess-round";
import { StartButton } from "@/components/play/start-button";
import { startGuess } from "../actions";

export const dynamic = "force-dynamic";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export default async function RoundPage({ params }: { params: Promise<{ roundId: string }> }) {
  const { roundId } = await params;
  if (!UUID.test(roundId)) notFound();
  const userId = await getCurrentUserId();
  const found = await getRound(userId, roundId);
  if (!found) notFound();

  const result = await getResult(userId, found.round, found.answers);
  if (result) return <Result result={result} />;

  // Only this view goes to the browser. `round.items` holds the answers and stays here.
  const question = viewStep(await getPool(), found.round, found.answers);
  if (!question) notFound();
  const earned = found.answers.reduce((sum, a) => sum + a.points, 0);
  return (
    <GuessRound
      key={question.position}
      roundId={roundId}
      initialQuestion={question}
      initialPoints={earned}
    />
  );
}

function Result({ result }: { result: NonNullable<Awaited<ReturnType<typeof getResult>>> }) {
  const { stars, level } = result;
  return (
    <div className="space-y-8">
      <section className="play-field space-y-4 text-center">
        <div className="flex justify-center gap-3" role="img" aria-label={`${stars} dari 3 bintang`}>
          {[1, 2, 3].map((n) => (
            <Star
              key={n}
              className="play-pop h-14 w-14"
              strokeWidth={1.5}
              fill={n <= stars ? "currentColor" : "none"}
              style={{ animationDelay: `${n * 140}ms`, opacity: n <= stars ? undefined : 0.5 }}
              aria-hidden="true"
            />
          ))}
        </div>
        <h1>{result.leveledUp ? `Naik ke level ${level.level}` : "Putaran selesai"}</h1>
        <p className="text-lg font-bold">+{result.points} poin</p>
        <div className="play-bar" aria-hidden="true">
          <span style={{ width: `${(100 * level.into) / level.size}%` }} />
        </div>
        <p className="text-sm">
          Level {level.level}. {level.toNext} poin lagi ke level {level.level + 1}.
        </p>
      </section>

      <dl className="grid grid-cols-3 gap-2 text-center">
        {[
          ["Benar", `${result.correct}/${result.total}`],
          ["Kombo", String(result.bestCombo)],
          ["Petunjuk", String(result.hintsUsed)],
        ].map(([label, value]) => (
          <div key={label} className="play-panel flex flex-col-reverse">
            <dt className="muted text-sm">{label}</dt>
            <dd className="text-2xl font-bold">{value}</dd>
          </div>
        ))}
      </dl>

      {result.missed.length > 0 ? (
        <section aria-labelledby="missed">
          <h2 id="missed">Baca sekali lagi</h2>
          <p className="muted mt-1 text-sm">Soal ini kembali besok.</p>
          <ul className="mt-3 space-y-3">
            {result.missed.map((m) => (
              <li key={m.reference + (m.nextArabic ?? "")} className="play-panel">
                <p className="text-sm font-bold">{m.reference}</p>
                <p className="arabic-sm mt-2 text-2xl" lang="ar">
                  {m.arabic}
                </p>
                <p className="muted mt-2 text-sm">{m.translation}</p>
                {m.nextArabic ? (
                  <>
                    <p className="mt-3 text-sm font-bold">Lanjutannya</p>
                    <p className="arabic-sm mt-1 text-2xl" lang="ar">
                      {m.nextArabic}
                    </p>
                  </>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <div className="space-y-3">
        <form action={startGuess}>
          <StartButton>Main lagi</StartButton>
        </form>
        <Link href="/play" className="play-quiet w-full justify-center">
          Selesai
        </Link>
      </div>
    </div>
  );
}
