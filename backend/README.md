# Ariadne BE (khung)

> **Phạm vi lần nộp này:** chỉ là **khung** để mở rộng sau. Chưa chạy thử, các route nghiệp vụ trả `501 Chưa cài đặt`.
> Sản phẩm nộp bài là `frontend/` chạy bằng **mock data** (https://ariadne-drab.vercel.app), không cần BE.

## Có gì

| Thành phần | Nội dung |
|---|---|
| `docker-compose.yml` | `postgres` (catalog), `starrocks` all-in-one (runtime), `starrocks-init` (nạp schema), `api` |
| `db/postgres/001_catalog.sql` | Schema catalog: team, component, flow, flow_step, step_edge. Postgres tự chạy khi tạo volume lần đầu |
| `db/starrocks/*.sql`, `init.sh` | Database `ariadne`, bảng `journey`, `journey_step_event` (cột `calls` JSON kèm `retries`) |
| `api/` | Node 22 + TypeScript, router tối giản trên `node:http`, pool Postgres (`pg`) và StarRocks (`mysql2`), `GET /health`, khai báo đủ route FE gọi |

## Route

Đúng hợp đồng FE (`frontend/src/api/client.ts`, kiểu trả về trong `frontend/src/types.ts`).

| Method | Path | Trạng thái |
|---|---|---|
| GET | `/health` | Có: kiểm tra kết nối 2 DB |
| GET | `/api/catalog` | 501 |
| GET | `/api/flows/:code/versions/:ver` | 501 |
| POST | `/api/flows/:code/versions/:ver/publish` | 501 |
| PATCH | `/api/teams/:code`, `/api/components/:code` | 501 |
| GET | `/api/journeys?mode=&q=&from=&to=`, `/api/journeys/recent` | 501 |
| GET | `/api/journeys/:id`, `/api/journeys/:id/agent` | 501 |
| POST | `/api/events` | 501 (bắn thử event ở local khi chưa có Kafka) |

## Chạy local (khi đã cài đặt route)

```bash
cd backend
docker compose up --build          # postgres :5432, starrocks :9030 (UI :8030), api :8080
```

Nối FE vào API local:

```bash
cd frontend
VITE_API=http VITE_API_BASE=http://localhost:8080 npm run dev
```

Chạy API ngoài Docker (DB vẫn trong Docker): `cd backend/api && cp .env.example .env && npm install && npm run dev`.

StarRocks all-in-one cần khoảng 4–6 GB RAM cho Docker; lần đầu tải image vài GB.

## Việc tiếp theo

1. Seed: nạp các ca mẫu trong `frontend/src/api/mock/data.ts` vào 2 DB để local giống bản Vercel.
2. Cài đặt route catalog (Postgres) và hành trình (StarRocks, luôn lọc `journey_dt`).
3. Dùng lại `frontend/src/domain/evaluate.ts` và `calls.ts` cho phần tính trạng thái (port sang hoặc tách package dùng chung).
4. `POST /api/events`: kiểm chuẩn `ariadne.step.v1`, ghi `journey_step_event` (+ `journey` khi `isInit`).
5. Bản thật: Kafka + 2 Routine Load thay cho `POST /api/events`; đăng nhập; agent bằng LLM.
