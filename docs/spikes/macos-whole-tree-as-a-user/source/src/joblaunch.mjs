// ABOUTME: Card #1501 launchd job loading: writes the job's property list in the run's own directory, with
// KeepAlive false so launchd never starts it again, loads it with launchctl bootstrap, and removes it with bootout.
import { writeFileSync } from 'node:fs';
import { run } from './lib.mjs';

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const domain = () => `gui/${process.getuid()}`;

/** Loads job `label` running `argv`, its output to `dir`. Returns the bootstrap's result. */
export async function loadJob(label, argv, dir) {
  const plist = `${dir}/job.plist`;
  writeFileSync(plist, `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>${esc(label)}</string>
  <key>ProgramArguments</key><array>${argv.map((a) => `<string>${esc(a)}</string>`).join('')}</array>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><false/>
  <key>StandardOutPath</key><string>${esc(`${dir}/job-out.txt`)}</string>
  <key>StandardErrorPath</key><string>${esc(`${dir}/job-err.txt`)}</string>
</dict>
</plist>
`);
  return run('/bin/launchctl', ['bootstrap', domain(), plist]);
}

/** Removes job `label` where it is loaded, and shows it gone: launchctl print exits 113 for a job it does not know. */
export async function unloadJob(label) {
  const p = await run('/bin/launchctl', ['print', `${domain()}/${label}`], { quiet: true, okCodes: [0, 113] });
  if (p.code === 0) await run('/bin/launchctl', ['bootout', `${domain()}/${label}`], { okCodes: [0, 3, 36] });
  const q = await run('/bin/launchctl', ['print', `${domain()}/${label}`], { quiet: true, okCodes: [113] });
  return q.code === 113;
}
