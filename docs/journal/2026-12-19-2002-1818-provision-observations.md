ABOUTME: Which provisioning checks share each CLI invocation for #1818.

The first selected test in each scenario launches the verb. It captures filesystem,
event and board observations while its scratch directory exists. Each reader returns
the saved value or throws the saved error. A failed assertion therefore leaves the
other titles free to inspect that same run. Wait-for-close evidence belongs to the
individual title that requested it, so those fixtures stay separate.

## D33 rule 3

Each row identifies the original test by line at d05176a1 in
`test/verbs-provision.test.mjs`. Its successor in that file has the same title.

| Original line | Successor title | Behaviour retained |
| --- | --- | --- |
| 238 | `given three pullable cards and a change kind listing one step whose run is true, rigger once claims exactly one card and leaves exactly one workspace` | One card in Coding and one workspace excluding scratch. |
| 254 | `given that world, the workspace lies at the path the configured topic derives for the card rigger once claimed` | Claim #10, exact directory listing and physical workspace equal to the derived path. |
| 264 | `given that world, the event stream shows the step dispatched, exiting 0, with its dispatch.start naming that workspace` | Ordered L3 ready step and standard engineer with exact attributes, step dispatch id matched to start workspace and zero exit. |
| 279 | `given that world, rigger once prints a line naming the card, its workspace's path, and its maker's outcome` | First #10 line contains the derived path and full ambiguous escalation for the maker outcome. |
| 290 | `given that world, rigger once exits non-zero` | Nonzero once status. |
| 296 | `given that world, the line rigger once prints for its card begins rigger once: claimed #<n> from board <p>` | Claim prefix identifies #10 and board 3. |
| 302 | `given that world, the card rigger once claimed is in the coding column afterwards` | Only #10 in Coding, #20 and #30 Ready, exact board. |
| 576 | `given four pullable cards, N 3, and a change kind listing one true step, rigger run drains all four into distinct real workspaces` | Four distinct physical workspaces and exactly the four expected cards in Coding. |
| 586 | `given that world, the event stream shows the step dispatched for each card rigger run claimed, exiting 0, with its dispatch.start naming that card's own workspace` | Per card, ready before maker, start workspace and zero exit linked to the step dispatch id. |
| 603 | `given that world, rigger run prints a line for each claimed card naming the card, its workspace's path, and its maker's outcome` | First matching claim per card identifies board 3, derived path and full maker outcome. |
| 616 | `given that world, rigger run exits non-zero` | Nonzero run status with four cards. |
| 688 | `given a pull claiming #10, #20 and #30, where #20's required step exits non-zero on both attempts, rigger run prints a line for #10 naming its workspace's path and its maker's outcome` | First claimed #10 line, derived path and full maker outcome with #20 failing. |
| 698 | `given that world, rigger run prints a line for #30 naming its workspace's path and its maker's outcome` | First claimed #30 line, derived path and full maker outcome with #20 failing. |
| 708 | `given that world, rigger run prints #20's two attempts' failures, each naming the step and its exit code` | Hold after two attempts, both named attempts report step fails and exit 3. |
| 721 | `given that world, rigger run prints each claimed card's line, or its failures, once and only once` | One claim and escalation per successful card, one hold and admission close for #20, no extra mentions outside the exclusions, one line per attempt. |
| 736 | `given that world, where #20 failed while #10 and #30 reached their workspaces, rigger run exits non-zero` | Nonzero run status with #20 failing. |
| 742 | `given that world, #10 and #30 are in the coding column after rigger run` | Both #10 and #30 in Coding. |
