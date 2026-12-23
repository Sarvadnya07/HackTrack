FROM node:22-alpine

WORKDIR /app

# Install dependencies strictly from lockfile.
COPY package.json package-lock.json ./
RUN npm ci

# Copy frontend source (excludes .env*, node_modules, .next via frontend/.dockerignore).
COPY . .

EXPOSE 3000

CMD ["npm", "run", "dev"]
