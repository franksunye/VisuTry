-- CreateTable
CREATE TABLE "FaceAnalysisAdmission" (
    "userId" TEXT NOT NULL,
    "clientSubmissionId" VARCHAR(128) NOT NULL,
    "inputDigest" CHAR(64),
    "taskId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FaceAnalysisAdmission_pkey" PRIMARY KEY ("userId","clientSubmissionId")
);

-- CreateIndex
CREATE UNIQUE INDEX "FaceAnalysisAdmission_taskId_key" ON "FaceAnalysisAdmission"("taskId");

-- CreateIndex
CREATE INDEX "FaceAnalysisAdmission_createdAt_idx" ON "FaceAnalysisAdmission"("createdAt");

-- AddForeignKey
ALTER TABLE "FaceAnalysisAdmission" ADD CONSTRAINT "FaceAnalysisAdmission_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
