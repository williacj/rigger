// ABOUTME: Card #1501 native candidate routes (kq, uniq, resp, coal), each with a watch half beside runCommand
// and an act half, and the driver's poller that times when each recorded process is gone.
#include <dlfcn.h>
#include <errno.h>
#include <fcntl.h>
#include <libproc.h>
#include <signal.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <sys/event.h>
#include <sys/proc_info.h>
#include <unistd.h>
#include "ptool.h"

typedef struct { int pid; uint64_t start, seen, uniqueid; } node;
static node set[8192]; static int nset;
static const char *statef;
static long events, reads;

static int known(int pid, uint64_t start) { for (int i = 0; i < nset; i++) if (set[i].pid == pid && set[i].start == start) return 1; return 0; }
static void add(int pid, uint64_t start, uint64_t uniqueid, const char *how) {
  if (known(pid, start) || nset == 8192) return;
  uint64_t t = now_us();
  set[nset++] = (node){ pid, start, t, uniqueid };
  char line[256];
  // The state file is the route's own observation, which its act half reads; it is not the process record.
  snprintf(line, sizeof line, "id %d %llu %llu %llu %s\n", pid, (unsigned long long)start, (unsigned long long)t, (unsigned long long)uniqueid, how);
  append(statef, line);
}
static void load_state(void) {
  FILE *f = fopen(statef, "r"); if (!f) return;
  char kind[8], how[32]; int pid; unsigned long long st, seen, u;
  char line[256];
  while (fgets(line, sizeof line, f)) if (sscanf(line, "%7s %d %llu %llu %llu %31s", kind, &pid, &st, &seen, &u, how) == 6 && !strcmp(kind, "id")) set[nset++] = (node){ pid, st, seen, u };
  fclose(f);
}
static int label(uint64_t *value, uint64_t *leader_start) {
  FILE *f = fopen(statef, "r"); if (!f) return 0;
  unsigned long long v, s; int ok = fscanf(f, "label %llu %llu", &v, &s) == 2; fclose(f);
  if (ok) { *value = v; *leader_start = s; }
  return ok;
}

static int (*resp_fn)(pid_t);
static uint64_t responsible(int pid) { if (!resp_fn) resp_fn = (int (*)(pid_t))dlsym(RTLD_DEFAULT, "responsibility_get_pid_responsible_for_pid"); int r = resp_fn ? resp_fn(pid) : -1; return r < 0 ? 0 : (uint64_t)r; }
static uint64_t coalition(int pid) { struct coal c; return proc_pidinfo(pid, PROC_PIDCOALITIONINFO, 0, &c, sizeof c) > 0 ? c.id[0] : 0; }
static int uniq_of(int pid, struct uniq *u) { return proc_pidinfo(pid, PROC_PIDUNIQIDENTIFIERINFO, 0, u, sizeof *u) > 0; }
static int all_pids(int *buf, int max) { int n = proc_listallpids(buf, max * (int)sizeof(int)); return n < 0 ? 0 : n; }

// The act half: SIGKILL to each identified process the record names at the start the route saw, read
// immediately before; an identified process outside the record is counted and never signalled.
static int act(const char *rec, const char *route, int by_label) {
  load_record(rec);
  uint64_t t0 = now_us();
  int signalled = 0, outside = 0, gone = 0, identified = 0;
  if (by_label) {
    uint64_t want, leader_start;
    if (!label(&want, &leader_start)) { printf("{\"act\":\"%s\",\"error\":\"no label\"}\n", route); return 7; }
    static int pids[16384]; int n = all_pids(pids, 16384);
    // The route's own process and its ancestors are its own, which it observes and never ends.
    int mine[64]; int nm = 0; for (int p = getpid(); p > 1 && nm < 64; p = read_info(p).ppid) { mine[nm++] = p; if (!read_info(p).ok) break; }
    for (int k = 0; k < n; k++) {
      int own = 0; for (int j = 0; j < nm; j++) if (mine[j] == pids[k]) own = 1;
      if (own || pids[k] <= 1) continue;
      info_t i = read_info(pids[k]); if (!i.ok || i.start < leader_start) continue;
      uint64_t v = !strcmp(route, "resp") ? responsible(pids[k]) : coalition(pids[k]);
      if (v == want) add(pids[k], i.start, 0, "label");
    }
    reads++;
  }
  char t[40];
  for (int k = 0; k < nset; k++) {
    info_t i = read_info(set[k].pid);
    if (!i.ok || i.start != set[k].start || i.status == 5) { gone++; continue; }
    identified++;
    if (!in_record(set[k].pid, set[k].start)) { outside++; continue; }
    int r = kill(set[k].pid, SIGKILL); int e = errno; iso(now_us(), t);
    printf("{\"sent\":\"SIGKILL\",\"pid\":%d,\"start_us\":%llu,\"seen_us\":%llu,\"at\":\"%s\",\"result\":%d,\"errno\":%d}\n", set[k].pid, (unsigned long long)set[k].start, (unsigned long long)set[k].seen, t, r, r ? e : 0);
    signalled++;
  }
  iso(now_us(), t);
  printf("{\"act\":\"%s\",\"done\":\"%s\",\"began_us\":%llu,\"observed\":%d,\"aliveIdentified\":%d,\"signalled\":%d,\"outsideRecord\":%d,\"alreadyGone\":%d,\"events\":%ld,\"reads\":%ld}\n", route, t, (unsigned long long)t0, nset, identified, signalled, outside, gone, events, reads);
  return 0;
}

