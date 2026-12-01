import http from 'http';
import app from './app';
import { connectDB, disconnectDB } from './config/db';
import { env } from './config/env';

let server: http.Server | null = null;

async function start(): Promise<void> {
  await connectDB();
  console.log('[CustomsIQ] Connected to MongoDB');

  server = app.listen(env.PORT, () => {
    console.log(
      `[CustomsIQ] API listening on http://localhost:${env.PORT} (provider=${env.LLM_PROVIDER})`
    );
  });
}

async function shutdown(signal: string): Promise<void> {
  console.log(`[CustomsIQ] Received ${signal}, shutting down gracefully...`);
  if (server) {
    await new Promise<void>((resolve) => {
      server!.close(() => resolve());
    });
  }
  await disconnectDB();
  process.exit(0);
}

process.on('SIGINT', () => {
  void shutdown('SIGINT');
});
process.on('SIGTERM', () => {
  void shutdown('SIGTERM');
});

start().catch((err: unknown) => {
  console.error(
    '[CustomsIQ] Failed to start server:',
    err instanceof Error ? err.message : err
  );
  process.exit(1);
});
