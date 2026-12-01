#!/usr/bin/env node
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { webcrypto } from 'node:crypto';
import { execFileSync } from 'node:child_process';

const PBKDF2_ITERATIONS = 100000;

function toHex(buffer) {
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

async function hashPassword(password) {
  const salt = webcrypto.getRandomValues(new Uint8Array(16));
  const keyMaterial = await webcrypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(password),
    'PBKDF2',
    false,
    ['deriveBits']
  );
  const bits = await webcrypto.subtle.deriveBits(
    { name: 'PBKDF2', salt, iterations: PBKDF2_ITERATIONS, hash: 'SHA-256' },
    keyMaterial,
    256
  );
  return `pbkdf2_sha256$${PBKDF2_ITERATIONS}$${toHex(salt)}$${toHex(bits)}`;
}

function escapeSql(str) {
  return String(str).replace(/'/g, "''");
}

async function main() {
  const rl = createInterface({ input, output });
  try {
    const email = (await rl.question('Admin email: ')).trim().toLowerCase();
    const username = (await rl.question('Admin username: ')).trim();
    const displayName = (await rl.question('Display name: ')).trim();
    const password = await rl.question('Password (min 10 chars): ');
    const target = (await rl.question('Target D1 database (local/remote) [local]: ')).trim() || 'local';

    if (!email || !username || !displayName || password.length < 10) {
      console.error('Error: All fields are required and password must be at least 10 characters.');
      process.exit(1);
    }

    const id = `adm_${webcrypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
    const hash = await hashPassword(password);
    const sql = `INSERT INTO admins (id, email, username, display_name, bio, password_hash) VALUES ('${escapeSql(id)}', '${escapeSql(email)}', '${escapeSql(username)}', '${escapeSql(displayName)}', 'Documenting discoveries in software engineering, AI, and technology.', '${escapeSql(hash)}');`;

    const flag = target === 'remote' ? '--remote' : '--local';
    console.log(`\nCreating admin in ${target} D1 database...`);
    execFileSync(
      process.platform === 'win32' ? 'npx.cmd' : 'npx',
      ['wrangler', 'd1', 'execute', 'scroll_to_learn_db', flag, '--command', sql],
      { stdio: 'inherit' }
    );
    console.log('\nAdmin account created successfully.');
  } finally {
    rl.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
