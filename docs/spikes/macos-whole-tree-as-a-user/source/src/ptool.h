// ABOUTME: Card #1501 declarations shared by ptool.c and route.c: process identity, the record, and the
// private proc_pidinfo layouts xnu's bsd/sys/proc_info_private.h declares.
#include <stdint.h>
typedef struct { int ok; int pid, ppid, pgid, status; uint64_t start; } info_t;
typedef struct { int pid; uint64_t start, t0, t1; } ident;
#define PROC_PIDUNIQIDENTIFIERINFO 17
struct uniq { uint8_t uuid[16]; uint64_t uniqueid; uint64_t puniqueid; int32_t idversion; int32_t orig_ppidversion; uint64_t r2, r3; };
#define PROC_PIDCOALITIONINFO 20
struct coal { uint64_t id[2]; uint64_t r1, r2, r3; };
extern const char *prec;
uint64_t now_us(void);
void iso(uint64_t us, char *out);
info_t read_info(int pid);
void append(const char *path, const char *line);
void load_record(const char *path);
int in_record(int pid, uint64_t start);
