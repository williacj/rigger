#!/usr/bin/perl
# ABOUTME: Card #1501 launchd job wrapper: the process launchd starts for a spike job records itself in the
# process record, waits the seconds asked, and replaces itself with the command, keeping its pid.
# Usage: perl jobwrap.pl <process-record> <seconds> <tag> <command> [args...]
use strict; use warnings;
use Time::HiRes ();
my ($prec, $wait, $tag, @cmd) = @ARGV;
my $u = int(Time::HiRes::time() * 1e6);
my @t = gmtime(int($u / 1e6));
my $iso = sprintf('%04d-%02d-%02dT%02d:%02d:%02d.%06dZ', $t[5] + 1900, $t[4] + 1, $t[3], $t[2], $t[1], $t[0], $u % 1e6);
open(my $fh, '>>', $prec) or die "open: $!";
printf $fh '{"pid":%d,"start_us":null,"ev":"self","role":"job","tag":"%s","ppid":%d,"wall_us":%d,"written":"%s"}' . "\n", $$, $tag, getppid(), $u, $iso;
close $fh;
Time::HiRes::sleep($wait) if $wait > 0;
exec { $cmd[0] } @cmd;
die "exec: $!";
