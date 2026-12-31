// ABOUTME: L0's real operating-system host for process signals, starts, reads, paths, and time.

import * as childProcess from 'node:child_process';
import * as fs from 'node:fs';
import { setTimeout as pause } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';

export const realHost = {
  ps: process.platform === 'linux' ? fileURLToPath(new URL('./process-table.sh', import.meta.url)) : '/bin/ps',
  lsof: process.platform === 'linux' ? '/usr/bin/lsof' : '/usr/sbin/lsof',
  get execFile() { return childProcess.execFile; },
  get spawn() { return childProcess.spawn; },
  get spawnSync() { return childProcess.spawnSync; },
  killChild: (child, name) => child.kill(name),
  get stat() { return fs.statSync; },
  realpath: (path) => fs.realpathSync.native(path),
  access: (path) => fs.accessSync(path, fs.constants.X_OK),
  uid: () => process.getuid(),
  pid: () => process.pid,
  ending: {
    on: (name, listener) => { process.on(name, listener); },
    prependListener: (name, listener) => { process.prependListener(name, listener); },
    removeListener: (name, listener) => { process.removeListener(name, listener); },
    listeners: name => process.listeners(name),
    listenerCount: name => process.listenerCount(name),
  },
  signal: (target, name) => process.kill(target, name),
  // ARCHITECTURE.md defines the L0 clock; these are Node's native timers, and `elapsed` a time that setting the clock does not move.
  clock: { get now() { return Date.now; }, elapsed: () => Math.floor(performance.now()), pause, get schedule() { return setTimeout; }, get cancel() { return clearTimeout; } },
};
