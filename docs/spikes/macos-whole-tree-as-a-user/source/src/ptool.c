// ABOUTME: Card #1501 spike tool: reads, checks and signals processes by pid and kernel start time, probes
// macOS's per-process interfaces, and runs the native candidate routes. Every invocation records itself.
#include <dlfcn.h>
#include <errno.h>
#include <fcntl.h>
#include <libproc.h>
#include <mach/mach_time.h>
#include <signal.h>
#include <spawn.h>
#include <stdarg.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/event.h>
#include <sys/proc_info.h>
#include <sys/syscall.h>
#include <sys/time.h>
#include <sys/types.h>
#include <sys/wait.h>
#include <time.h>
#include <unistd.h>

extern char **environ;

#define COALITION_OP_CREATE 1

uint64_t now_us(void) { struct timeval tv; gettimeofday(&tv, NULL); return (uint64_t)tv.tv_sec * 1000000ull + tv.tv_usec; }

void iso(uint64_t us, char *out) {
  time_t s = (time_t)(us / 1000000ull); struct tm tm; gmtime_r(&s, &tm);
  snprintf(out, 40, "%04d-%02d-%02dT%02d:%02d:%02d.%06lluZ", tm.tm_year + 1900, tm.tm_mon + 1, tm.tm_mday, tm.tm_hour, tm.tm_min, tm.tm_sec, (unsigned long long)(us % 1000000ull));
}

// A process's identity as the kernel holds it: 0 when no process is at pid.
#include "ptool.h"
info_t read_info(int pid) {
  info_t r = {0};
  struct proc_bsdinfo b;
  int n = proc_pidinfo(pid, PROC_PIDTBSDINFO, 0, &b, sizeof b);
  if (n != (int)sizeof b) return r;
  r.ok = 1; r.pid = b.pbi_pid; r.ppid = b.pbi_ppid; r.pgid = b.pbi_pgid; r.status = b.pbi_status;
  r.start = b.pbi_start_tvsec * 1000000ull + b.pbi_start_tvusec;
  return r;
}

void append(const char *path, const char *line) {
  if (!path || !*path) return;
  int fd = open(path, O_WRONLY | O_APPEND | O_CREAT, 0644);
  if (fd < 0) return;
  write(fd, line, strlen(line));
  close(fd);
}

const char *prec;
static char selfargs[512];
static void record_self(int argc, char **argv) {
  prec = getenv("FX_PREC");
  info_t me = read_info(getpid());
  size_t at = 0;
  for (int i = 1; i < argc && at < sizeof selfargs - 40; i++) at += snprintf(selfargs + at, sizeof selfargs - at, "%s%s", i > 1 ? " " : "", argv[i]);
  char w[40], line[1024]; iso(now_us(), w);
  snprintf(line, sizeof line, "{\"pid\":%d,\"start_us\":%llu,\"ev\":\"self\",\"ppid\":%d,\"prog\":\"ptool\",\"sub\":\"%.200s\",\"written\":\"%s\"}\n", getpid(), (unsigned long long)me.start, getppid(), argc > 1 ? argv[1] : "", w);
  append(prec, line);
}
static void record_exit(int code) {
  info_t me = read_info(getpid());
  char w[40], line[256]; iso(now_us(), w);
  snprintf(line, sizeof line, "{\"pid\":%d,\"start_us\":%llu,\"ev\":\"exit\",\"code\":%d,\"written\":\"%s\"}\n", getpid(), (unsigned long long)me.start, code, w);
  append(prec, line);
}
#define EXIT(c) do { int exit_code_ = (c); record_exit(exit_code_); return exit_code_; } while (0)

