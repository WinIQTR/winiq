-- CreateEnum
CREATE TYPE "TransferDirection" AS ENUM ('IN', 'OUT');

-- CreateTable
CREATE TABLE "TeamCoach" (
    "id" SERIAL NOT NULL,
    "teamId" INTEGER NOT NULL,
    "apiId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "firstName" TEXT,
    "lastName" TEXT,
    "nationality" TEXT,
    "photoUrl" TEXT,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "sourceUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TeamCoach_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TeamTransfer" (
    "id" SERIAL NOT NULL,
    "teamId" INTEGER NOT NULL,
    "playerApiId" INTEGER NOT NULL DEFAULT 0,
    "playerId" INTEGER,
    "playerName" TEXT NOT NULL,
    "direction" "TransferDirection" NOT NULL,
    "fromTeamName" TEXT,
    "toTeamName" TEXT,
    "transferDate" TIMESTAMP(3) NOT NULL,
    "transferType" TEXT,
    "sourceUpdatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "TeamTransfer_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "TeamCoach_apiId_key" ON "TeamCoach"("apiId");

-- CreateIndex
CREATE INDEX "TeamCoach_teamId_endDate_idx" ON "TeamCoach"("teamId", "endDate");

-- CreateIndex
CREATE INDEX "TeamCoach_teamId_startDate_idx" ON "TeamCoach"("teamId", "startDate");

-- CreateIndex
CREATE INDEX "TeamTransfer_teamId_transferDate_idx" ON "TeamTransfer"("teamId", "transferDate");

-- CreateIndex
CREATE INDEX "TeamTransfer_playerId_idx" ON "TeamTransfer"("playerId");

-- CreateIndex
CREATE UNIQUE INDEX "TeamTransfer_teamId_playerApiId_transferDate_direction_key" ON "TeamTransfer"("teamId", "playerApiId", "transferDate", "direction");

-- AddForeignKey
ALTER TABLE "TeamCoach" ADD CONSTRAINT "TeamCoach_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamTransfer" ADD CONSTRAINT "TeamTransfer_teamId_fkey" FOREIGN KEY ("teamId") REFERENCES "Team"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TeamTransfer" ADD CONSTRAINT "TeamTransfer_playerId_fkey" FOREIGN KEY ("playerId") REFERENCES "Player"("id") ON DELETE SET NULL ON UPDATE CASCADE;
