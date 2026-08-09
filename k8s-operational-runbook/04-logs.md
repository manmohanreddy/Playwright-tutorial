# Viewing Logs

## Basic pod logs

```bash
# Current container's logs
kubectl logs <pod> -n <namespace>

# Stream/follow logs live
kubectl logs -f <pod> -n <namespace>

# Last N lines
kubectl logs --tail=100 <pod> -n <namespace>

# Logs from the last N minutes/hours
kubectl logs --since=10m <pod> -n <namespace>
kubectl logs --since=1h <pod> -n <namespace>

# With timestamps
kubectl logs --timestamps <pod> -n <namespace>
```

## Previous container instance (after a crash/restart)

Essential for `CrashLoopBackOff` — the current container may have
restarted into a fresh, log-less state:

```bash
kubectl logs <pod> -n <namespace> --previous
```

## Multi-container pods

```bash
# List containers in the pod first
kubectl get pod <pod> -n <namespace> -o jsonpath='{.spec.containers[*].name}'

# Logs from a specific container
kubectl logs <pod> -n <namespace> -c <container>

# Logs from an init container
kubectl logs <pod> -n <namespace> -c <init-container-name>

# All containers in the pod at once
kubectl logs <pod> -n <namespace> --all-containers=true
```

## Logs across multiple pods

```bash
# By label selector, following, with pod name prefix
kubectl logs -f -l app=<label-value> -n <namespace> --all-containers=true --prefix

# Every pod in a deployment's replica set
kubectl logs -f deployment/<name> -n <namespace>
```

`kubectl logs -l` fans out to matching pods but only tails one connection
per pod at the time it runs — pods created *after* the command starts
won't be picked up. For continuous multi-pod tailing during an incident,
use `stern` (below).

## Streaming/aggregating with `stern`

[`stern`](https://github.com/stern/stern) tails logs from multiple pods
and containers matching a query, color-coded per pod, and follows new
pods matching the selector as they appear:

```bash
# All pods matching a name regex, across all containers
stern <pod-name-regex> -n <namespace>

# By label selector
stern -l app=<label-value> -n <namespace>

# Only errors, last 5 minutes
stern <pod-name-regex> -n <namespace> --since 5m | grep -i error
```

## Centralized/aggregated logging

If the cluster ships logs to a backend (Elasticsearch/OpenSearch, Loki,
Cloud Logging, Datadog, Splunk, etc.), prefer it for anything beyond a
quick live check — it retains logs after pod deletion/restart and lets
you query across the whole cluster/time range at once. Typical Loki
query via `logcli`:

```bash
logcli query '{namespace="<namespace>", pod="<pod>"}' --since=1h
```

Check what your cluster uses:
```bash
kubectl get pods -n kube-system | grep -Ei 'fluent|loki|logging|filebeat'
```

## Node-level / kubelet logs (when pod logs aren't enough)

For kubelet or container-runtime level issues (not visible via
`kubectl logs`), SSH to the node and check:

```bash
# systemd-managed kubelet
journalctl -u kubelet -f
journalctl -u kubelet --since "10 min ago"

# containerd
journalctl -u containerd -f
```

## Saving logs for a postmortem/escalation

```bash
kubectl logs <pod> -n <namespace> --previous > /tmp/<pod>-previous.log
kubectl logs <pod> -n <namespace> > /tmp/<pod>-current.log
kubectl describe pod <pod> -n <namespace> > /tmp/<pod>-describe.txt
```
