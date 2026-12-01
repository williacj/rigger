// ABOUTME: Spike #1463's workflows: wa runs the supervisor activity, wt waits on a durable timer, wc completes at once.
const { proxyActivities, sleep } = require('@temporalio/workflow');
const { supervise } = proxyActivities({ startToCloseTimeout: '60 minutes', heartbeatTimeout: '20 seconds' });
async function wa(args) { return await supervise(args); }
async function wt({ delayMs }) { await sleep(delayMs); return { fired: true }; }
async function wc() { return { done: true }; }
module.exports = { wa, wt, wc };