// The record's identities: each line opens {"pid":N,"start_us":M or null, and spawn lines carry "t0_us" and "t1_us".
static ident *ids; static int nids;
void load_record(const char *path) {
  nids = 0;
  FILE *f = fopen(path, "r"); if (!f) return;
  char *line = NULL; size_t cap = 0; int cap2 = 0;
  while (getline(&line, &cap, f) > 0) {
    int pid; unsigned long long st = 0;
    if (sscanf(line, "{\"pid\":%d,\"start_us\":%llu", &pid, &st) < 1) continue;
    ident e = { pid, st, 0, 0 };
    char *p = strstr(line, "\"t0_us\":"); if (p) e.t0 = strtoull(p + 8, NULL, 10);
    p = strstr(line, "\"t1_us\":"); if (p) e.t1 = strtoull(p + 8, NULL, 10);
    if (nids == cap2) { cap2 = cap2 ? cap2 * 2 : 256; ids = realloc(ids, cap2 * sizeof *ids); }
    ids[nids++] = e;
  }
  free(line); fclose(f);
}
// Whether the live process at pid, started at start, is one the record names: by its kernel start, or,
// for an entry its starter wrote with no start, by a start inside the window the starter measured.
int in_record(int pid, uint64_t start) {
  for (int i = 0; i < nids; i++) {
    if (ids[i].pid != pid) continue;
    if (ids[i].start != 0 && ids[i].start == start) return 1;
    if (ids[i].start == 0 && ids[i].t0 != 0 && start + 1000 >= ids[i].t0 && start <= ids[i].t1 + 1000) return 1;
  }
  return 0;
}

static int list_group(int pgid, int *out, int max) {
  int n = proc_listpids(PROC_PGRP_ONLY, (uint32_t)pgid, out, max * (int)sizeof(int));
  return n <= 0 ? 0 : n / (int)sizeof(int);
}

// check <record> <target>: whether a signal to target (a pid, or -pgid for a group) reaches only processes
// in the record. A member outside it is counted, never named.
static int cmd_check(const char *rec, int target) {
  load_record(rec);
  char t[40]; iso(now_us(), t);
  if (target > 0) {
    info_t i = read_info(target);
    int inr = i.ok && in_record(target, i.start);
    if (!i.ok) printf("{\"at\":\"%s\",\"target\":%d,\"live\":false}\n", t, target);
    else if (inr) printf("{\"at\":\"%s\",\"target\":%d,\"live\":true,\"start_us\":%llu,\"status\":%d,\"inRecord\":true}\n", t, target, (unsigned long long)i.start, i.status);
    else printf("{\"at\":\"%s\",\"target\":\"<outside>\",\"live\":true,\"inRecord\":false}\n", t);
    return inr || !i.ok ? 0 : 3;
  }
  int pids[4096]; int n = list_group(-target, pids, 4096); int outside = 0;
  printf("{\"at\":\"%s\",\"group\":%d,\"members\":[", t, -target);
  int first = 1;
  for (int k = 0; k < n; k++) {
    info_t i = read_info(pids[k]); if (!i.ok) continue;
    if (in_record(pids[k], i.start)) { printf("%s[%d,%llu,%d]", first ? "" : ",", pids[k], (unsigned long long)i.start, i.status); first = 0; }
    else outside++;
  }
  printf("],\"outside\":%d}\n", outside);
  return outside ? 3 : 0;
}

// kill <record> <signal> <pid> <start_us>: signals pid only where the record names pid at start_us and the
// live process at pid has that start, read immediately before.
static int cmd_kill(const char *rec, int sig, int pid, uint64_t start) {
  load_record(rec);
  info_t i = read_info(pid);
  char t[40]; iso(now_us(), t);
  int named = 0; for (int k = 0; k < nids; k++) if (ids[k].pid == pid && ids[k].start == start) named = 1;
  if (!named) { printf("{\"at\":\"%s\",\"pid\":%d,\"refused\":\"not in the record at that start\"}\n", t, pid); return 4; }
  if (!i.ok) { printf("{\"at\":\"%s\",\"pid\":%d,\"read\":\"gone\",\"sent\":false}\n", t, pid); return 0; }
  if (i.start != start) { printf("{\"at\":\"%s\",\"pid\":%d,\"read\":\"start differs\",\"sent\":false}\n", t, pid); return 0; }
  int r = kill(pid, sig); int e = errno;
  char t2[40]; iso(now_us(), t2);
  printf("{\"at\":\"%s\",\"pid\":%d,\"read\":{\"start_us\":%llu,\"status\":%d},\"signal\":%d,\"sentAt\":\"%s\",\"result\":%d,\"errno\":%d}\n", t, pid, (unsigned long long)i.start, i.status, sig, t2, r, r ? e : 0);
  return 0;
}

