# CampusPrint: one build, three images.
#   api           the API and the virtual printers (Node)
#   student-web   the student site (nginx), port 8080 in docker-compose
#   operator-web  the shop operator site (nginx), port 8081 in docker-compose

FROM node:24-alpine AS build
WORKDIR /app
COPY . .
# `prisma generate` (run on install) needs a database URL but never connects; the real one comes at runtime.
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build npm ci
# Builds client/dist/student and client/dist/operator.
RUN npm run build -w client

FROM build AS api
ENV NODE_ENV=production
WORKDIR /app/server
EXPOSE 5000
# Apply migrations and load the demo data (safe to repeat), then start.
CMD ["sh", "-c", "npx prisma migrate deploy && npx prisma db seed && node --import tsx src/index.ts"]

FROM nginx:1.29-alpine AS student-web
COPY deploy/nginx-student.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/client/dist/student /usr/share/nginx/html

FROM nginx:1.29-alpine AS operator-web
COPY deploy/nginx-operator.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/client/dist/operator /usr/share/nginx/html
