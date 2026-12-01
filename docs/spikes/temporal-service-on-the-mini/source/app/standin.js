// ABOUTME: The stand-in agent: records itself, logs the time once a second, and exits by itself after its run length.
const fs = require('fs');
const path = require('path');
const { LOGS, utc, recordSelf } = require('./common');
const [tag, runSeconds] = process.argv.slice(2);
recordSelf('start', `standin ${tag} run=${runSeconds}s`);
const log = path.join(LOGS, `standin-${tag}-${process.pid}.log`);
const end = Date.now() + Number(runSeconds) * 1000;
const tick = setInterval(() => {
  fs.appendFileSync(log, `${utc()}\n`);
  if (Date.now() >= end) { clearInterval(tick); recordSelf('exit', 'code=0 run length reached'); process.exit(0); }
}, 1000);
