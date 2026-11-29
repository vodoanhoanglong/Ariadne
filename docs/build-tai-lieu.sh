#!/bin/sh
# Bọc docs/tai-lieu.html (nguồn, dạng nội dung trang) thành trang đầy đủ cho Vercel: frontend/public/tai-lieu.html
# Chạy lại mỗi khi sửa docs/tai-lieu.html
cd "$(dirname "$0")/.."
mkdir -p frontend/public
{
  printf '<!doctype html>\n<html lang="vi">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}body{margin:0}</style>\n</head>\n<body>\n'
  cat docs/tai-lieu.html
  printf '\n</body>\n</html>\n'
} > frontend/public/tai-lieu.html
echo "Đã tạo frontend/public/tai-lieu.html"
