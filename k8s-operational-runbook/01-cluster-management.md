# Cluster Management (`kubectl`)

Core commands for inspecting and managing a Kubernetes cluster.

## Context & config

```bash
# List available contexts (clusters/users you can switch between)
kubectl config get-contexts

# Show the context currently in use
kubectl config current-context

# Switch context
kubectl config use-context <context-name>

# Show full merged kubeconfig
kubectl config view

# Point kubectl at a specific namespace by default (avoids -n everywhere)
kubectl config set-context --current --namespace=<namespace>
```

## Cluster & node health

```bash
# Basic cluster info (API server, DNS endpoints)
kubectl cluster-info

# Node list with status/role/version
kubectl get nodes -o wide

# Detailed node info: capacity, allocatable resources, conditions, events
kubectl describe node <node>

# Resource usage per node (requires metrics-server)
kubectl top nodes

# Resource usage per pod (requires metrics-server)
kubectl top pods -n <namespace>
```

## Namespaces

```bash
kubectl get namespaces
kubectl create namespace <namespace>          # (mutating)
kubectl delete namespace <namespace>          # (mutating, destructive)
```

## Viewing resources

```bash
# Pods in a namespace
kubectl get pods -n <namespace>

# Pods across all namespaces, with node placement
kubectl get pods -A -o wide

# Any resource type: deployments, services, configmaps, secrets, etc.
kubectl get deployments,services,configmaps -n <namespace>

# Full YAML for a resource (ground truth for its current spec/status)
kubectl get pod <pod> -n <namespace> -o yaml

# Watch resources change in real time
kubectl get pods -n <namespace> -w

# Human-readable status, events, container states
kubectl describe pod <pod> -n <namespace>
```

## Deployments & rollouts

```bash
kubectl get deployments -n <namespace>

# Rollout status / history
kubectl rollout status deployment/<name> -n <namespace>
kubectl rollout history deployment/<name> -n <namespace>

# Roll back to the previous revision (mutating)
kubectl rollout undo deployment/<name> -n <namespace>

# Roll back to a specific revision (mutating)
kubectl rollout undo deployment/<name> -n <namespace> --to-revision=<n>

# Restart all pods in a deployment (mutating) — safe way to force a re-pull
# or recover from a stuck state without changing the spec
kubectl rollout restart deployment/<name> -n <namespace>

# Scale a deployment (mutating)
kubectl scale deployment/<name> -n <namespace> --replicas=<n>
```

## Editing & applying config (mutating)

```bash
# Apply a manifest (create or update)
kubectl apply -f <file-or-dir>

# Live-edit a resource in $EDITOR
kubectl edit deployment/<name> -n <namespace>

# Patch a resource in place
kubectl patch deployment/<name> -n <namespace> \
  -p '{"spec":{"replicas":3}}'

# Delete a resource — ALWAYS confirm namespace/name before running
kubectl delete pod <pod> -n <namespace>
```

## Events (cluster-wide activity feed)

```bash
# All events, oldest first
kubectl get events -A --sort-by=.metadata.creationTimestamp

# Events for a specific namespace, newest last
kubectl get events -n <namespace> --sort-by=.metadata.creationTimestamp

# Only warnings (scheduling failures, probe failures, etc.)
kubectl get events -n <namespace> --field-selector type=Warning
```

## Node maintenance (mutating, use with care)

```bash
# Mark a node unschedulable before maintenance
kubectl cordon <node>

# Evict pods off a node gracefully (respects PodDisruptionBudgets)
kubectl drain <node> --ignore-daemonsets --delete-emptydir-data

# Bring a node back into rotation
kubectl uncordon <node>
```

> **Warning:** `drain` and `delete` are disruptive. Confirm you're on the
> intended cluster/context (`kubectl config current-context`) and namespace
> before running them against production.
