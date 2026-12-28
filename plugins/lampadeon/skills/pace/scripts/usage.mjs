// The plan's usage, asked from the AI tool that runs this script. Both answer
// without running a model. Each reader answers
// { weekly: [{ name, percent, resetsAt }], session: { percent, resetsAt } | null }
// or null when there are no limits to read.
import { spawn, spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { createInterface } from 'node:readline';

const WEEK_MINUTES = 7 * 24 * 60;
const TIMEOUT = 60_000;

/** From the messages of `claude -p "/usage" --output-format stream-json`. */
export function parseClaude(message, model = null) {
  const limits = message?.usage_report?.rate_limits?.limits;
  if (!Array.isArray(limits)) return null;
  const weekly = [];
  let session = null;
  for (const row of limits) {
    if (typeof row?.percent !== 'number') continue;
    const at = Date.parse(row.resets_at ?? '');
    const resetsAt = Number.isNaN(at) ? null : at;
    if (row.kind === 'session') {
      session = { percent: row.percent, resetsAt };
    } else if (String(row.kind).startsWith('weekly')) {
      const scope = row.scope?.model?.display_name ?? null;
      if (scope && model && !scope.toLowerCase().includes(model.toLowerCase())) continue;
      weekly.push({ name: scope ? `Week, ${scope}` : 'Week, all models', percent: row.percent, resetsAt });
    }
  }
  return weekly.length ? { weekly, session } : null;
}

/** From the answer of the Codex app server to `account/rateLimits/read`. */
export function parseCodex(result) {
  const buckets = Object.values(result?.rateLimitsByLimitId ?? {});
  if (!buckets.length && result?.rateLimits) buckets.push(result.rateLimits);
  const weekly = [];
  let session = null;
  for (const bucket of buckets) {
    for (const w of [bucket?.primary, bucket?.secondary]) {
      if (typeof w?.usedPercent !== 'number') continue;
      const meter = { percent: w.usedPercent, resetsAt: w.resetsAt ? w.resetsAt * 1000 : null };
      if (w.windowDurationMins === WEEK_MINUTES) weekly.push({ name: `Week, ${bucket.limitName ?? 'all models'}`, ...meter });
      else if (w.windowDurationMins < 24 * 60 && !(session?.percent > meter.percent)) session = meter;
    }
  }
  return weekly.length ? { weekly, session } : null;
}

// On Windows an npm-installed command is a .cmd file, which only a shell starts.
// The shell gets one line; the arguments are fixed and need no quotes.
const how = (command, args) => {
  const options = { cwd: tmpdir(), windowsHide: true };
  return process.platform === 'win32' && !/\.exe$/i.test(command)
    ? [`"${command}" ${args.join(' ')}`, [], { ...options, shell: true }]
    : [command, args, options];
};

/** Runs a command, gives each JSON line it prints to `onMessage`, and stops when that answers something. */
function talk(command, args, { input = [], onMessage }) {
  return new Promise((resolve) => {
    const [file, rest, options] = how(command, args);
    const child = spawn(file, rest, { ...options, stdio: ['pipe', 'pipe', 'ignore'] });
    const finish = (value) => {
      clearTimeout(timer);
      // Under a Windows shell the kill reaches only the shell; closed pipes end the tool and let this script exit.
      child.stdin.destroy();
      child.stdout.destroy();
      child.kill();
      resolve(value);
    };
    const timer = setTimeout(() => finish(null), TIMEOUT);
    child.on('error', () => finish(null));
    child.stdin.on('error', () => {});
    const lines = createInterface({ input: child.stdout });
    lines.on('line', (line) => {
      let message;
      try { message = JSON.parse(line); } catch { return; }
      const answer = onMessage(message);
      if (answer !== undefined) finish(answer);
    });
    lines.on('close', () => finish(null));
    for (const message of input) child.stdin.write(`${JSON.stringify(message)}\n`);
    // Codex answers only while its input is open; Claude Code waits for the end of it.
    if (!input.length) child.stdin.end();
  });
}

// Claude Code sets CLAUDE_CODE_EXECPATH for the commands it runs, so this also
// works in the desktop app, where `claude` may not be on the PATH.
const claude = () => process.env.CLAUDE_CODE_EXECPATH || 'claude';
const readClaude = (model) => talk(claude(),
  ['-p', '/usage', '--output-format', 'stream-json', '--verbose', '--no-session-persistence', '--strict-mcp-config'],
  { onMessage: (m) => (m.usage_report ? parseClaude(m, model) : undefined) });

const readCodex = () => talk(process.env.LAMPADEON_CODEX || 'codex', ['app-server'], {
  input: [
    { id: 1, method: 'initialize', params: { clientInfo: { name: 'lampadeon', version: '1' } } },
    { method: 'initialized' },
    { id: 2, method: 'account/rateLimits/read' },
  ],
  onMessage: (m) => (m.id === 2 ? parseCodex(m.result) : undefined),
});

/**
 * True when Claude Code says that nobody is signed in to its command, which has
 * a sign-in of its own next to the desktop app's. Only that one field is used.
 */
export function claudeSignedOut() {
  const [file, args, options] = how(claude(), ['auth', 'status']);
  const { stdout } = spawnSync(file, args, { ...options, encoding: 'utf8', timeout: TIMEOUT });
  try { return JSON.parse(stdout).loggedIn === false; } catch { return false; }
}

export const READERS = { claude: readClaude, codex: readCodex };
/** Claude Code marks the commands it runs; anything else is taken for Codex. */
export const currentTool = () => (process.env.CLAUDECODE ? 'claude' : 'codex');
