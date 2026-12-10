import { createApp } from './app.js';
import { env } from './config/env.js';

const app = createApp();

app.listen(env.PORT, () => {
  console.log(
    `[lamplit-api] Listening on http://localhost:${env.PORT} (mode: ${env.isSupabaseEnabled ? 'supabase' : 'mock'})`
  );
});
