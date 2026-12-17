# M.GH.AL WebPilot self-hosted browser + remote MCP image.
FROM mcr.microsoft.com/playwright:v1.57.0-noble

WORKDIR /app
COPY package*.json ./
RUN npm install --legacy-peer-deps --no-audit --no-fund
COPY tsconfig.json ./
COPY src ./src
RUN npm run build && npx agent-browser install

ENV NODE_ENV=production
ENV MCP_HOST=0.0.0.0
ENV MCP_PORT=3000
ENV BROWSER_HEADLESS=true
EXPOSE 3000

# Set MCP_AUTH_TOKEN and MCP_ALLOWED_HOSTS in the deployment environment.
CMD ["npm", "run", "start:http"]
