// ABOUTME: The supervisor activity: runs the stand-in agent, heartbeats every second, and logs what it sees.
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');
const { Context } = require('@temporalio/activity');
const { LOGS, utc } = require('./common');
const LOG = path.join(LOGS, 'supervisor.log');
const log = (s) => fs.appendFileSync(LOG, `${utc()}\t${s}\n`);
async function supervise({ tag, runSeconds }) {
  const ctx = Context.current();
  const { attempt, workflowExecution } = ctx.info;
  const id = `${workflowExecution.workflowId}/${workflowExecution.runId}/a${attempt}`;
  const child = spawn(process.execPath, [path.join(__dirname, 'standin.js'), `${tag}-a${attempt}`, String(runSeconds)], { stdio: 'ignore' });
  log(`${id} spawned stand-in pid=${child.pid}`);
  ctx.cancelled.catch((e) => log(`${id} cancelled: ${e && (e.name + ': ' + e.message)}`));
  const beat = setInterval(() => { try { ctx.heartbeat({ attempt, pid: child.pid }); } catch (e) { log(`${id} heartbeat threw ${e}`); } }, 1000);
  const code = await new Promise((res) => child.on('exit', (c, sig) => res(sig || c)));
  clearInterval(beat);
  log(`${id} stand-in pid=${child.pid} exited ${code}`);
  return { attempt, pid: child.pid, code };
}
module.exports = { supervise };
