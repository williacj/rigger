// ABOUTME: Orders the native matrix fixture's automatic process cleanup and readiness capture.

export async function matrixTeardown({ directGone = false, directPID, alive, stopDirect, gone, generatorRunning, stopGenerator, closed, capture }) {
  // Observe a rejected close while the direct shell is still being reaped.
  closed.catch(() => {});
  try {
    const pid = directGone ? null : directPID();
    if (Number.isSafeInteger(pid) && pid > 0 && alive(pid)) {
      try {
        stopDirect(pid);
      } catch (error) {
        if (error?.code !== 'ESRCH') throw error;
      }
      // The live generator can reap its shell before teardown ends the generator itself.
      if (!await gone(pid)) throw new Error(`matrix teardown did not observe direct shell ${pid} disappear`);
    }
  } finally {
    if (generatorRunning()) stopGenerator();
    await closed;
  }
  capture();
}