static void print_info(int pid) {
  info_t i = read_info(pid);
  if (!i.ok) { printf("{\"pid\":%d,\"gone\":true}\n", pid); return; }
  struct uniq u; memset(&u, 0, sizeof u);
  int nu = proc_pidinfo(pid, PROC_PIDUNIQIDENTIFIERINFO, 0, &u, sizeof u); int eu = errno;
  struct coal c; memset(&c, 0, sizeof c);
  int nc = proc_pidinfo(pid, PROC_PIDCOALITIONINFO, 0, &c, sizeof c); int ec = errno;
  int (*resp)(pid_t) = (int (*)(pid_t))dlsym(RTLD_DEFAULT, "responsibility_get_pid_responsible_for_pid");
  int rp = resp ? resp(pid) : -2;
  printf("{\"pid\":%d,\"ppid\":%d,\"pgid\":%d,\"status\":%d,\"start_us\":%llu,\"uniq\":{\"n\":%d,\"errno\":%d,\"uniqueid\":%llu,\"puniqueid\":%llu,\"idversion\":%d,\"orig_ppidversion\":%d},\"coalition\":{\"n\":%d,\"errno\":%d,\"resource\":%llu,\"jetsam\":%llu},\"responsible\":%d}\n",
    pid, i.ppid, i.pgid, i.status, (unsigned long long)i.start, nu, nu > 0 ? 0 : eu, (unsigned long long)u.uniqueid, (unsigned long long)u.puniqueid, u.idversion, u.orig_ppidversion, nc, nc > 0 ? 0 : ec, (unsigned long long)c.id[0], (unsigned long long)c.id[1], rp);
}

static int cmd_syms(void) {
  const char *names[] = { "responsibility_get_pid_responsible_for_pid", "responsibility_spawnattrs_setdisclaim", "posix_spawnattr_setcoalition_np", "proc_listpids", NULL };
  for (int i = 0; names[i]; i++) printf("{\"symbol\":\"%s\",\"found\":%s}\n", names[i], dlsym(RTLD_DEFAULT, names[i]) ? "true" : "false");
  uint64_t cid = 0; errno = 0;
  int r = syscall(SYS_coalition, COALITION_OP_CREATE, &cid, 0u);
  printf("{\"call\":\"coalition create (SYS_coalition %d, COALITION_OP_CREATE)\",\"result\":%d,\"errno\":%d,\"error\":\"%s\"}\n", SYS_coalition, r, r ? errno : 0, r ? strerror(errno) : "");
  int kq = kqueue(); struct kevent ev; EV_SET(&ev, getpid(), EVFILT_PROC, EV_ADD, NOTE_EXIT | NOTE_FORK | NOTE_EXEC | NOTE_TRACK, 0, NULL);
  struct timespec z = {0, 0}; struct kevent out;
  int k = kevent(kq, &ev, 1, &out, 1, &z);
  printf("{\"call\":\"kevent EVFILT_PROC NOTE_TRACK on self\",\"result\":%d,\"flags\":%u,\"data\":%lld,\"errno\":%d}\n", k, k > 0 ? out.flags : 0, k > 0 ? (long long)out.data : 0, k < 0 ? errno : 0);
  return 0;
}

// spawn-disclaimed <program> args...: replaces this process with program, through posix_spawn with
// POSIX_SPAWN_SETEXEC and responsibility disclaimed, so program keeps this pid and parent.
static int cmd_spawn_disclaimed(char **argv) {
  posix_spawnattr_t a; posix_spawnattr_init(&a);
  posix_spawnattr_setflags(&a, POSIX_SPAWN_SETEXEC);
  int (*dis)(posix_spawnattr_t *, int) = (int (*)(posix_spawnattr_t *, int))dlsym(RTLD_DEFAULT, "responsibility_spawnattrs_setdisclaim");
  if (!dis) { fprintf(stderr, "responsibility_spawnattrs_setdisclaim: not found\n"); return 5; }
  int d = dis(&a, 1);
  if (d) { fprintf(stderr, "responsibility_spawnattrs_setdisclaim: %d\n", d); return 5; }
  pid_t p; int r = posix_spawn(&p, argv[0], NULL, &a, argv, environ);
  fprintf(stderr, "posix_spawn: %d %s\n", r, strerror(r));
  return 6;
}

