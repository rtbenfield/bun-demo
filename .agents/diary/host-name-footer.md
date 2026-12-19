# Host Name Footer

- **Scope tangent** — The footer reads the host name on every render because a module-level constant would keep a snapshot's host after a restore. The CPU and memory values in `COMPUTE_RESOURCES` are still read once at module load. If Compute restores one snapshot onto VMs of different sizes, those values go stale the same way. I left them unchanged because this task only covers the host name.
- **Scope tangent** — After the deploy, `habanero-demo` reports host `cv-db14f1c540ef`. `bun-demo` reports `(none)`, which is the Linux kernel's default when no host name is set. Both run the same build in us-east-1. The runtime's host name feature appears not to have reached the `bun-demo` project yet. That is a platform rollout question, not an app defect.
