# syntax=docker/dockerfile:1
# Static site only: Astro builds to dist/, nginx serves it. No secrets go into the image or the build (GIT_SHA is a public commit id).

FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
ARG GIT_SHA=dev
ENV GIT_SHA=$GIT_SHA
RUN npm run build

# The official image, not nginx-unprivileged. It runs as uid 101 on 8080 once 101 owns the pid and cache folders,
# which satisfies the cluster's restricted pod-security defaults.
FROM nginx:stable-alpine AS runtime
USER root
RUN apk upgrade --no-cache && chown -R 101:101 /run /var/cache/nginx
USER 101
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
