const fs = require('fs');
const path = require('path');
const { createClient } = require('@supabase/supabase-js');

function loadEnvFiles() {
  for (const file of ['.env.local', '.env']) {
    const fullPath = path.resolve(process.cwd(), file);
    if (!fs.existsSync(fullPath)) continue;

    for (const line of fs.readFileSync(fullPath, 'utf8').split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '');
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

loadEnvFiles();

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  process.env.EXPO_PUBLIC_SUPABASE_URL ||
  process.env.SUPABASE_URL;

const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.SUPABASE_ANON_KEY;

const SUPABASE_SERVICE_KEY =
  process.env.SUPABASE_SERVICE_ROLE_KEY ||
  process.env.SUPABASE_SECRET_KEY;

const REQUIRED_ENVS = [
  { label: 'Supabase URL', value: SUPABASE_URL, critical: true },
  { label: 'Supabase Public/Anon Key', value: SUPABASE_ANON_KEY, critical: true },
  { label: 'Supabase Service/Secret Key', value: SUPABASE_SERVICE_KEY, critical: false },
  { label: 'Stripe Secret Key', value: process.env.STRIPE_SECRET_KEY, critical: false },
  { label: 'Stripe Webhook Secret', value: process.env.STRIPE_WEBHOOK_SECRET, critical: false },
];

const EXPECTED_TABLES = ['films', 'profiles', 'user_votes', 'film_votes'];

async function main() {
  console.log('\n=== STEP A: ENVIRONMENT VARIABLES ===');
  let failed = false;

  for (const env of REQUIRED_ENVS) {
    if (env.value) {
      console.log(`[PASS] ${env.label}: ${env.value.slice(0, 8)}...${env.value.slice(-4)}`);
    } else if (env.critical) {
      console.error(`[FAIL] ${env.label}: MISSING`);
      failed = true;
    } else {
      console.warn(`[WARN] ${env.label}: Not found in local env`);
    }
  }

  if (failed) {
    console.error('\nStopping early because a critical Supabase variable is missing.');
    process.exit(1);
  }

  const key = SUPABASE_SERVICE_KEY || SUPABASE_ANON_KEY;
  const supabase = createClient(SUPABASE_URL, key, { auth: { persistSession: false } });

  console.log('\n=== STEP B: SUPABASE TABLES ===');
  for (const table of EXPECTED_TABLES) {
    const { count, error } = await supabase
      .from(table)
      .select('*', { count: 'exact', head: true });

    if (error) {
      console.error(`[FAIL] ${table}: ${error.message}`);
      failed = true;
    } else {
      console.log(`[PASS] ${table}: ${count ?? 0} row(s)`);
    }
  }

  console.log('\n=== STEP C: LAUNCH DROPS & STORAGE ===');
  const { data: drops, error: dropsError } = await supabase
    .from('films')
    .select('title, video_url');

  if (dropsError) {
    console.error(`[FAIL] films query: ${dropsError.message}`);
    failed = true;
  } else {
    const titles = (drops || []).map((d) => (d.title || '').toLowerCase());
    console.log(
      titles.some((t) => t.includes('aged into power'))
        ? '[PASS] Found "Aged into Power"'
        : '[WARN] "Aged into Power" not found in films'
    );
    console.log(
      titles.some((t) => t.includes('the vault'))
        ? '[PASS] Found "The Vault"'
        : '[WARN] "The Vault" not found in films'
    );
  }

  const { data: files, error: storageError } = await supabase.storage
    .from('film-videos')
    .list('uploads', { limit: 1 });

  if (!storageError) {
    console.log(
      `[PASS] Storage bucket "film-videos" is accessible (${files?.length ?? 0} sample item(s) checked)`
    );
  } else {
    console.error(`[FAIL] Storage bucket "film-videos" check failed: ${storageError.message}`);
    failed = true;
  }

  console.log('\n=== RESULT ===');
  if (failed) {
    console.error('One or more critical checks failed.');
    process.exit(1);
  }
  console.log('All critical checks passed.');
}

main().catch((err) => {
  console.error('Error running audit:', err);
  process.exit(1);
});
