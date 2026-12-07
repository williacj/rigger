// ABOUTME: Shared helpers for spike #1463's laptop processes: UTC times, the process record, TLS files.
const fs = require('fs');
const path = require('path');
const SPIKE = path.resolve(__dirname, '..');
const RECORD = path.join(SPIKE, 'process-record.tsv');
const utc = (ms = Date.now()) => new Date(ms).toISOString();
// One line per event: host, pid, ppid, start (UTC ms, from performance.timeOrigin), event, detail, written.
function recordSelf(event, detail = '') {
  const start = utc(Math.round(performance.timeOrigin));
  fs.appendFileSync(RECORD, ['laptop', process.pid, process.ppid, start, event, detail, utc()].join('\t') + '\n');
}
function recordOther(pid, ppid, start, event, detail = '') {
  fs.appendFileSync(RECORD, ['laptop', pid, ppid, start, event, detail, utc()].join('\t') + '\n');
}
const LOGS = '/Users/cjwilliams/rigger-spike-archive/1463/logs';
const ADDRESS = process.env.SPIKE_ADDRESS || '127.0.0.1:17233';
const NAMESPACE = 'spike-1463';
const TASK_QUEUE = 'spike-1463';
function tls() {
  const c = (f) => fs.readFileSync(path.join(SPIKE, 'certs', f));
  return { serverNameOverride: 'localhost', serverRootCACertificate: c('ca.pem'),
    clientCertPair: { crt: c('client.pem'), key: c('client.key') } };
}
module.exports = { SPIKE, LOGS, utc, recordSelf, recordOther, ADDRESS, NAMESPACE, TASK_QUEUE, tls };
