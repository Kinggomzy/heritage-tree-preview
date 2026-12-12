import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const root = fileURLToPath(new URL('../', import.meta.url));
const envPath = join(root, '.env');
const env = readFileSync(envPath, 'utf8');
const setting = (key) =>
  env
    .match(new RegExp(`^${key}=(.*)$`, 'm'))?.[1]
    .trim()
    .replace(/^['"]|['"]$/g, '');
if (setting('NODE_ENV') === 'production')
  throw new Error('This bootstrap is only for the local development stack.');
const configured = (value) => Boolean(value && !value.startsWith('replace-'));
if (
  configured(setting('GRAMPS_SERVICE_USERNAME')) &&
  configured(setting('GRAMPS_SERVICE_PASSWORD'))
) {
  console.log('Local provisioning credentials are already configured.');
  process.exit(0);
}
const username = `platform_provisioner_${randomUUID().slice(0, 8)}`;
const password = randomBytes(36).toString('base64url');
const program = `
import json,os,pathlib,sys
value=json.load(sys.stdin)
for proc in pathlib.Path('/proc').iterdir():
 if not proc.name.isdigit() or int(proc.name)==os.getpid(): continue
 try:
  args=(proc/'cmdline').read_bytes().split(bytes([0]))
  if not any(b'gunicorn' in arg for arg in args[:2]): continue
  for item in (proc/'environ').read_bytes().split(bytes([0])):
   if b'=' in item:
    key,data=item.split(b'=',1)
    if key.startswith(b'GRAMPS'): os.environ[key.decode()]=data.decode()
  break
 except OSError: continue
try:
 from gramps_webapi.app import create_app
 from gramps_webapi.auth import add_user,user_db
 app=create_app()
 with app.app_context():
  user_db.create_all()
  add_user(value['username'],value['password'],'Platform local provisioning service',None,5,None)
 print('Local provisioning service created.')
except Exception as error:
 print('Local provisioning setup failed: '+type(error).__name__,file=sys.stderr)
 sys.exit(1)
`;
const result = spawnSync(
  'docker',
  ['compose', 'exec', '-T', 'gramps-web', 'python', '-c', program],
  { cwd: root, input: JSON.stringify({ username, password }), encoding: 'utf8' },
);
if (result.status !== 0)
  throw new Error(result.stderr?.trim() || 'Local Gramps service setup failed.');
for (const path of [envPath, join(root, 'apps', 'platform', '.env')]) {
  if (!existsSync(path)) continue;
  let text = readFileSync(path, 'utf8');
  for (const [key, value] of Object.entries({
    GRAMPS_SERVICE_USERNAME: username,
    GRAMPS_SERVICE_PASSWORD: password,
  })) {
    const expression = new RegExp(`^${key}=.*$`, 'm');
    text = expression.test(text)
      ? text.replace(expression, `${key}=${value}`)
      : `${text.trimEnd()}\n${key}=${value}\n`;
  }
  const temporary = `${path}.bootstrap-secret.tmp`;
  writeFileSync(temporary, text, { mode: 0o600 });
  renameSync(temporary, path);
}
console.log('Dedicated local provisioning credentials saved to ignored environment files.');
console.log('Recreate the platform service to load them, then run cms:migrate-tree-services.');
