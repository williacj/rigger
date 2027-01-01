// ABOUTME: This repository's Rigger config: the board it works, the two roles it dispatches, and the
// one example kind of work they do.

// This file is yours. `rigger init` wrote it, and filled `repo` in from this repository's `origin`
// remote. It left the board number as `PROJECT_NUMBER`, because nothing `init` can read names your
// board: set it to the number your board's URL ends in. Until you do, Rigger refuses this config
// rather than work a board nobody chose.
//
// The columns, the roles and the kind of work are starting points: change them to match your board,
// and run `rigger doctor` to check what you changed. Rigger refuses any declaration it does not offer.
export default {
  repo: 'OWNER/REPOSITORY',
  board: { project: 'PROJECT_NUMBER', columns: { ready: 'Ready', coding: 'Coding', review: 'Review', owner: 'Owner', done: 'Done' }, priority: { field: 'Priority', options: ['High', 'Normal', 'Low'] } },
  concurrency: 3,
  worktrees: { topic: 'rigger-{number}' },
  roles: {
    maker: { agent: '.claude/agents/maker.md', provider: 'claude', tier: 'standard' },
    judge: { agent: '.claude/agents/judge.md', provider: 'claude', tier: 'high' },
  },
  kinds: {
    // A card carrying this label is given to the maker, and its pull request to the judge. It
    // provisions nothing: where your work needs a step first, such as installing what it depends
    // on, declare the step under `provisioning` and name it in this kind's own `provisioning` list.
    change: { select: { labels: ['type:change'] }, maker: 'maker', judges: ['judge'] },
  },
  // A card carrying this label is an epic: no kind selects it, so Rigger never pulls it.
  epicLabel: 'type:epic',
  // A card carrying this label is work a person does: Rigger sends it no maker.
  handLabels: ['hand-work'],
  escalate: { 'recorded-decision': 'owner', critical: 'owner', ambiguous: 'owner' },
  telemetry: { push: false },
  // The Temporal Service `rigger run` and `rigger once` claim each card through: the one
  // "Installing the Temporal Service job" in the README sets up on this Mac. Set `namespace` to
  // this repository's own Namespace: Rigger refuses this config until you do.
  temporal: { address: '127.0.0.1:7233', namespace: 'TEMPORAL_NAMESPACE', tls: false },
};
