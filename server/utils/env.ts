/** Secret Worker, atau .env saat di komputer sendiri. Bisa dipakai di luar request, misalnya di cron. */
export function readEnv(name: string): string | undefined {
  const workerEnv = (globalThis as { __env__?: Record<string, unknown> }).__env__
  const value = workerEnv?.[name] || process.env[name]
  return typeof value === 'string' ? value : undefined
}
