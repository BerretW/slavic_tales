FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
# Pro Docker Compose vývoj/preview použijeme dev server, pro produkci by byl build
CMD ["npm", "run", "dev"]