import { z } from "zod/v4";

// Keep this contract closed. Speech, transcripts and inferred voice settings
// must never be written to account practice memory.
const score = z.number().int().min(-4).max(4);
const enabled = z.object({
  learn: z.literal(true),
  fluency: score,
  evidence: score,
  past: score.min(0),
  agreement: score.min(0),
  turns: z.number().int().min(0).max(119),
  review: z.array(z.number().int().min(0).max(999)).max(6),
  moves: z.array(score).length(4),
}).strict();
export const PracticeStats = z.union([enabled, z.object({ learn: z.literal(false) }).strict()]);
export const PracticeWrite = z.object({
  accountId: z.number().int().positive(),
  revision: z.number().int().min(0).max(2147483646),
  reset: z.boolean(),
  stats: PracticeStats,
}).strict();

export const setupPractice = `CREATE TABLE IF NOT EXISTS practice_memory (
  user_id integer PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  revision integer NOT NULL,
  reset_revision integer NOT NULL,
  stats jsonb NOT NULL
)`;

const columns = 'revision, reset_revision AS "resetRevision", stats';
export const readPracticeSql = `SELECT ${columns} FROM practice_memory WHERE user_id = $1`;

// Compare and swap, including the first write. A stale tab cannot overwrite
// another device's reset, opt-out or new practice results.
export function writePracticeSql(input: z.infer<typeof PracticeWrite>, accountId: number) {
  const revision = input.revision + 1;
  const cleared = input.reset || !input.stats.learn ? revision : 0;
  const values = [accountId, revision, cleared, JSON.stringify(input.stats)];
  const text = input.revision === 0
    ? `INSERT INTO practice_memory (user_id, revision, reset_revision, stats)
        VALUES ($1, $2, $3, $4::jsonb) ON CONFLICT (user_id) DO NOTHING RETURNING ${columns}`
    : `UPDATE practice_memory SET revision = $2::int, reset_revision = GREATEST(reset_revision, $3::int), stats = $4::jsonb
        WHERE user_id = $1 AND revision = $2::int - 1 RETURNING ${columns}`;
  return { text, values };
}
