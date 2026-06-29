import "reflect-metadata";
import cookieParser from "cookie-parser";
import { randomUUID } from "node:crypto";
import type { NextFunction, Request, Response } from "express";
import helmet from "helmet";
import { Logger, ValidationPipe } from "@nestjs/common";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";

function parseOrigins(raw: string | undefined): string[] {
  return (raw ?? "")
    .split(",")
    .map((value) => value.trim().replace(/\/+$/, ""))
    .filter(Boolean);
}

async function bootstrap() {
  const app = await NestFactory.create(AppModule, {
    rawBody: true,
    bufferLogs: true,
  });

  // The production container is reached through the bundled reverse proxy.
  // Trust exactly one proxy hop so audit logs and throttling see the client IP.
  app.getHttpAdapter().getInstance().set("trust proxy", 1);

  app.use((request: Request, response: Response, next: NextFunction) => {
    const supplied = request.header("x-request-id");
    const requestId =
      supplied && /^[A-Za-z0-9._:-]{1,128}$/.test(supplied)
        ? supplied
        : randomUUID();
    response.setHeader("X-Request-Id", requestId);
    next();
  });

  app.setGlobalPrefix(process.env.API_PREFIX ?? "api/v1");
  app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
  app.use(cookieParser());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );

  const origins = parseOrigins(process.env.CORS_ORIGINS);
  app.enableCors({
    credentials: true,
    origin(
      origin: string | undefined,
      callback: (error: Error | null, allow?: boolean) => void,
    ) {
      if (!origin || origins.includes(origin.replace(/\/+$/, ""))) {
        callback(null, true);
        return;
      }
      // Do not turn an untrusted Origin into a generic 500. The global
      // OriginGuard returns a structured 403 for state-changing requests,
      // while preflight requests simply receive no CORS permission.
      callback(null, false);
    },
  });

  app.enableShutdownHooks();

  const port = Number(process.env.COMMERCIAL_API_PORT ?? 4101);
  const host = process.env.COMMERCIAL_API_BIND ?? "0.0.0.0";
  await app.listen(port, host);
  Logger.log(`Commercial API listening on http://${host}:${port}`, "Bootstrap");
}

bootstrap().catch((error: unknown) => {
  Logger.error(error, undefined, "Bootstrap");
  process.exit(1);
});
