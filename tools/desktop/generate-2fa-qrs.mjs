import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..', '..');
const require = createRequire(import.meta.url);
const { Client } = require(path.join(repoRoot, 'services/identity-service/node_modules/pg'));

function loadEnv() {
  const envPath = path.join(repoRoot, '.env');
  if (!fs.existsSync(envPath)) {
    throw new Error('.env file not found in repository root.');
  }
  const raw = fs.readFileSync(envPath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq === -1) continue;
    const key = trimmed.slice(0, eq).trim();
    let val = trimmed.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

function parseMasterKey(raw) {
  if (!raw) throw new Error('PLATFORM_MASTER_KEY is missing in .env.');
  if (/^[0-9a-fA-F]{64}$/.test(raw)) return Buffer.from(raw, 'hex');
  const decoded = Buffer.from(raw, 'base64');
  if (decoded.length === 32) return decoded;
  throw new Error('PLATFORM_MASTER_KEY must be a 32-byte hex or base64 key.');
}

function decryptTotpSecret(input, key) {
  const buf = Buffer.isBuffer(input) ? input : Buffer.from(input);
  if (buf.length < 28) throw new Error('Invalid encrypted TOTP secret buffer.');
  const decipher = crypto.createDecipheriv('aes-256-gcm', key, buf.subarray(0, 12));
  decipher.setAuthTag(buf.subarray(12, 28));
  return decipher.update(buf.subarray(28)) + decipher.final('utf8');
}

function findPython() {
  const candidates = [
    path.join(repoRoot, '.venv', 'Scripts', 'python.exe'),
    path.join(repoRoot, '.venv-desktop', 'Scripts', 'python.exe'),
    'python',
    'py',
  ];
  for (const exe of candidates) {
    if (exe.includes(path.sep) && !fs.existsSync(exe)) continue;
    const check = spawnSync(exe, ['-c', 'import segno'], { stdio: 'ignore' });
    if (check.status === 0) return exe;
  }
  throw new Error(
    'Python with "segno" is required. Run: .\\.venv\\Scripts\\python.exe -m pip install segno',
  );
}

function parseUserArg(argv) {
  const idx = argv.indexOf('--user');
  if (idx !== -1 && argv[idx + 1]) return argv[idx + 1].trim();
  return null;
}

const PY_RENDER = `
import html, json, os, sys
import segno

payload = json.loads(sys.stdin.read())
out_dir = payload["outDir"]
entries = payload["entries"]
os.makedirs(out_dir, exist_ok=True)

cards = []
for entry in entries:
    username = entry["username"]
    roles = ", ".join(entry["roles"]) if entry["roles"] else "No roles"
    status = "2FA Enabled" if entry["totpEnabled"] else "Secret Configured (Pending Enable)"
    safe_name = "".join(c if c.isalnum() or c in "-_." else "_" for c in username)
    png_name = f"{safe_name}.png"
    svg_name = f"{safe_name}.svg"
    qr = segno.make(entry["otpauth"], error="m")
    qr.save(os.path.join(out_dir, png_name), scale=10, border=4, dark="#0f1720", light="#ffffff")
    qr.save(os.path.join(out_dir, svg_name), scale=6, border=4, dark="#0f1720", light="#ffffff")
    cards.append(
        f'<div class="card">'
        f'<h2>{html.escape(username)}</h2>'
        f'<p class="meta"><strong>Role:</strong> {html.escape(roles)}</p>'
        f'<p class="badge">{html.escape(status)}</p>'
        f'<div class="qr"><img src="{html.escape(png_name)}" alt="2FA QR for {html.escape(username)}" /></div>'
        f'<p class="links"><a href="{html.escape(png_name)}">PNG</a> · <a href="{html.escape(svg_name)}">SVG</a></p>'
        f'</div>'
    )

doc = f"""<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>Galatura 2FA QR Codes</title>
  <style>
    body {{ font-family: "Segoe UI", system-ui, sans-serif; background: #0f1720; color: #e6edf3; margin: 0; padding: 28px; }}
    h1 {{ margin: 0 0 6px; font-size: 24px; }}
    .sub {{ color: #8aa0b2; margin: 0 0 18px; }}
    .warn {{ background: rgba(217, 164, 65, 0.14); border: 1px solid #d9a441; color: #f3d28e; border-radius: 8px; padding: 12px 14px; margin-bottom: 24px; }}
    .grid {{ display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 18px; }}
    .card {{ background: #16212b; border: 1px solid #2a3b49; border-radius: 12px; padding: 18px; text-align: center; }}
    .card h2 {{ margin: 0 0 8px; font-size: 16px; word-break: break-all; }}
    .meta {{ margin: 0 0 8px; color: #8aa0b2; font-size: 13px; }}
    .badge {{ display: inline-block; margin: 0 0 12px; padding: 3px 10px; border-radius: 999px; font-size: 12px; background: rgba(47, 158, 110, 0.18); color: #9be8c2; border: 1px solid #2f9e6e; }}
    .qr {{ background: #fff; border-radius: 8px; padding: 8px; display: inline-block; }}
    .qr img {{ width: 220px; height: 220px; display: block; }}
    .links {{ margin: 12px 0 0; font-size: 13px; color: #8aa0b2; }}
    .links a {{ color: #37b57f; text-decoration: none; }}
    .links a:hover {{ text-decoration: underline; }}
  </style>
</head>
<body>
  <h1>Galatura 2FA Enrollment QR Codes</h1>
  <p class="sub">Open Google Authenticator, Microsoft Authenticator, or Authy and scan the QR code for each user.</p>
  <div class="warn"><strong>Security notice:</strong> These QR codes contain live 2FA secrets. Keep this <code>QRs/</code> folder private and delete it after users finish enrolling.</div>
  <div class="grid">{"".join(cards)}</div>
</body>
</html>
"""
with open(os.path.join(out_dir, "index.html"), "w", encoding="utf-8") as fh:
    fh.write(doc)
print(f"Generated {len(entries)} QR code(s) in {out_dir}")
`;

async function main() {
  loadEnv();
  const targetUser = parseUserArg(process.argv.slice(2));
  const masterKey = parseMasterKey(process.env.PLATFORM_MASTER_KEY);
  const pythonExe = findPython();
  const outDir = path.join(repoRoot, 'QRs');

  const client = new Client({
    connectionString: process.env.DIRECT_URL || process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: false },
  });
  await client.connect();

  let entries = [];
  try {
    const params = [];
    let where = 'WHERE u.deleted_at IS NULL AND u.totp_secret_enc IS NOT NULL';
    if (targetUser) {
      params.push(targetUser);
      where += ` AND u.username = $${params.length}`;
    }
    const res = await client.query(
      `SELECT u.username, u.totp_enabled, u.totp_secret_enc,
              COALESCE(array_agg(r.code ORDER BY r.code) FILTER (WHERE r.code IS NOT NULL), '{}') AS roles
       FROM identity.users u
       LEFT JOIN identity.user_roles ur ON ur.user_id = u.id
       LEFT JOIN identity.roles r ON r.id = ur.role_id
       ${where}
       GROUP BY u.id, u.username, u.totp_enabled, u.totp_secret_enc
       ORDER BY u.username`,
      params,
    );

    for (const row of res.rows) {
      const secret = decryptTotpSecret(row.totp_secret_enc, masterKey);
      const label = encodeURIComponent(`Galatura:${row.username}`);
      const otpauth =
        `otpauth://totp/${label}?secret=${encodeURIComponent(secret)}` +
        `&issuer=Galatura&algorithm=SHA1&digits=6&period=30`;
      entries.push({
        username: row.username,
        roles: row.roles,
        totpEnabled: Boolean(row.totp_enabled),
        otpauth,
      });
    }
  } finally {
    await client.end();
  }

  if (entries.length === 0) {
    console.log('No matching users with a configured 2FA secret were found.');
    return;
  }

  const run = spawnSync(pythonExe, ['-c', PY_RENDER], {
    input: JSON.stringify({ outDir, entries }),
    encoding: 'utf8',
  });
  if (run.status !== 0) {
    console.error(run.stderr || run.stdout);
    process.exit(run.status || 1);
  }
  console.log(run.stdout.trim());
  console.log(`Users exported: ${entries.map((e) => e.username).join(', ')}`);
  console.log(`Open ${path.join(outDir, 'index.html')} in your browser to scan them.`);
}

main().catch((err) => {
  console.error('ERROR:', err.message);
  process.exit(1);
});
