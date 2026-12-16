import { resolve, sep } from "node:path";
import { app } from "../worker";
import { createSqliteDatabase } from "../worker/db/sqlite";
import type { Env } from "../worker/types";
import { runMigrations } from "./migrations";

const port = Number(process.env.PORT ?? 3000);
const databasePath =
  process.env.DATABASE_PATH ?? resolve(process.cwd(), "data/baby-tracker.db");
const clientRoot = resolve(process.cwd(), "dist");

const database = createSqliteDatabase(databasePath);
runMigrations(database.raw);

const env: Env = { DB: database, EXPORT_TOKEN: process.env.EXPORT_TOKEN };

async function serveClient(pathname: string): Promise<Response> {
  let decodedPath: string;
  try {
    decodedPath = decodeURIComponent(pathname);
  } catch {
    return new Response("Bad request", { status: 400 });
  }

  const requestedPath = resolve(clientRoot, `.${decodedPath}`);
  const isInsideClientRoot =
    requestedPath === clientRoot ||
    requestedPath.startsWith(`${clientRoot}${sep}`);
  const candidate = isInsideClientRoot
    ? Bun.file(requestedPath)
    : Bun.file(resolve(clientRoot, "index.html"));
  const exists =
    isInsideClientRoot && decodedPath !== "/" && (await candidate.exists());
  const file = exists ? candidate : Bun.file(resolve(clientRoot, "index.html"));

  if (!(await file.exists())) {
    return new Response("Frontend build not found. Run `bun run build`.", {
      status: 503,
    });
  }

  return new Response(file, {
    headers: {
      "Cache-Control": decodedPath.startsWith("/assets/")
        ? "public, max-age=31536000, immutable"
        : "no-cache",
    },
  });
}

Bun.serve({
  port,
  fetch: async (request) => {
    const url = new URL(request.url);
    const isApiRequest =
      url.pathname === "/api" || url.pathname.startsWith("/api/");

    if (
      request.method === "GET" &&
      !isApiRequest &&
      url.pathname !== "/health"
    ) {
      return serveClient(url.pathname);
    }

    return app.fetch(request, env);
  },
});

console.log(`Baby Tracker listening on http://localhost:${port}`);
console.log(`SQLite database: ${databasePath}`);
