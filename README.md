# AutoDM

Instagram Comment-to-DM Automation SaaS.

## Prerequisites
- Docker & Docker Compose
- Ngrok

## Local Startup (Single Command)

Since the entire application (Next.js Dashboard, Webhook Worker, Queue Consumer, and Redis) is fully dockerized, you can start the entire stack with a single command!

### 1. Start the Stack
In your terminal, run:
```bash
docker-compose up --build -d
```
*(This starts the Next.js frontend on port 3000, Webhook Worker on port 3001, plus Redis and the background queue).*

### 2. Start Ngrok (To expose the Webhook Worker to Meta)
In a new terminal tab, run:
```bash
ngrok start dev
```
*(Remember to copy the new `https://....ngrok-free.app` URL and update it in your Meta Developer Console if it changes!)*

---

### Viewing Logs
To see what the background processes (like the Queue Consumer sending DMs) are doing:
```bash
# View all logs
docker-compose logs -f

# View only the Queue Consumer
docker-compose logs -f queue-consumer

# View only the Webhook Worker
docker-compose logs -f webhook-worker
```

*Note: The Next.js app in Docker uses the production build. If you plan to actively edit the Next.js UI code and want instant hot-reloading, you should stop the `web` container (`docker-compose stop web`) and run `pnpm dev` locally instead.* 

**To apply your local UI edits to the Docker Dashboard:**
Once you are done making changes to the UI locally and want them to appear when you run the project via Docker, simply rebuild the web container:
```bash
docker-compose up --build -d web
```
*(This command will re-copy your new code into the container, compile a fresh production build, and restart the dashboard seamlessly).* 