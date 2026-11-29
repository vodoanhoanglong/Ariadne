#!/bin/sh
# StarRocks không tự chạy script khởi tạo như Postgres: container starrocks-init đợi FE sẵn sàng rồi nạp schema.
set -e
until mysql -h starrocks -P 9030 -uroot -e "SELECT 1" >/dev/null 2>&1; do
  echo "Đợi StarRocks FE…"; sleep 5
done
mysql -h starrocks -P 9030 -uroot < /sql/000_database.sql
mysql -h starrocks -P 9030 -uroot ariadne < /sql/001_runtime.sql
echo "Đã nạp schema StarRocks"
