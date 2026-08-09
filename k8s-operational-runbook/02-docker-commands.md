# Docker Commands

Common Docker commands for building, running, and inspecting containers —
useful both for local reproduction of a workload and for nodes/hosts still
running the Docker (or Docker-compatible) runtime directly.

> Note: Most managed Kubernetes clusters now run `containerd` instead of
> Docker as the node runtime. If `docker ps` doesn't show your pods'
> containers on a node, see [`crictl` equivalents](#no-docker-on-the-node-use-crictl)
> at the bottom of this doc.

## Images

```bash
# Build an image from a Dockerfile in the current directory
docker build -t <image>:<tag> .

# List local images
docker images

# Pull / push
docker pull <image>:<tag>
docker push <image>:<tag>

# Remove an image
docker rmi <image>:<tag>

# Inspect image metadata (entrypoint, env, layers, exposed ports)
docker inspect <image>:<tag>

# Show layer history and sizes (useful for shrinking images)
docker history <image>:<tag>
```

## Running & managing containers

```bash
# Run a container interactively
docker run -it --rm <image>:<tag> sh

# Run detached, with port mapping and env vars
docker run -d --name <name> -p 8080:80 -e KEY=value <image>:<tag>

# List running containers
docker ps

# List all containers, including stopped
docker ps -a

# Stop / start / restart
docker stop <container>
docker start <container>
docker restart <container>

# Remove a stopped container
docker rm <container>

# Force-remove a running container
docker rm -f <container>
```

## Inspecting a running container

```bash
# Full metadata: mounts, network settings, env, resource limits
docker inspect <container>

# Live resource usage (CPU, memory, network I/O)
docker stats <container>

# Process list inside the container
docker top <container>

# Get a shell inside a running container
docker exec -it <container> sh
# or, if the image has bash:
docker exec -it <container> bash

# Run a one-off command inside a running container
docker exec <container> env
```

## Logs

```bash
# Full logs
docker logs <container>

# Stream logs live
docker logs -f <container>

# Last 100 lines with timestamps
docker logs --tail 100 -t <container>

# Logs since a given time
docker logs --since 10m <container>
```

## Networking

```bash
# List networks
docker network ls

# Inspect a network (connected containers, subnet, gateway)
docker network inspect <network>

# Connect/disconnect a running container to/from a network
docker network connect <network> <container>
docker network disconnect <network> <container>

# Test connectivity from inside a container
docker exec <container> ping -c 3 <other-container-or-ip>
docker exec <container> wget -qO- http://<host>:<port>
docker exec <container> nc -zv <host> <port>
```

## Volumes

```bash
docker volume ls
docker volume inspect <volume>
docker volume rm <volume>
```

## Cleanup (mutating, use with care)

```bash
# Remove all stopped containers
docker container prune

# Remove unused images
docker image prune -a

# Remove everything unused: containers, networks, images, build cache
docker system prune -a --volumes
```

> **Warning:** `docker system prune -a --volumes` deletes unused volumes —
> double-check nothing important is only referenced by a stopped container
> before running it.

## No Docker on the node? Use `crictl`

Most modern clusters use `containerd`/`CRI-O`, so `docker ps` won't see
pod containers on the node. `crictl` is the CRI-compatible equivalent:

```bash
# List containers (like `docker ps`)
crictl ps -a

# List images
crictl images

# Logs for a container
crictl logs <container-id>

# Inspect a container
crictl inspect <container-id>

# Shell into a container
crictl exec -it <container-id> sh

# List pods as the runtime sees them
crictl pods
```