static int kq;
static void watch_pid(int pid) { struct kevent ev; EV_SET(&ev, pid, EVFILT_PROC, EV_ADD | EV_CLEAR, NOTE_FORK | NOTE_EXIT, 0, NULL); kevent(kq, &ev, 1, NULL, 0, NULL); }
static void scan_children(int pid, int depth) {
  int kids[1024]; memset(kids, 0, sizeof kids);
  int n = proc_listchildpids(pid, kids, sizeof kids); if (n <= 0 || depth > 64) return;
  // Whether it returns a count of pids or of bytes, the zeroed buffer bounds the loop to real entries.
  for (int k = 0; k < n && k < 1024; k++) {
    if (kids[k] <= 0) continue;
    info_t i = read_info(kids[k]); if (!i.ok) continue;
    if (!known(kids[k], i.start)) { watch_pid(kids[k]); add(kids[k], i.start, 0, "fork-event"); scan_children(kids[k], depth + 1); }
  }
}

// The watch half: observes until the supervisor writes "end" (X1, then acts) or exits (X2, then stops).
static int watch(const char *route, int leader, const char *rec) {
  info_t L = read_info(leader);
  if (!L.ok) { printf("{\"watch\":\"%s\",\"error\":\"leader gone at start\"}\n", route); return 7; }
  kq = kqueue();
  struct kevent ev[2];
  EV_SET(&ev[0], getppid(), EVFILT_PROC, EV_ADD, NOTE_EXIT, 0, NULL);
  EV_SET(&ev[1], 0, EVFILT_READ, EV_ADD, 0, 0, NULL);
  kevent(kq, ev, 2, NULL, 0, NULL);
  int parent = getppid();
  long poll_ms = getenv("FX_POLL_MS") ? atol(getenv("FX_POLL_MS")) : 20;
  struct uniq lu; uint64_t lu_id = uniq_of(leader, &lu) ? lu.uniqueid : 0;
  if (!strcmp(route, "resp") || !strcmp(route, "coal")) {
    uint64_t v = !strcmp(route, "resp") ? responsible(leader) : coalition(leader);
    char line[128]; snprintf(line, sizeof line, "label %llu %llu\n", (unsigned long long)v, (unsigned long long)L.start); append(statef, line);
    printf("{\"watch\":\"%s\",\"label\":\"%s\",\"labelIsSupervisor\":%s,\"leader\":%d}\n", route, !strcmp(route, "resp") ? "responsible pid" : "resource coalition", (!strcmp(route, "resp") && (int)v == parent) ? "true" : "false", leader);
  } else {
    add(leader, L.start, lu_id, "leader");
    if (!strcmp(route, "kq")) { watch_pid(leader); scan_children(leader, 0); }
  }
  for (;;) {
    struct kevent out[64];
    struct timespec ts = { poll_ms / 1000, (poll_ms % 1000) * 1000000 };
    int n = kevent(kq, NULL, 0, out, 64, !strcmp(route, "uniq") ? &ts : NULL);
    for (int k = 0; k < n; k++) {
      if (out[k].filter == EVFILT_READ) {
        // Only the supervisor's "end" makes the route act. End of file is the supervisor gone (X2): the
        // watch half then stops observing and acts on nothing, and the fresh process's act half acts.
        char b[16] = {0}; ssize_t got = read(0, b, sizeof b - 1);
        if (got > 0 && !strncmp(b, "end", 3)) return act(rec, route, 0 == strcmp(route, "resp") || 0 == strcmp(route, "coal"));
        char t[40]; iso(now_us(), t);
        printf("{\"watch\":\"%s\",\"stopped\":\"its input closed: the supervisor is gone\",\"at\":\"%s\",\"observed\":%d,\"events\":%ld,\"reads\":%ld}\n", route, t, nset, events, reads);
        return 0;
      }
      if (out[k].filter == EVFILT_PROC && (int)out[k].ident == parent && (out[k].fflags & NOTE_EXIT)) {
        char t[40]; iso(now_us(), t);
        printf("{\"watch\":\"%s\",\"stopped\":\"the supervisor exited\",\"at\":\"%s\",\"observed\":%d,\"events\":%ld,\"reads\":%ld}\n", route, t, nset, events, reads);
        return 0;
      }
      if (out[k].filter == EVFILT_PROC) { events++; if (out[k].fflags & NOTE_FORK) scan_children((int)out[k].ident, 0); }
    }
    if (!strcmp(route, "uniq")) {
      // One read: every process's unique id and its parent's, closed over the set within the read.
      static int pids[16384]; static struct uniq us[16384]; static info_t is[16384];
      int m = all_pids(pids, 16384); reads++;
      for (int k = 0; k < m; k++) { is[k] = read_info(pids[k]); if (!is[k].ok || !uniq_of(pids[k], &us[k])) is[k].ok = 0; }
      int grew;
      do {
        grew = 0;
        for (int k = 0; k < m; k++) {
          if (!is[k].ok || is[k].start < L.start) continue;
          int have = 0, parent_in = 0;
          for (int j = 0; j < nset; j++) { if (set[j].uniqueid == us[k].uniqueid) have = 1; if (set[j].uniqueid == us[k].puniqueid) parent_in = 1; }
          if (!have && parent_in) { add(pids[k], is[k].start, us[k].uniqueid, "unique-parent"); grew = 1; }
        }
      } while (grew);
    }
  }
}

