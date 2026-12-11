FROM node:24-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY index.html vite.config.ts tsconfig.json tsconfig.app.json tsconfig.node.json ./
COPY public ./public
COPY src ./src

# Bake API settings into the production bundle
ARG VITE_API_BASE_URL=
ARG VITE_API_PORT=3000
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_API_PORT=$VITE_API_PORT

RUN npm run build

FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
