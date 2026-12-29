# CronLens P0 · 20261229-31 (unreleased)

Commit IDs refer to the preceding checkpoint. The current checkpoint is the commit containing this entry.

- [x] 1. Oracle, regression fixtures and baseline CSV. 3 expected failures on -30 (2500 vs 3600, merged membership, late points). 5 runs, year peak 2500, RSS high 99 MiB.
  Previous SHA 7b96d09d039e9f19d37f69f0d74c8484de923b8b. Next: Introduce v1 sweep semantics, keep display limits out of rule state.

- [x] 2. v1 participant sweep and independent global/rule paging. node --test tests/sweep.test.js passed, including multiplicity and points. Three legacy worker failures remain until integration.
  Previous SHA 7e07281681a094e209dd4e6d2b6dcdef99a106cb. Next: Connect bounded calendar streams, carry counts and periodic skipping to the sweep.