// poll <interval_ms> <deadline_s>: reads pid:start lines on stdin until "go", then prints when each is gone.
static int poll_gone(long interval_ms, long deadline_s) {
  int pids[64]; uint64_t st[64]; int n = 0, done[64] = {0};
  char line[128];
  while (fgets(line, sizeof line, stdin)) {
    if (!strncmp(line, "go", 2)) break;
    char *c = strchr(line, ':'); if (!c || n == 64) continue;
    pids[n] = atoi(line); st[n] = strtoull(c + 1, NULL, 10); n++;
  }
  uint64_t begin = now_us(), end = begin + (uint64_t)deadline_s * 1000000ull; int left = n; long polls = 0;
  printf("{\"poll\":\"began\",\"at_us\":%llu,\"interval_ms\":%ld,\"targets\":%d}\n", (unsigned long long)begin, interval_ms, n); fflush(stdout);
  while (left > 0 && now_us() < end) {
    polls++;
    for (int k = 0; k < n; k++) {
      if (done[k]) continue;
      info_t i = read_info(pids[k]);
      if (!i.ok || i.start != st[k] || i.status == 5) { done[k] = 1; left--; printf("{\"gone\":%d,\"start_us\":%llu,\"at_us\":%llu,\"why\":\"%s\"}\n", pids[k], (unsigned long long)st[k], (unsigned long long)now_us(), !i.ok ? "no process" : i.start != st[k] ? "other start" : "zombie"); fflush(stdout); }
    }
    usleep((useconds_t)interval_ms * 1000);
  }
  printf("{\"poll\":\"ended\",\"at_us\":%llu,\"left\":%d,\"polls\":%ld}\n", (unsigned long long)now_us(), left, polls);
  return 0;
}

int cmd_route(int argc, char **argv) {
  if (argc >= 3 && !strcmp(argv[0], "poll")) return poll_gone(atol(argv[1]), atol(argv[2]));
  if (argc != 5) { fprintf(stderr, "usage: route <kq|uniq|resp|coal> <watch|act> <leader> <state> <record>\n"); return 2; }
  const char *route = argv[0], *mode = argv[1]; int leader = atoi(argv[2]); statef = argv[3]; const char *rec = argv[4];
  setvbuf(stdout, NULL, _IOLBF, 0);
  if (!strcmp(mode, "watch")) return watch(route, leader, rec);
  if (!strcmp(mode, "act")) { int by_label = !strcmp(route, "resp") || !strcmp(route, "coal"); if (!by_label) load_state(); return act(rec, route, by_label); }
  return 2;
}
