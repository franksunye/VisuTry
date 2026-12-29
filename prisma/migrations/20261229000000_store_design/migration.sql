-- Existing Store and Campaign rows stay on the legacy renderer until explicit publication.
CREATE TABLE "StoreDesign" (
  "merchantId" TEXT NOT NULL,
  "experienceId" TEXT NOT NULL,
  "draft" JSONB NOT NULL,
  "draftVersion" INTEGER NOT NULL CHECK ("draftVersion" > 0),
  "publishedVersion" INTEGER,
  "syncPending" BOOLEAN NOT NULL DEFAULT false,
  "updatedBy" TEXT NOT NULL,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "StoreDesign_pkey" PRIMARY KEY ("experienceId","merchantId"),
  CONSTRAINT "StoreDesign_experienceId_merchantId_fkey"
    FOREIGN KEY ("experienceId","merchantId") REFERENCES "Experience"("id","merchantId")
    ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE TABLE "StoreDesignRevision" (
  "merchantId" TEXT NOT NULL,
  "experienceId" TEXT NOT NULL,
  "version" INTEGER NOT NULL CHECK ("version" > 0),
  "schemaVersion" INTEGER NOT NULL DEFAULT 1,
  "themeVersion" INTEGER NOT NULL DEFAULT 1,
  "design" JSONB NOT NULL,
  "requestId" UUID NOT NULL,
  "requestHash" TEXT NOT NULL,
  "publishedBy" TEXT NOT NULL,
  "publishedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "StoreDesignRevision_pkey" PRIMARY KEY ("experienceId","merchantId","version"),
  CONSTRAINT "StoreDesignRevision_experienceId_merchantId_fkey"
    FOREIGN KEY ("experienceId","merchantId") REFERENCES "StoreDesign"("experienceId","merchantId")
    ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "StoreDesignRevision_request_key"
  ON "StoreDesignRevision"("experienceId","merchantId","requestId");
ALTER TABLE "StoreDesign" ADD CONSTRAINT "StoreDesign_experienceId_merchantId_publishedVersion_fkey"
  FOREIGN KEY ("experienceId","merchantId","publishedVersion")
  REFERENCES "StoreDesignRevision"("experienceId","merchantId","version")
  ON DELETE NO ACTION ON UPDATE NO ACTION;

CREATE TABLE "StoreDesignAsset" (
  "id" UUID PRIMARY KEY,
  "merchantId" TEXT NOT NULL,
  "experienceId" TEXT NOT NULL,
  "kind" TEXT NOT NULL CHECK ("kind" IN ('hero','logo')),
  "mime" TEXT NOT NULL CHECK ("mime" IN ('image/jpeg','image/png','image/webp')),
  "bytes" BYTEA NOT NULL,
  "size" INTEGER NOT NULL CHECK ("size" BETWEEN 1 AND 4194304 AND "size" = octet_length("bytes")),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "publishedAt" TIMESTAMP(3),
  FOREIGN KEY ("experienceId","merchantId") REFERENCES "Experience"("id","merchantId")
    ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "StoreDesignAsset_merchantId_experienceId_createdAt_idx"
  ON "StoreDesignAsset"("merchantId","experienceId","createdAt");
