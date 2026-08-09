# Kubernetes Operational Runbook

A practical, command-driven runbook for day-to-day operation and
troubleshooting of Kubernetes clusters. Written for on-call engineers who
need fast, copy-pasteable answers under pressure.

## Contents

| Doc | Use it for |
|---|---|
| [01 - Cluster Management](01-cluster-management.md) | Cluster/context/namespace admin, viewing and managing resources with `kubectl` |
| [02 - Docker Commands](02-docker-commands.md) | Building, running, and inspecting containers/images with Docker |
| [03 - Debugging Failing Pods](03-debugging-pods.md) | Step-by-step triage for `CrashLoopBackOff`, `ImagePullBackOff`, `OOMKilled`, `Pending`, failed probes, etc. |
| [04 - Logs](04-logs.md) | Getting logs from current/previous/multi-container pods, streaming, aggregating |
| [05 - Network Troubleshooting](05-network-troubleshooting.md) | Verifying pod-to-pod, pod-to-service, and DNS connectivity |

## How to use this runbook

1. Start with **03 - Debugging Failing Pods** if a pod is unhealthy — it's the
   decision-tree entry point and links out to logs/network docs as needed.
2. Keep a terminal open with `kubectl get pods -A -w` while working an
   incident to watch state changes in real time.
3. Every command block assumes `kubectl` and `docker` are already
   authenticated against the right cluster/context. Confirm with:

```bash
kubectl config current-context
kubectl cluster-info
```

## Conventions used in this runbook

- `<namespace>`, `<pod>`, `<container>`, `<node>` are placeholders — replace
  with real values.
- Commands are safe to run read-only unless explicitly marked
  **(mutating)**.
- Where a command can be destructive (delete, scale to 0, drain a node),
  it is called out with a warning and requires explicit confirmation
  before use in production.

## Quick reference: most-used commands

```bash
# Cluster-wide pod health at a glance
kubectl get pods -A -o wide

# Recent cluster events, most useful ones last
kubectl get events -A --sort-by=.metadata.creationTimestamp

# Describe a pod (status, events, container states)
kubectl describe pod <pod> -n <namespace>

# Tail logs from a pod
kubectl logs -f <pod> -n <namespace>

# Get a shell inside a running container
kubectl exec -it <pod> -n <namespace> -- sh

# Check node health
kubectl get nodes -o wide
kubectl describe node <node>
```

See the linked docs above for the full command set and troubleshooting
workflows.
