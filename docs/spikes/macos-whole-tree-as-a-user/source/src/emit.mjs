// ABOUTME: Card #1501 L0 emitter: writes each event L0 records to the run's file, with every field of an event
// about a pid the process record does not name replaced by a placeholder as it is written.
import { appendFileSync, readFileSync } from 'node:fs';

export function emitterTo(file) {
  return {
    emit(event, fields) {
      const named = new Set(readFileSync(process.env.FX_PREC, 'utf8').split('\n').map((l) => /^\{"pid":(\d+)/.exec(l)?.[1]).filter(Boolean).map(Number));
      const masked = JSON.parse(JSON.stringify(fields ?? {}));
      if (masked.pid !== undefined && !named.has(Number(masked.pid))) {
        for (const k of Object.keys(masked)) if (k !== 'group') masked[k] = '<outside>';
        masked.outsideRecord = true;
      }
      appendFileSync(file, `${JSON.stringify({ at: new Date().toISOString(), event, fields: masked })}\n`);
    },
  };
}
