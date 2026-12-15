// Reconnect only before any SQL has run. In particular, never replay a charge or OTP.
export function transientDatabaseError(error: unknown): boolean {
  const cause = (error as { cause?: unknown })?.cause ?? error;
  const { code, message } = (cause ?? {}) as { code?: string; message?: string };
  return /^(?:08...|57P0[123]|ECONNRESET|ECONNREFUSED|EPIPE|ETIMEDOUT|EAI_AGAIN|ENETUNREACH)$/.test(code ?? "")
    || /connection (?:terminated|closed|ended)|socket hang up|client network socket disconnected|database system is (?:starting|shutting)/i.test(message ?? "");
}

export async function withConnectionRetry<T>(
  acquire: () => Promise<T>,
  wait = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms)),
): Promise<T> {
  const start = Date.now();
  for (const delay of [200, 600, 1400]) {
    try {
      return await acquire();
    } catch (error) {
      if (!transientDatabaseError(error) || Date.now() - start > 5000) throw error;
      await wait(delay + Math.floor(Math.random() * 90));
    }
  }
  return acquire();
}
