# 构建阶段：Node 22 + pnpm 9（锁文件是 pnpm9 格式，pnpm12 会装坏依赖）
FROM node:22-alpine AS build
WORKDIR /app
RUN npm i -g pnpm@9
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
RUN pnpm build

# 运行阶段：Nginx 托管静态文件并反代 /api
FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
