# ABOUTME: Loaded into each perl the release workflow tests' runs start, it records, as perl ends,
# every file perl loaded as code (%INC, filled by use, require and do), so a test reads what a
# program loaded rather than guessing from its text. With no record path it does nothing.
package ReleaseWorkflowPerlRecord;
END {
  my $log = $ENV{RELEASE_PERL_RECORD};
  if (defined $log && open(my $out, '>>', $log)) {
    my $own = $INC{'ReleaseWorkflowPerlRecord.pm'} // '';
    require Cwd;
    my $cwd = Cwd::getcwd() // '';
    for my $name (sort keys %INC) {
      my $path = $INC{$name};
      next if !defined $path || $path eq $own;
      print $out "$cwd\0$path\n";
    }
    close $out;
  }
}
1;