// The double fork, as perl's would be, for probes: fork, exit; setsid, fork, exit; the grandchild prints its info.
static void self_entry(const char *label) {
  info_t me = read_info(getpid()); char w[40], line[512]; iso(now_us(), w);
  snprintf(line, sizeof line, "{\"pid\":%d,\"start_us\":%llu,\"ev\":\"self\",\"ppid\":%d,\"prog\":\"ptool-fork\",\"sub\":\"%s\",\"written\":\"%s\"}\n", getpid(), (unsigned long long)me.start, getppid(), label, w);
  append(prec, line);
}
// Each fork of the probe writes its pid, unique id and parent's unique id, as it holds them before its parent exits.
static void tell(int fd, const char *role) {
  struct uniq u; memset(&u, 0, sizeof u); proc_pidinfo(getpid(), PROC_PIDUNIQIDENTIFIERINFO, 0, &u, sizeof u);
  char s[160]; int n = snprintf(s, sizeof s, "{\"role\":\"%s\",\"pid\":%d,\"ppid\":%d,\"uniqueid\":%llu,\"puniqueid\":%llu}\n", role, getpid(), getppid(), (unsigned long long)u.uniqueid, (unsigned long long)u.puniqueid);
  write(fd, s, n);
}
static int cmd_dfork(int seconds) {
  int fd[2]; pipe(fd);
  pid_t a = fork();
  if (a == 0) {
    self_entry("dfork-1"); close(fd[0]); tell(fd[1], "dfork-1");
    pid_t b = fork();
    if (b == 0) { self_entry("dfork-2"); tell(fd[1], "dfork-2"); setsid(); pid_t c = fork(); if (c == 0) { self_entry("dfork-3"); tell(fd[1], "dfork-3"); int g = getpid(); write(fd[1], &g, 0); close(fd[1]); chdir("/"); sleep(seconds); _exit(0); } _exit(0); }
    close(fd[1]); _exit(0);
  }
  close(fd[1]); waitpid(a, NULL, 0);
  char buf[1024] = {0}; size_t at = 0; ssize_t r;
  while ((r = read(fd[0], buf + at, sizeof buf - 1 - at)) > 0) at += (size_t)r;
  printf("%s", buf);
  usleep(200000);
  int g = 0; char *p = strstr(buf, "\"role\":\"dfork-3\",\"pid\":"); if (p) g = atoi(p + strlen("\"role\":\"dfork-3\",\"pid\":"));
  printf("{\"self\":%d}\n", getpid()); print_info(getpid());
  printf("{\"grandchild, 200 ms later\":%d}\n", g); print_info(g);
  return 0;
}

int cmd_route(int argc, char **argv);

