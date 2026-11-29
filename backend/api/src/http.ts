/** Router tối giản trên node:http: khớp method + path có tham số (`:id`), trả JSON, CORS cho FE dev */
import type { IncomingMessage, ServerResponse } from "node:http";
import { config } from "./config.js";

export type Ctx = { params: Record<string, string>; query: URLSearchParams; body: unknown };
export type Handler = (ctx: Ctx) => Promise<unknown>;

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

/** Route chưa cài đặt: trả 501 kèm mô tả việc cần làm */
export const todo = (what: string): Handler => async () => {
  throw new HttpError(501, `Chưa cài đặt: ${what}`);
};

type Route = { method: string; parts: string[]; handler: Handler };
const routes: Route[] = [];

export function route(method: string, path: string, handler: Handler) {
  routes.push({ method, parts: path.split("/").filter(Boolean), handler });
}

function match(r: Route, method: string, parts: string[]) {
  if (r.method !== method || r.parts.length !== parts.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < parts.length; i++) {
    if (r.parts[i].startsWith(":")) params[r.parts[i].slice(1)] = decodeURIComponent(parts[i]);
    else if (r.parts[i] !== parts[i]) return null;
  }
  return params;
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  for await (const c of req) chunks.push(c as Buffer);
  if (!chunks.length) return undefined;
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

function send(res: ServerResponse, status: number, data: unknown) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8" });
  res.end(JSON.stringify(data));
}

export async function dispatch(req: IncomingMessage, res: ServerResponse) {
  res.setHeader("access-control-allow-origin", config.corsOrigin);
  res.setHeader("access-control-allow-methods", "GET,POST,PATCH,OPTIONS");
  res.setHeader("access-control-allow-headers", "content-type");
  if (req.method === "OPTIONS") return void res.writeHead(204).end();

  const url = new URL(req.url ?? "/", "http://local");
  const parts = url.pathname.split("/").filter(Boolean);
  for (const r of routes) {
    const params = match(r, req.method ?? "GET", parts);
    if (!params) continue;
    try {
      const body = req.method === "GET" ? undefined : await readBody(req);
      return send(res, 200, await r.handler({ params, query: url.searchParams, body }));
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      return send(res, status, { error: e instanceof Error ? e.message : String(e) });
    }
  }
  send(res, 404, { error: "Không có route này" });
}
