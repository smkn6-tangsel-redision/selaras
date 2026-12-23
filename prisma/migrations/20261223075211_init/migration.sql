-- CreateEnum
CREATE TYPE "ThemePreference" AS ENUM ('light', 'dark', 'system');

-- CreateEnum
CREATE TYPE "MoodLevel" AS ENUM ('GREAT', 'GOOD', 'OKAY', 'LOW', 'DRAINED');

-- CreateEnum
CREATE TYPE "ProjectStatus" AS ENUM ('NOT_STARTED', 'IN_PROGRESS', 'COMPLETED');

-- CreateEnum
CREATE TYPE "ReflectionPeriodType" AS ENUM ('WEEKLY', 'MONTHLY');

-- CreateEnum
CREATE TYPE "CharacterTrait" AS ENUM ('DISCIPLINE', 'EMPATHY', 'PATIENCE', 'HONESTY', 'FOCUS', 'GRATITUDE', 'RESILIENCE', 'HUMILITY', 'RESPONSIBILITY');

-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "name" TEXT,
    "passwordHash" TEXT,
    "image" TEXT,
    "emailVerified" TIMESTAMP(3),
    "isGuest" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Account" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "type" TEXT NOT NULL,
    "provider" TEXT NOT NULL,
    "providerAccountId" TEXT NOT NULL,
    "refresh_token" TEXT,
    "access_token" TEXT,
    "expires_at" INTEGER,
    "token_type" TEXT,
    "scope" TEXT,
    "id_token" TEXT,
    "session_state" TEXT,

    CONSTRAINT "Account_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Session" (
    "id" TEXT NOT NULL,
    "sessionToken" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Session_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "VerificationToken" (
    "identifier" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL
);

-- CreateTable
CREATE TABLE "UserSettings" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "theme" "ThemePreference" NOT NULL DEFAULT 'system',
    "modProfessional" BOOLEAN NOT NULL DEFAULT true,
    "modSelfGrowth" BOOLEAN NOT NULL DEFAULT true,
    "modCoding" BOOLEAN NOT NULL DEFAULT true,
    "modHabits" BOOLEAN NOT NULL DEFAULT true,
    "modCharacter" BOOLEAN NOT NULL DEFAULT true,
    "modMindfulness" BOOLEAN NOT NULL DEFAULT true,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "UserSettings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProfessionalCompass" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT 'Kompas 30 Hari',
    "startDate" TEXT NOT NULL,
    "endDate" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "technicalSkills" TEXT[],
    "workAttitudes" TEXT[],
    "initialFears" TEXT NOT NULL DEFAULT '',
    "closingLetter" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProfessionalCompass_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProfessionalDailyLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "energyLevel" INTEGER NOT NULL,
    "mood" "MoodLevel" NOT NULL,
    "learnedToday" TEXT NOT NULL DEFAULT '',
    "smallWin" TEXT NOT NULL DEFAULT '',
    "hardMoment" TEXT NOT NULL DEFAULT '',
    "improvementTomorrow" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ProfessionalDailyLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PortfolioAchievement" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "roleOrContext" TEXT,
    "date" TEXT NOT NULL,
    "skillsUsed" TEXT[],
    "measurableResult" TEXT NOT NULL,
    "link" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PortfolioAchievement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SelfGrowthDailyLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "morningPages" TEXT NOT NULL DEFAULT '',
    "futureSelfVisualization" TEXT NOT NULL DEFAULT '',
    "emotionReflection" TEXT NOT NULL DEFAULT '',
    "gratitudeClosing" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SelfGrowthDailyLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SelfGrowthFocusItem" (
    "id" TEXT NOT NULL,
    "dailyLogId" TEXT NOT NULL,
    "order" INTEGER NOT NULL,
    "text" TEXT NOT NULL DEFAULT '',
    "isDone" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "SelfGrowthFocusItem_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PeriodicReflection" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "periodType" "ReflectionPeriodType" NOT NULL,
    "periodKey" TEXT NOT NULL,
    "growthSummary" TEXT NOT NULL DEFAULT '',
    "emotionalLessons" TEXT NOT NULL DEFAULT '',
    "skillProgress" TEXT NOT NULL DEFAULT '',
    "nextPeriodTarget" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PeriodicReflection_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CodingProject" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "techStack" TEXT[],
    "status" "ProjectStatus" NOT NULL DEFAULT 'NOT_STARTED',
    "progress" INTEGER NOT NULL DEFAULT 0,
    "repoUrl" TEXT,
    "demoUrl" TEXT,
    "targetDate" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CodingProject_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CodingProjectNote" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CodingProjectNote_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Tag" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "color" TEXT,

    CONSTRAINT "Tag_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BugLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "projectId" TEXT,
    "date" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "errorMessage" TEXT NOT NULL,
    "rootCause" TEXT NOT NULL DEFAULT '',
    "solution" TEXT NOT NULL DEFAULT '',
    "codeSnippet" TEXT,
    "codeLanguage" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "BugLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "BugLogTag" (
    "bugLogId" TEXT NOT NULL,
    "tagId" TEXT NOT NULL,

    CONSTRAINT "BugLogTag_pkey" PRIMARY KEY ("bugLogId","tagId")
);

