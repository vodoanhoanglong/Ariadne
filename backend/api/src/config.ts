/** Cấu hình đọc từ biến môi trường (xem .env.example) */
export const config = {
  port: Number(process.env.PORT ?? 8080),
  pgUrl: process.env.PG_URL ?? "postgres://ariadne:ariadne@localhost:5432/ariadne",
  sr: {
    host: process.env.SR_HOST ?? "localhost",
    port: Number(process.env.SR_PORT ?? 9030),
    user: process.env.SR_USER ?? "root",
    password: process.env.SR_PASSWORD ?? "",
    database: process.env.SR_DB ?? "ariadne",
  },
  corsOrigin: process.env.CORS_ORIGIN ?? "http://localhost:5173",
};
