# Compile Tailwind CSS, then serve static files with nginx
FROM node:24-alpine AS build

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY src ./src
COPY index.html ./
COPY js ./js
COPY favicon.svg ./

# Rewrite default API URL baked into config.js (browser calls host-mapped backend)
# Static nginx image; browser derives API host from location.hostname (port 3001).
# FREEFOOD_API_BASE_URL is optional and only used if you inject a window override later.
ARG FREEFOOD_API_BASE_URL=
RUN npm run build:css

FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/index.html /usr/share/nginx/html/index.html
COPY --from=build /app/favicon.svg /usr/share/nginx/html/favicon.svg
COPY --from=build /app/js /usr/share/nginx/html/js
COPY --from=build /app/css /usr/share/nginx/html/css

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
