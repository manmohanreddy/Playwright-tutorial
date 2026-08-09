# Debugging Failing Pods

A step-by-step triage flow for unhealthy pods, followed by playbooks for
the most common failure modes.

## Step 1 — Find the failing pod(s)

```bash
kubectl get pods -n <namespace> -o wide
```

Look at the `STATUS`, `READY`, and `RESTARTS` columns. Common statuses:

| Status | Meaning |
|---|---|
| `Pending` | Not yet scheduled — resource, affinity, or image pull issue |
| `ContainerCreating` | Scheduled, but image pull / volume mount in progress |
| `ImagePullBackOff` / `ErrImagePull` | Can't pull the image |
| `CrashLoopBackOff` | Container starts then exits repeatedly |
| `Running` but `READY 0/1` | Container is up but failing its readiness probe |
| `OOMKilled` (seen via `describe`) | Container exceeded its memory limit |
| `Evicted` | Node ran out of resources and the kubelet evicted the pod |
| `Error` / `Completed` | Container exited (check exit code) |

## Step 2 — Describe the pod

```bash
kubectl describe pod <pod> -n <namespace>
```

Read from the bottom: the **Events** section at the end shows the
scheduler/kubelet's chronological view — failed pulls, probe failures,
OOM kills, and scheduling failures all show up here first.

Also check, further up:
- `Containers > <name> > State` / `Last State` — current and previous
  exit reason and exit code
- `Containers > <name> > Ready` — did it pass its readiness probe
- `Conditions` — `PodScheduled`, `Initialized`, `ContainersReady`, `Ready`

## Step 3 — Check logs

See [04-logs.md](04-logs.md) for the full command set. Start with:

```bash
kubectl logs <pod> -n <namespace>

# If the container has restarted, get the log from the crashed instance:
kubectl logs <pod> -n <namespace> --previous
```

## Step 4 — Check resource pressure

```bash
kubectl top pod <pod> -n <namespace>
kubectl describe node <node>   # look at Allocated resources vs Capacity
```

---

## Playbooks by failure mode

### `ImagePullBackOff` / `ErrImagePull`

```bash
kubectl describe pod <pod> -n <namespace> | grep -A5 Events
```

Likely causes and checks:
- **Typo in image name/tag** — verify against the deployment spec:
  `kubectl get deployment <name> -n <namespace> -o jsonpath='{.spec.template.spec.containers[*].image}'`
- **Private registry auth missing** — confirm an `imagePullSecrets` is set
  on the pod spec and the secret exists: `kubectl get secret -n <namespace>`
- **Tag doesn't exist / was deleted from registry** — check the registry
  directly.
- **Rate-limited by the registry** — check event message for `429`/`toomanyrequests`.

### `CrashLoopBackOff`

```bash
kubectl logs <pod> -n <namespace> --previous
kubectl describe pod <pod> -n <namespace>
```

Look at the **exit code** in `describe` (`Last State > Exit Code`):

| Exit code | Common meaning |
|---|---|
| `0` | Clean exit — process finished and isn't meant to be long-running (bad command/entrypoint for a service) |
| `1` | Generic application error — check logs |
| `137` | `SIGKILL` — usually OOMKilled, or killed by liveness probe/manual kill |
| `139` | `SIGSEGV` — segfault in the application |
| `143` | `SIGTERM` — graceful shutdown, often from a rollout or scale-down |

If logs are empty, the process may be crashing before it can log — check
the entrypoint/command and confirm required env vars/secrets/configmaps
are mounted:

```bash
kubectl exec -it <pod> -n <namespace> -- env
kubectl describe pod <pod> -n <namespace> | grep -A10 "Mounts:"
```

### `OOMKilled`

```bash
kubectl describe pod <pod> -n <namespace> | grep -i -A3 "Last State"
```

Confirms via `Reason: OOMKilled`, exit code `137`. Fix options:
- Raise the container's memory `limits` in the deployment spec (mutating).
- Investigate a memory leak with `kubectl top pod` over time, or profile
  the app directly.
- Check for a sudden traffic/load spike that pushed usage past the limit.

### `Pending` (not scheduled)

```bash
kubectl describe pod <pod> -n <namespace>
```

Check the Events for the scheduler's reason:
- `Insufficient cpu` / `Insufficient memory` — cluster/node lacks capacity;
  check `kubectl describe nodes` for allocatable resources, or scale the
  node pool.
- `node(s) had taint {...} that the pod didn't tolerate` — needs a
  toleration or different `nodeSelector`.
- `persistentvolumeclaim not found` / unbound PVC — check
  `kubectl get pvc -n <namespace>`.
- `didn't match Pod's node affinity/selector` — check the pod's
  `nodeSelector`/`affinity` against actual node labels
  (`kubectl get nodes --show-labels`).

### Readiness/liveness probe failing (`Running` but not `Ready`)

```bash
kubectl describe pod <pod> -n <namespace> | grep -A5 "Readiness\|Liveness"
kubectl logs <pod> -n <namespace>
```

- Confirm the probe's path/port actually matches what the app serves —
  test it directly from inside the container:
  ```bash
  kubectl exec -it <pod> -n <namespace> -- wget -qO- http://localhost:<port><path>
  ```
- If the app is just slow to start, increase `initialDelaySeconds` /
  `failureThreshold` (mutating).
- A liveness probe that fires too aggressively will restart an otherwise
  healthy, slow-starting app — check `RESTARTS` count in `kubectl get pods`.

### `Evicted`

```bash
kubectl describe pod <pod> -n <namespace> | grep -i evict
kubectl describe node <node> | grep -A5 Conditions
```

Node ran low on memory/disk/PIDs and the kubelet evicted lower-priority
pods. Check node-level pressure conditions
(`MemoryPressure`, `DiskPressure`) and whether the pod had resource
`requests` set (unset requests make a pod a more likely eviction target).

### Container stuck in `Init:` state

```bash
kubectl describe pod <pod> -n <namespace>
kubectl logs <pod> -n <namespace> -c <init-container-name>
```

An init container that never completes blocks the whole pod from
starting. Get its logs specifically with `-c <init-container-name>`.

### Interactive debugging inside a broken pod

```bash
# Shell into a running container
kubectl exec -it <pod> -n <namespace> -- sh

# For multi-container pods, target the container explicitly
kubectl exec -it <pod> -n <namespace> -c <container> -- sh

# If the container has no shell/is distroless, attach an ephemeral debug
# container to the running pod (Kubernetes 1.23+)
kubectl debug -it <pod> -n <namespace> --image=busybox --target=<container>
```

## Escalation checklist

Before escalating, capture:
```bash
kubectl get pods -n <namespace> -o wide > pods.txt
kubectl describe pod <pod> -n <namespace> > describe.txt
kubectl logs <pod> -n <namespace> --previous > prev-logs.txt 2>/dev/null
kubectl logs <pod> -n <namespace> > logs.txt
kubectl get events -n <namespace> --sort-by=.metadata.creationTimestamp > events.txt
```
