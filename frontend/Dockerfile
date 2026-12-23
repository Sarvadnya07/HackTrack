FROM node:22-alpine

WORKDIR /app
RUN chown node:node /app

# Install dependencies strictly from lockfile as the unprivileged node user.
COPY --chown=node:node package.json package-lock.json ./
USER node
RUN npm ci

# Copy frontend source (excludes .env*, node_modules, .next via frontend/.dockerignore).
COPY --chown=node:node . .

EXPOSE 3000

CMD ["npm", "run", "dev"]
