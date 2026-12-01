#!/usr/bin/perl
# ABOUTME: Card #1501 control: CI1 forks CI2 and exits; CI2 calls setsid, forks C and exits; C works in /
# and sleeps 300 s. Each records itself, and each starter records the pid it started.
# Usage: perl control.pl <tag> <process-record> <run-log>. The driver starts it, so CI1 is the supervisor's sibling.
use strict; use warnings;
use POSIX ();
use Time::HiRes ();
my ($tag, $prec, $runlog) = @ARGV;
sub us { return int(Time::HiRes::time() * 1e6); }
sub iso { my ($u) = @_; my @t = gmtime(int($u / 1e6)); return sprintf('%04d-%02d-%02dT%02d:%02d:%02d.%06dZ', $t[5] + 1900, $t[4] + 1, $t[3], $t[2], $t[1], $t[0], $u % 1e6); }
sub entry {
  my ($pid, %f) = @_;
  my $line = sprintf('{"pid":%d,"start_us":null', $pid);
  for my $k (sort keys %f) { my $v = $f{$k}; $line .= ($v =~ /^-?\d+$/) ? sprintf(',"%s":%s', $k, $v) : sprintf(',"%s":"%s"', $k, $v); }
  $line .= sprintf(',"written":"%s"}' . "\n", iso(us()));
  for my $path ($prec, $runlog) { open(my $fh, '>>', $path) or die "open $path: $!"; print $fh $line; close $fh; }
}
sub self { my ($role) = @_; my $u = us(); entry($$, ev => 'self', role => $role, ppid => getppid(), wall_us => $u, wall => iso($u)); }
sub start {
  my ($role, $child) = @_;
  my $t0 = us();
  my $pid = fork();
  die "fork: $!" unless defined $pid;
  if ($pid == 0) { $child->(); POSIX::_exit(0); }
  entry($pid, ev => 'spawn', role => $role, ppid => $$, t0_us => $t0, t1_us => us());
  return $pid;
}
self('CI1');
start('CI2', sub {
  self('CI2');
  POSIX::setsid() or die "setsid: $!";
  start('C', sub { self('C'); chdir('/') or die "chdir: $!"; exec { '/bin/sleep' } "fx-$tag-C", '300'; die "exec: $!"; });
  POSIX::_exit(0);
});
POSIX::_exit(0);
