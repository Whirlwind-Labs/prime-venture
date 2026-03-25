# Ensure running in project root
$ProjectRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $ProjectRoot

Write-Host "Creating deployment package..." -ForegroundColor Cyan
# Uses native tar on Windows 10+
tar -czf deploy-primeventure.tar.gz --exclude=node_modules --exclude=.git --exclude=.env -C "." .

Write-Host "Uploading .env to VM..." -ForegroundColor Cyan
gcloud compute scp backend/.env infin@mail9-vm:/home/infin/prime-venture/backend/.env --project mail9-stack-5057 --zone us-central1-a --quiet

Write-Host "Uploading to mail9-vm..." -ForegroundColor Cyan
gcloud compute scp deploy-primeventure.tar.gz infin@mail9-vm:/tmp/deploy-primeventure.tar.gz --project mail9-stack-5057 --zone us-central1-a --quiet

Write-Host "Extracting and building on VM..." -ForegroundColor Cyan
$Command = "mkdir -p /home/infin/prime-venture && sudo tar -xzf /tmp/deploy-primeventure.tar.gz -C /home/infin/prime-venture --no-same-owner && cd /home/infin/prime-venture && sudo docker compose -f docker-compose.prod.yml build --no-cache && sudo docker compose -f docker-compose.prod.yml up -d --remove-orphans"
gcloud compute ssh infin@mail9-vm --project mail9-stack-5057 --zone us-central1-a --command $Command

Write-Host "Wait 10 seconds for DB..."
Start-Sleep -Seconds 10
Write-Host "Generating Prisma Client and pushing database schema..." -ForegroundColor Cyan
$PrismaCommand = "cd /home/infin/prime-venture && sudo docker exec primeventure_app npx prisma db push"
gcloud compute ssh infin@mail9-vm --project mail9-stack-5057 --zone us-central1-a --command $PrismaCommand

Write-Host "Deployment complete! Application should be available on VM port 8092" -ForegroundColor Green
Write-Host "Make sure you copy Backend .env variables into /home/infin/prime-venture/backend/.env on the VM." -ForegroundColor Yellow
Write-Host "Run this to create GCP Firewall rule if you haven't already:" -ForegroundColor Yellow
Write-Host "gcloud compute firewall-rules create allow-http-8092 --project mail9-stack-5057 --direction=INGRESS --priority=1000 --network=default --action=ALLOW --rules=tcp:8092 --source-ranges=0.0.0.0/0"
