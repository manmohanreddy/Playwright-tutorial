# Network Troubleshooting Across Pods

A step-by-step approach to diagnosing connectivity issues between pods,
services, and DNS inside a cluster.

## Step 1 — Confirm the pods exist and are Ready

```bash
kubectl get pods -n <namespace> -o wide
```

Note each pod's **IP** and **NODE** — you'll need these to distinguish
"same node" vs "cross node" issues.

## Step 2 — Test raw pod-to-pod connectivity

Get a shell in the source pod, then try reaching the destination pod's IP
directly (bypasses Services/DNS to isolate the problem):

```bash
kubectl exec -it <source-pod> -n <namespace> -- sh

# From inside the pod:
ping -c 3 <dest-pod-ip>
wget -qO- --timeout=3 http://<dest-pod-ip>:<port>
nc -zv <dest-pod-ip> <port>
curl -sv --max-time 3 http://<dest-pod-ip>:<port>/healthz
```

If the pod's image is minimal/distroless and lacks these tools, attach an
ephemeral debug container with networking tools instead:

```bash
kubectl debug -it <source-pod> -n <namespace> \
  --image=nicolaka/netshoot --target=<container> -- sh
```

`nicolaka/netshoot` ships `curl`, `dig`, `nc`, `tcpdump`, `mtr`, `iperf3`,
and most other tools referenced in this doc.

**Interpreting the result:**
- Connection **refused** → something is listening on the wrong port, or
  nothing is listening at all (app not started / crashed / wrong bind
  address — check it binds `0.0.0.0`, not `127.0.0.1`).
- Connection **times out** → likely a `NetworkPolicy` blocking traffic,
  or a CNI/routing problem between nodes.
- Works pod-to-pod-IP but not via the Service → problem is in Service/DNS
  layer, not raw networking (go to Step 3/4).

## Step 3 — Test via the Service (ClusterIP/DNS)

```bash
kubectl get svc -n <namespace>

# From inside a pod, hit the Service DNS name
curl -sv --max-time 3 http://<service-name>.<namespace>.svc.cluster.local:<port>/healthz

# Short form works if caller is in the same namespace
curl -sv --max-time 3 http://<service-name>:<port>/healthz
```

If this fails but the direct pod IP worked in Step 2, check the Service's
endpoints:

```bash
# Does the Service have any endpoints at all?
kubectl get endpoints <service-name> -n <namespace>

# Cross-check the Service's selector against the pod's actual labels
kubectl get svc <service-name> -n <namespace> -o jsonpath='{.spec.selector}'
kubectl get pod <dest-pod> -n <namespace> --show-labels
```

An empty `ENDPOINTS` list almost always means the Service `selector`
doesn't match any pod's labels, or the matching pods aren't `Ready`
(only Ready pods are added as endpoints).

## Step 4 — DNS resolution (CoreDNS)

```bash
# From inside a pod
nslookup <service-name>.<namespace>.svc.cluster.local
dig <service-name>.<namespace>.svc.cluster.local

# Check CoreDNS pods are healthy
kubectl get pods -n kube-system -l k8s-app=kube-dns
kubectl logs -n kube-system -l k8s-app=kube-dns --tail=100

# Check the pod's resolv.conf points at the cluster DNS service
kubectl exec -it <pod> -n <namespace> -- cat /etc/resolv.conf
```

`nameserver` in `/etc/resolv.conf` should match the `kube-dns`/`coredns`
Service's ClusterIP:

```bash
kubectl get svc -n kube-system kube-dns
```

## Step 5 — Check `NetworkPolicy` rules

If direct pod-to-pod connections time out, a `NetworkPolicy` may be
blocking the traffic:

```bash
# List policies in the namespace
kubectl get networkpolicy -n <namespace>

# Inspect a policy's rules
kubectl describe networkpolicy <policy-name> -n <namespace>
```

Things to check:
- Does a policy select the **destination** pod (via `podSelector`) and
  restrict `ingress`? If so, does it explicitly allow traffic from the
  **source** pod's namespace/labels?
- Remember: once *any* `NetworkPolicy` selects a pod for a given
  direction (ingress/egress), that direction defaults to **deny-all**
  except what's explicitly allowed — a missing rule is a block, not a
  no-op.
- Check for a namespace-wide default-deny policy:
  `kubectl get networkpolicy -n <namespace> -o yaml | grep -B5 "podSelector: {}"`

## Step 6 — Cross-node networking / CNI issues

If pods on the **same node** can reach each other but pods on
**different nodes** can't:

```bash
# Confirm which node each pod is on
kubectl get pods -n <namespace> -o wide

# Check CNI pods (Calico/Cilium/Flannel/etc.) are healthy on both nodes
kubectl get pods -n kube-system -o wide | grep -Ei 'calico|cilium|flannel|weave'

# Check for CNI errors
kubectl logs -n kube-system <cni-pod> --tail=100
```

Also check node-level firewall rules (security groups, iptables/nftables)
aren't blocking the CNI's overlay/VXLAN/BGP traffic between nodes —
this is infrastructure-level and outside `kubectl`'s visibility.

## Step 7 — Packet capture (deep dive)

When the above doesn't explain it, capture traffic directly:

```bash
kubectl debug -it <pod> -n <namespace> --image=nicolaka/netshoot --target=<container> -- \
  tcpdump -i any host <dest-ip> and port <port> -nn
```

Run a capture on both source and destination pods simultaneously (two
terminals) to see whether packets leave the source and whether they ever
arrive at the destination — this pinpoints whether the drop is at the
source, in transit, or at the destination.

## Quick checklist for "pod A can't reach pod B"

1. `kubectl get pods -o wide` — both pods `Running` and `Ready`?
2. Exec into A, `curl`/`nc` **B's pod IP** directly — isolates
   Service/DNS from raw networking.
3. If IP works but Service name doesn't — check `kubectl get endpoints`
   and the Service `selector` vs pod labels.
4. Check `NetworkPolicy` objects selecting either pod.
5. Check CoreDNS pods are healthy and `/etc/resolv.conf` is sane.
6. If same-node works but cross-node doesn't — check CNI pod health and
   node-level firewalling.
7. Still stuck — `tcpdump` on both ends.