int main(int argc, char **argv) {
  record_self(argc, argv);
  if (argc < 2) { fprintf(stderr, "usage: ptool <self|start-of|info|check|kill|syms|spawn-disclaimed|dfork|route> ...\n"); EXIT(2); }
  const char *c = argv[1];
  if (!strcmp(c, "self")) EXIT(0);
  if (!strcmp(c, "clocks")) {
    printf("{\"realtime_ns\":%llu,\"uptime_raw_ns\":%llu}\n", (unsigned long long)clock_gettime_nsec_np(CLOCK_REALTIME), (unsigned long long)clock_gettime_nsec_np(CLOCK_UPTIME_RAW));
    EXIT(0);
  }
  if (!strcmp(c, "start-of")) {
    for (int k = 2; k < argc; k++) {
      int pid = atoi(argv[k]); info_t i = read_info(pid);
      if (!i.ok) printf("{\"pid\":%d,\"gone\":true}\n", pid);
      else printf("{\"pid\":%d,\"ppid\":%d,\"pgid\":%d,\"status\":%d,\"start_us\":%llu}\n", pid, i.ppid, i.pgid, i.status, (unsigned long long)i.start);
    }
    EXIT(0);
  }
  if (!strcmp(c, "alive")) {
    // alive pid:start_us ...: alive while a process at pid has that start and is not a zombie (R-STATE-38).
    char t[40]; iso(now_us(), t);
    for (int k = 2; k < argc; k++) {
      int pid = atoi(argv[k]); char *colon = strchr(argv[k], ':'); uint64_t st = colon ? strtoull(colon + 1, NULL, 10) : 0;
      info_t i = read_info(pid);
      const char *why = !i.ok ? "no process at the pid" : i.start != st ? "another start at the pid" : i.status == 5 ? "zombie" : "alive";
      printf("{\"at\":\"%s\",\"pid\":%d,\"start_us\":%llu,\"alive\":%s,\"why\":\"%s\"}\n", t, pid, (unsigned long long)st, strcmp(why, "alive") ? "false" : "true", why);
    }
    EXIT(0);
  }
  if (!strcmp(c, "cpu")) {
    // cpu pid ...: user and system time, in ns, from PROC_PIDTASKINFO, converted by the mach timebase.
    mach_timebase_info_data_t tb; mach_timebase_info(&tb);
    char t[40]; iso(now_us(), t);
    for (int k = 2; k < argc; k++) {
      int pid = atoi(argv[k]); struct proc_taskinfo ti;
      int n = proc_pidinfo(pid, PROC_PIDTASKINFO, 0, &ti, sizeof ti);
      if (n != (int)sizeof ti) {
        // PROC_PIDTASKINFO refused: proc_pid_rusage in its place, its times in mach units as well.
        int e1 = errno; struct rusage_info_v2 ru; info_t live = read_info(pid);
        int r = proc_pid_rusage(pid, RUSAGE_INFO_V2, (rusage_info_t *)&ru); int e2 = errno;
        if (r != 0) { printf("{\"at\":\"%s\",\"pid\":%d,\"read\":false,\"live\":%s,\"taskinfoErrno\":%d,\"rusageErrno\":%d}\n", t, pid, live.ok ? "true" : "false", e1, e2); continue; }
        printf("{\"at\":\"%s\",\"pid\":%d,\"start_us\":%llu,\"user_ns\":%llu,\"system_ns\":%llu,\"via\":\"proc_pid_rusage\",\"taskinfoErrno\":%d}\n", t, pid, (unsigned long long)live.start, (unsigned long long)(ru.ri_user_time * tb.numer / tb.denom), (unsigned long long)(ru.ri_system_time * tb.numer / tb.denom), e1);
        continue;
      }
      printf("{\"at\":\"%s\",\"pid\":%d,\"start_us\":%llu,\"user_ns\":%llu,\"system_ns\":%llu}\n", t, pid, (unsigned long long)read_info(pid).start, (unsigned long long)(ti.pti_total_user * tb.numer / tb.denom), (unsigned long long)(ti.pti_total_system * tb.numer / tb.denom));
    }
    EXIT(0);
  }
  if (!strcmp(c, "relate") && argc == 3) {
    // relate <pid>: this process's coalitions and responsible process, given only as relations to pid's.
    int ref = atoi(argv[2]); struct coal a, b; memset(&a, 0, sizeof a); memset(&b, 0, sizeof b);
    int na = proc_pidinfo(getpid(), PROC_PIDCOALITIONINFO, 0, &a, sizeof a), nb = proc_pidinfo(ref, PROC_PIDCOALITIONINFO, 0, &b, sizeof b);
    int (*resp)(pid_t) = (int (*)(pid_t))dlsym(RTLD_DEFAULT, "responsibility_get_pid_responsible_for_pid");
    int rs = resp ? resp(getpid()) : -2, rr = resp ? resp(ref) : -2;
    printf("{\"pid\":%d,\"ppidIsLaunchd\":%s,\"ref\":%d,\"read\":[%d,%d],\"sameResourceCoalition\":%s,\"sameJetsamCoalition\":%s,\"responsibleIsSelf\":%s,\"responsibleIsRef\":%s,\"sameResponsibleAsRef\":%s}\n",
      getpid(), getppid() == 1 ? "true" : "false", ref, na, nb, a.id[0] == b.id[0] ? "true" : "false", a.id[1] == b.id[1] ? "true" : "false", rs == getpid() ? "true" : "false", rs == ref ? "true" : "false", rs == rr ? "true" : "false");
    EXIT(0);
  }
  if (!strcmp(c, "info")) { for (int k = 2; k < argc; k++) print_info(atoi(argv[k]) == 0 ? getpid() : atoi(argv[k])); EXIT(0); }
  if (!strcmp(c, "check") && argc == 4) EXIT(cmd_check(argv[2], atoi(argv[3])));
  if (!strcmp(c, "kill") && argc == 6) EXIT(cmd_kill(argv[2], atoi(argv[3]), atoi(argv[4]), strtoull(argv[5], NULL, 10)));
  if (!strcmp(c, "syms")) EXIT(cmd_syms());
  if (!strcmp(c, "spawn-disclaimed") && argc > 2) { int r = cmd_spawn_disclaimed(argv + 2); EXIT(r); }
  if (!strcmp(c, "dfork") && argc >= 3) EXIT(cmd_dfork(atoi(argv[2])));
  if (!strcmp(c, "route")) EXIT(cmd_route(argc - 2, argv + 2));
  fprintf(stderr, "ptool: unknown command %s\n", c);
  EXIT(2);
}
