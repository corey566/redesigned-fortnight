import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { DatabaseService } from "../../database/database.service.js";
import { AuditService } from "../../common/audit.service.js";
import { signPayload } from "../../common/crypto.js";
import type { AuthContext } from "../../common/auth.types.js";
import type { CreateReleaseDto, ReleaseChannel } from "./releases.dto.js";

interface ReleaseRow {
  id: string;
  version: string;
  channel: ReleaseChannel;
  artifactUrl: string;
  artifactSha256: string;
  notes: string;
  minimumVersion: string | null;
  signature: string;
  isPublished: boolean;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

@Injectable()
export class ReleasesService {
  constructor(
    private readonly database: DatabaseService,
    private readonly audit: AuditService,
  ) {}

  async create(dto: CreateReleaseDto, auth: AuthContext) {
    const privateKey = process.env.RELEASE_PRIVATE_KEY ?? process.env.LICENSE_PRIVATE_KEY;
    if (!privateKey) throw new BadRequestException("Release signing key is not configured.");

    const timestamp = new Date();
    const unsigned = {
      product: "SearchWeave" as const,
      version: dto.version,
      channel: dto.channel.toLowerCase(),
      publishedAt: timestamp.toISOString(),
      minimumVersion: dto.minimumVersion,
      artifactUrl: dto.artifactUrl,
      sha256: dto.artifactSha256,
      notes: dto.notes,
    };
    const signature = signPayload(unsigned, privateKey);

    const release = await this.database.one<ReleaseRow>(
      `INSERT INTO "Release"
         (version,channel,"artifactUrl","artifactSha256",notes,"minimumVersion",
          signature,"isPublished","publishedAt","updatedAt")
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,CURRENT_TIMESTAMP)
       RETURNING *`,
      [
        dto.version,
        dto.channel,
        dto.artifactUrl,
        dto.artifactSha256,
        dto.notes,
        dto.minimumVersion ?? null,
        signature,
        Boolean(dto.publish),
        dto.publish ? timestamp : null,
      ],
    );
    if (!release) throw new Error("Release insert failed.");

    await this.audit.record({
      action: "release.create",
      actorUserId: auth.userId,
      targetType: "Release",
      targetId: release.id,
      metadata: { version: release.version, channel: release.channel },
    });
    return release;
  }

  async publish(id: string, auth: AuthContext) {
    const updated = await this.database.one<ReleaseRow>(
      `UPDATE "Release"
       SET "isPublished" = true,
           "publishedAt" = COALESCE("publishedAt", CURRENT_TIMESTAMP),
           "updatedAt" = CURRENT_TIMESTAMP
       WHERE id = $1
       RETURNING *`,
      [id],
    );
    if (!updated) throw new NotFoundException("Release not found.");

    await this.audit.record({
      action: "release.publish",
      actorUserId: auth.userId,
      targetType: "Release",
      targetId: id,
      metadata: { version: updated.version },
    });
    return updated;
  }

  async list(channel?: ReleaseChannel, includeDrafts = false) {
    const result = await this.database.query<ReleaseRow>(
      `SELECT * FROM "Release"
       WHERE ($1::"ReleaseChannel" IS NULL OR channel = $1)
         AND ($2::boolean = true OR "isPublished" = true)
       ORDER BY "publishedAt" DESC NULLS LAST, "createdAt" DESC
       LIMIT 100`,
      [channel ?? null, includeDrafts],
    );
    return result.rows;
  }

  async latest(channel: ReleaseChannel) {
    const release = await this.database.one<ReleaseRow>(
      `SELECT * FROM "Release"
       WHERE channel = $1 AND "isPublished" = true
       ORDER BY "publishedAt" DESC NULLS LAST, "createdAt" DESC
       LIMIT 1`,
      [channel],
    );
    if (!release) throw new NotFoundException("No published release exists for this channel.");

    return {
      product: "SearchWeave",
      version: release.version,
      channel: release.channel.toLowerCase(),
      publishedAt: (release.publishedAt ?? release.createdAt).toISOString(),
      minimumVersion: release.minimumVersion ?? undefined,
      artifactUrl: release.artifactUrl,
      sha256: release.artifactSha256,
      notes: release.notes,
      signature: release.signature,
      publicKey: process.env.RELEASE_PUBLIC_KEY ?? process.env.LICENSE_PUBLIC_KEY,
    };
  }
}
