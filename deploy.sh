#!/bin/bash
# Đưa lịch từ máy Mac lên VPS. Dùng cho cả lần đầu và các lần cập nhật.
#   ./deploy.sh root@IP_VPS
# Cổng và mật khẩu lấy từ docker-compose.yml. Không bao giờ chép thư mục data.
set -euo pipefail
cd "$(dirname "$0")"

HOST="${1:-}"
DIR=/opt/lich
if [ -z "$HOST" ]; then echo "Cách dùng: ./deploy.sh root@IP_VPS"; exit 1; fi
if ! grep -Eq 'FINANCE_PASSWORD=[^$[:space:]]' docker-compose.yml; then
  echo "Hãy đặt FINANCE_PASSWORD trong docker-compose.yml trước."; exit 1
fi

# Giữ một kết nối để chỉ hỏi mật khẩu SSH một lần
SOCK="/tmp/lich-deploy-$$"
OPTS="-o ControlMaster=auto -o ControlPath=$SOCK -o ControlPersist=600"
trap 'ssh $OPTS -O exit "$HOST" >/dev/null 2>&1 || true' EXIT

echo "1/3 Kết nối $HOST"
if ! ssh -n $OPTS "$HOST" "mkdir -p $DIR/data"; then
  echo "Không kết nối được hoặc không tạo được $DIR."; exit 1
fi
if ! ssh -n $OPTS "$HOST" "docker compose version >/dev/null 2>&1"; then
  echo "VPS chưa có Docker. Đăng nhập VPS và chạy: curl -fsSL https://get.docker.com | sh"
  echo "Sau đó chạy lại lệnh này."; exit 1
fi

echo "2/3 Chép mã (không chép dữ liệu)"
COPYFILE_DISABLE=1 tar -czf - --exclude node_modules --exclude dist --exclude '*.db' --exclude '*.db-*' --exclude .DS_Store \
  Dockerfile docker-compose.yml .dockerignore server client | ssh $OPTS "$HOST" "tar -xzf - -C $DIR && chmod 600 $DIR/docker-compose.yml"

echo "3/3 Dựng và khởi động (lần đầu mất vài phút)"
ssh -n $OPTS "$HOST" "set -e; cd $DIR
  docker compose build
  docker compose stop
  if ls data/*.db >/dev/null 2>&1; then mkdir -p backup; cp -r data backup/\$(date +%Y%m%d-%H%M%S); echo 'Đã sao lưu dữ liệu vào $DIR/backup'; fi
  docker compose up -d"
CHECK="$(ssh -n $OPTS "$HOST" "cd $DIR; P=\$(docker compose port app 4000 | sed 's/.*://'); for i in 1 2 3 4 5 6 7 8 9 10; do curl -fs http://localhost:\$P/api/customers >/dev/null && echo ok:\$P && exit 0; sleep 1; done; docker compose logs --tail 30" || true)"
case "$CHECK" in
  ok:80) echo "Xong. Mở http://${HOST#*@}";;
  ok:*) echo "Xong. Mở http://${HOST#*@}:${CHECK#ok:}";;
  *) echo "Ứng dụng chưa phản hồi. Log:"; echo "$CHECK"; exit 1;;
esac
