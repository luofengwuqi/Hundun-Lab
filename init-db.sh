#!/usr/bin/env bash
# 初始化 Hundun Lab 数据库（幂等，可重复执行）
# 用法：先 `docker compose up -d` 等 MySQL 就绪，再 `./init-db.sh`
set -euo pipefail

set -a
source .env
set +a

echo "==> 依次执行 db/ 下的 schema 与 seed 脚本"
for f in db/0[0-9]_*.sql db/1[0-9]_*.sql; do
  [ -f "$f" ] || continue
  echo "  -> $f"
  docker compose exec -T mysql mysql -uroot -p"$MYSQL_ROOT_PASSWORD" hundun_lab < "$f"
done
echo "==> 完成"