-- CreateTable
CREATE TABLE "SocialButterflyChallenge" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "title" TEXT NOT NULL DEFAULT 'Social Butterfly 30 Hari',
    "startDate" TEXT NOT NULL,
    "endDate" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SocialButterflyChallenge_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SocialButterflyLog" (
    "id" TEXT NOT NULL,
    "challengeId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "greetFirst" BOOLEAN NOT NULL DEFAULT false,
    "askOpenQuestion" BOOLEAN NOT NULL DEFAULT false,
    "activeListening" BOOLEAN NOT NULL DEFAULT false,
    "stayCalmEnergy" BOOLEAN NOT NULL DEFAULT false,
    "note" TEXT,

    CONSTRAINT "SocialButterflyLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AtomicHabit" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT,
    "category" TEXT,
    "color" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "isArchived" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AtomicHabit_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AtomicHabitLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "habitId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "note" TEXT,

    CONSTRAINT "AtomicHabitLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SocialBatteryLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "batteryLevel" INTEGER NOT NULL,
    "mood" "MoodLevel" NOT NULL,
    "energyDrainers" TEXT NOT NULL DEFAULT '',
    "energyGainers" TEXT NOT NULL DEFAULT '',
    "boundaryKept" TEXT NOT NULL DEFAULT '',
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SocialBatteryLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CharacterSnapshot" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "CharacterSnapshot_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CharacterSnapshotScore" (
    "id" TEXT NOT NULL,
    "snapshotId" TEXT NOT NULL,
    "trait" "CharacterTrait" NOT NULL,
    "score" INTEGER NOT NULL,

    CONSTRAINT "CharacterSnapshotScore_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MorningIntention" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "quoteOrPrinciple" TEXT NOT NULL DEFAULT '',
    "morningNote" TEXT NOT NULL DEFAULT '',
    "concreteApplication" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MorningIntention_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "CharacterHabitLog" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "date" TEXT NOT NULL,
    "trait" "CharacterTrait" NOT NULL,
    "completed" BOOLEAN NOT NULL DEFAULT false,
    "actionNote" TEXT NOT NULL DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "CharacterHabitLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "Account_userId_idx" ON "Account"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Account_provider_providerAccountId_key" ON "Account"("provider", "providerAccountId");

-- CreateIndex
CREATE UNIQUE INDEX "Session_sessionToken_key" ON "Session"("sessionToken");

-- CreateIndex
CREATE INDEX "Session_userId_idx" ON "Session"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationToken_token_key" ON "VerificationToken"("token");

-- CreateIndex
CREATE UNIQUE INDEX "VerificationToken_identifier_token_key" ON "VerificationToken"("identifier", "token");

-- CreateIndex
CREATE UNIQUE INDEX "UserSettings_userId_key" ON "UserSettings"("userId");

-- CreateIndex
CREATE INDEX "ProfessionalCompass_userId_isActive_idx" ON "ProfessionalCompass"("userId", "isActive");

