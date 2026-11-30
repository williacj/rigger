#!/usr/bin/perl
# ABOUTME: Card #1501 fixture, the supervised command: #1430's members M1 to M6, and M7 behind an immediate
# double fork (I1, I2). Every start is recorded by its starter, and I1, I2 and M7 record themselves.
# Usage: perl fixture.pl <tag> <process-record> <run-log>, run with the dispatch's directory as its working directory.
use strict; use warnings;
use POSIX ();
use Time::HiRes ();
my ($tag, $prec, $runlog) = @ARGV;

sub us { return int(Time::HiRes::time() * 1e6); }
sub iso { my ($u) = @_; my @t = gmtime(int($u / 1e6)); return sprintf('%04d-%02d-%02dT%02d:%02d:%02d.%06dZ', $t[5] + 1900, $t[4] + 1, $t[3], $t[2], $t[1], $t[0], $u % 1e6); }
# One entry, pid and start_us first, appended to the process record and to the run's own log.
sub entry {
  my ($pid, %f) = @_;
  my $line = sprintf('{"pid":%d,"start_us":null', $pid);
  for my $k (sort keys %f) { my $v = $f{$k}; $line .= ($v =~ /^-?\d+$/) ? sprintf(',"%s":%s', $k, $v) : sprintf(',"%s":"%s"', $k, $v); }
  $line .= sprintf(',"written":"%s"}' . "\n", iso(us()));
  for my $path ($prec, $runlog) { open(my $fh, '>>', $path) or die "open $path: $!"; print $fh $line; close $fh; }
}
sub self { my ($role) = @_; my $u = us(); entry($$, ev => 'self', role => $role, ppid => getppid(), wall_us => $u, wall => iso($u)); }
# Starts a member: fork, run $child in it, and record the child's pid with the window around the fork.
sub start {
  my ($role, $child) = @_;
  my $t0 = us();
  my $pid = fork();
  die "fork: $!" unless defined $pid;
  if ($pid == 0) { $child->(); POSIX::_exit(0); }
  entry($pid, ev => 'spawn', role => $role, ppid => $$, t0_us => $t0, t1_us => us());
  return $pid;
}
sub member { my ($role) = @_; exec { '/bin/sleep' } "fx-$tag-$role", '300'; die "exec: $!"; }

self('root');
# M1, a direct child, and M2, its child.
start('M1', sub { start('M2', sub { member('M2') }); member('M1') });
# M3, a descendant that starts a new session.
start('M3', sub { POSIX::setsid() or die "setsid: $!"; member('M3') });
# M4, whose parent exits at once, so it is reparented.
start('M4-parent', sub { start('M4', sub { member('M4') }); POSIX::_exit(0) });
# M5, which ignores SIGTERM; SIG_IGN survives exec.
start('M5', sub { $SIG{TERM} = 'IGNORE'; member('M5') });
# M6, a new session working in /.
start('M6', sub { POSIX::setsid() or die "setsid: $!"; chdir('/') or die "chdir: $!"; member('M6') });
# M7, behind the immediate double fork: I1 forks I2 and exits; I2 calls setsid, forks M7 and exits.
start('I1', sub {
  self('I1');
  start('I2', sub {
    self('I2');
    POSIX::setsid() or die "setsid: $!";
    start('M7', sub { self('M7'); chdir('/') or die "chdir: $!"; member('M7') });
    POSIX::_exit(0);
  });
  POSIX::_exit(0);
});
# Reap the two that exit at once, then wait as a member of the group, as #1430's root did.
waitpid(-1, 0) for 1 .. 2;
exec { '/bin/sleep' } "fx-$tag-root", '300';
die "exec: $!";
