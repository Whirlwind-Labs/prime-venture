# Prime Venture - VM Deployment Guide

This document outlines the architecture, constraints, and operational steps for deploying and maintaining the Prime Venture application on the shared `mail9-vm` infrastructure.

## Application Architecture on VM

The application is deployed using Docker Compose with an independent containerized PostgreSQL database.

**Domain:** `https://primeview.whirlwindapps.com/`

**Docker Stack Containers:**
1. `primeventure_nginx` (Serves static Frontend & Reverse Proxies API)
2. `primeventure_app` (Node.js Express Backend API)
3. `primeventure_db` (PostgreSQL Database)

---

## ⚠️ Critical Shared Infrastructure Rules

Because `mail9-vm` hosts multiple independent projects (e.g., SEO Gap, Pickle Panga), STRICT isolation rules must be followed to avoid bringing down other active environments.

1. **Port Assignments:**
   - The Prime Venture docker stack exposes **only one** port to the VM host: **`8092`**.
   - Do NOT use port `80`, `8080`, `8090`, or `5432` on the VM host as these are occupied by other projects.
   - Internal docker-to-docker communication (like `primeventure_app` talking to `primeventure_db` on internal 5432) is safe because it is isolated on the docker network.

2. **Network Isolation:**
   - Prime Venture runs on its own dedicated Docker network named `primeventure_net`.
   - The subnet is **`10.9.0.0/16`** to avoid IP overlap with default Docker bridge networks and other projects (e.g., `10.8.0.0/16` is used elsewhere).
   - Container IPs are statically assigned:
     - Nginx: `10.9.0.10`
     - Backend App: `10.9.0.11`
     - Database: `10.9.0.12`

3. **External Nginx Proxy & SSL:**
   - The VM runs a main Nginx instance (`sudo systemctl status nginx`) that acts as the entry point for all domains.
   - Prime Venture's external traffic is routed via `/etc/nginx/sites-enabled/primeview.conf` which reverse proxies `primeview.whirlwindapps.com` to `http://127.0.0.1:8092`.
   - SSL certificates are managed centrally on the VM by Certbot at `/etc/letsencrypt/live/primeview.whirlwindapps.com/`.

---

## Deployment Process

Deployments are fully automated using the `deploy.ps1` PowerShell script located in the project root.

### 1. Pre-requisites
- You must have the `gcloud CLI` installed and authenticated on your local machine.
- Your Google Cloud SSH keys must be configured for the `mail9-vm` (Project: `mail9-stack-5057`, Zone: `us-central1-a`).
- The necessary API credentials must be manually placed inside `/home/infin/prime-venture/backend/.env` on the VM. (Do NOT commit this to Git).

### 2. Running the Deployment
On your local Windows machine, open PowerShell in the project directory and run:

```powershell
.\deploy.ps1
```

**What the script does:**
1. Generates a tarball (`deploy-primeventure.tar.gz`) containing only necessary source code (respecting `.dockerignore`).
2. Uploads the tarball to the VM via `gcloud compute scp`.
3. SSHs into the VM to extract the tarball into `/home/infin/prime-venture`.
4. Runs `docker compose build --no-cache` to force rebuild the containers.
5. Runs `docker compose up -d` to restart the application stack.
6. Waits for the Database container to boot, then runs `npx prisma db push` inside the backend container to apply any database schema changes.

---

## Prisma Database Management

Prime Venture uses Prisma v7. Because standard Alpine Node containers cannot run TypeScript config files natively out-of-the-box, the following workaround is actively used:
- The schema file (`backend/prisma/schema.prisma`) **does not** contain the `url = env("DATABASE_URL")` string, as Prisma 7 forbids this.
- Instead, a vanilla JavaScript config file (`backend/prisma.config.js`) reads the environment variable and exports it in CommonJS format for the container to parse.

**Running manual DB migrations from the VM:**
```bash
sudo docker exec primeventure_app npx prisma db push
```

---

## Troubleshooting Guide

### 1. 502 Bad Gateway on `primeview.whirlwindapps.com`
This means the VM's main Nginx server is working, but the Docker container is failing or down.
- **Check if containers are running:** `sudo docker ps | grep primeventure`
- **Check Nginx logs inside Docker:** `sudo docker logs primeventure_nginx`
- **Check Backend logs:** `sudo docker logs primeventure_app`

### 2. Updates Aren't Showing / Old Code is Running 
Docker might be using heavily cached layers. Running `.\deploy.ps1` forces a `--no-cache` build, but you can manually recreate containers on the VM:
```bash
cd /home/infin/prime-venture
sudo docker compose down
sudo docker compose build --no-cache
sudo docker compose up -d
```

### 3. Missing API Data
If the social media platforms are returning empty data on the frontend or the backend health check fails:
- Check the `.env` file exists on the VM: `sudo cat /home/infin/prime-venture/backend/.env`
- Ensure all tokens (Meta, LinkedIn, YouTube) are valid and have not expired.
- Restart the backend to ingest the new `.env`: `sudo docker restart primeventure_app`