-- CreateIndex
CREATE INDEX "ProfessionalDailyLog_userId_date_idx" ON "ProfessionalDailyLog"("userId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "ProfessionalDailyLog_userId_date_key" ON "ProfessionalDailyLog"("userId", "date");

-- CreateIndex
CREATE INDEX "PortfolioAchievement_userId_date_idx" ON "PortfolioAchievement"("userId", "date");

-- CreateIndex
CREATE INDEX "SelfGrowthDailyLog_userId_date_idx" ON "SelfGrowthDailyLog"("userId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "SelfGrowthDailyLog_userId_date_key" ON "SelfGrowthDailyLog"("userId", "date");

-- CreateIndex
CREATE INDEX "SelfGrowthFocusItem_dailyLogId_idx" ON "SelfGrowthFocusItem"("dailyLogId");

-- CreateIndex
CREATE UNIQUE INDEX "SelfGrowthFocusItem_dailyLogId_order_key" ON "SelfGrowthFocusItem"("dailyLogId", "order");

-- CreateIndex
CREATE INDEX "PeriodicReflection_userId_periodType_periodKey_idx" ON "PeriodicReflection"("userId", "periodType", "periodKey");

-- CreateIndex
CREATE UNIQUE INDEX "PeriodicReflection_userId_periodType_periodKey_key" ON "PeriodicReflection"("userId", "periodType", "periodKey");

-- CreateIndex
CREATE INDEX "CodingProject_userId_status_idx" ON "CodingProject"("userId", "status");

-- CreateIndex
CREATE INDEX "CodingProjectNote_userId_date_idx" ON "CodingProjectNote"("userId", "date");

-- CreateIndex
CREATE INDEX "CodingProjectNote_projectId_date_idx" ON "CodingProjectNote"("projectId", "date");

-- CreateIndex
CREATE INDEX "Tag_userId_idx" ON "Tag"("userId");

-- CreateIndex
CREATE UNIQUE INDEX "Tag_userId_name_key" ON "Tag"("userId", "name");

-- CreateIndex
CREATE INDEX "BugLog_userId_date_idx" ON "BugLog"("userId", "date");

-- CreateIndex
CREATE INDEX "BugLog_projectId_idx" ON "BugLog"("projectId");

-- CreateIndex
CREATE INDEX "BugLogTag_tagId_idx" ON "BugLogTag"("tagId");

-- CreateIndex
CREATE INDEX "SocialButterflyChallenge_userId_isActive_idx" ON "SocialButterflyChallenge"("userId", "isActive");

-- CreateIndex
CREATE INDEX "SocialButterflyLog_challengeId_date_idx" ON "SocialButterflyLog"("challengeId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "SocialButterflyLog_challengeId_date_key" ON "SocialButterflyLog"("challengeId", "date");

-- CreateIndex
CREATE INDEX "AtomicHabit_userId_isArchived_sortOrder_idx" ON "AtomicHabit"("userId", "isArchived", "sortOrder");

-- CreateIndex
CREATE INDEX "AtomicHabitLog_userId_date_idx" ON "AtomicHabitLog"("userId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "AtomicHabitLog_habitId_date_key" ON "AtomicHabitLog"("habitId", "date");

-- CreateIndex
CREATE INDEX "SocialBatteryLog_userId_date_idx" ON "SocialBatteryLog"("userId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "SocialBatteryLog_userId_date_key" ON "SocialBatteryLog"("userId", "date");

-- CreateIndex
CREATE INDEX "CharacterSnapshot_userId_date_idx" ON "CharacterSnapshot"("userId", "date");

-- CreateIndex
CREATE INDEX "CharacterSnapshotScore_snapshotId_idx" ON "CharacterSnapshotScore"("snapshotId");

-- CreateIndex
CREATE UNIQUE INDEX "CharacterSnapshotScore_snapshotId_trait_key" ON "CharacterSnapshotScore"("snapshotId", "trait");

-- CreateIndex
CREATE INDEX "MorningIntention_userId_date_idx" ON "MorningIntention"("userId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "MorningIntention_userId_date_key" ON "MorningIntention"("userId", "date");

-- CreateIndex
CREATE INDEX "CharacterHabitLog_userId_date_idx" ON "CharacterHabitLog"("userId", "date");

-- CreateIndex
CREATE UNIQUE INDEX "CharacterHabitLog_userId_date_trait_key" ON "CharacterHabitLog"("userId", "date", "trait");

-- AddForeignKey
ALTER TABLE "Account" ADD CONSTRAINT "Account_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Session" ADD CONSTRAINT "Session_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UserSettings" ADD CONSTRAINT "UserSettings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProfessionalCompass" ADD CONSTRAINT "ProfessionalCompass_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProfessionalDailyLog" ADD CONSTRAINT "ProfessionalDailyLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PortfolioAchievement" ADD CONSTRAINT "PortfolioAchievement_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SelfGrowthDailyLog" ADD CONSTRAINT "SelfGrowthDailyLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SelfGrowthFocusItem" ADD CONSTRAINT "SelfGrowthFocusItem_dailyLogId_fkey" FOREIGN KEY ("dailyLogId") REFERENCES "SelfGrowthDailyLog"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PeriodicReflection" ADD CONSTRAINT "PeriodicReflection_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CodingProject" ADD CONSTRAINT "CodingProject_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CodingProjectNote" ADD CONSTRAINT "CodingProjectNote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CodingProjectNote" ADD CONSTRAINT "CodingProjectNote_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "CodingProject"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tag" ADD CONSTRAINT "Tag_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BugLog" ADD CONSTRAINT "BugLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BugLog" ADD CONSTRAINT "BugLog_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "CodingProject"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BugLogTag" ADD CONSTRAINT "BugLogTag_bugLogId_fkey" FOREIGN KEY ("bugLogId") REFERENCES "BugLog"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "BugLogTag" ADD CONSTRAINT "BugLogTag_tagId_fkey" FOREIGN KEY ("tagId") REFERENCES "Tag"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SocialButterflyChallenge" ADD CONSTRAINT "SocialButterflyChallenge_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SocialButterflyLog" ADD CONSTRAINT "SocialButterflyLog_challengeId_fkey" FOREIGN KEY ("challengeId") REFERENCES "SocialButterflyChallenge"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AtomicHabit" ADD CONSTRAINT "AtomicHabit_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AtomicHabitLog" ADD CONSTRAINT "AtomicHabitLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "AtomicHabitLog" ADD CONSTRAINT "AtomicHabitLog_habitId_fkey" FOREIGN KEY ("habitId") REFERENCES "AtomicHabit"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SocialBatteryLog" ADD CONSTRAINT "SocialBatteryLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterSnapshot" ADD CONSTRAINT "CharacterSnapshot_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterSnapshotScore" ADD CONSTRAINT "CharacterSnapshotScore_snapshotId_fkey" FOREIGN KEY ("snapshotId") REFERENCES "CharacterSnapshot"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MorningIntention" ADD CONSTRAINT "MorningIntention_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "CharacterHabitLog" ADD CONSTRAINT "CharacterHabitLog_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
