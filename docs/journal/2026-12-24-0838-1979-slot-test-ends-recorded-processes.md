ABOUTME: Card #1979 makes the slot test check a process's start time before it ends the process.

# The slot test ends only the processes it recorded

A pid in a list outlives its process. The slot test sent SIGKILL to every pid it had listed, minutes
after most of them had ended, and the host may have given one to an unrelated process by then.

- **Tracked pids.** `bg_track` records the start time, and `reap` and `cleanup` signal only where the
  start time now reads the same. An unreadable time reads as empty, and two empty values are equal, so
  the comparison also requires a value.
- **`child.pid` files.** The process that wrote the file started no later than the file's modification
  time. A process that started after it is another one. This needs no change in the cases that write
  the files.
- **A process left alone.** `reap` ends with `wait`, which would hang on a live child it had chosen not
  to signal. It returns instead.

The checks tell a spared process from a killed one by its exit status, not by looking for it. A process
sent SIGKILL can still answer `kill -0` for a moment, so a look straight after cleanup could pass
wrongly. The check sends SIGTERM and waits: 143 means nothing had killed it before, and 137 means
SIGKILL had.
