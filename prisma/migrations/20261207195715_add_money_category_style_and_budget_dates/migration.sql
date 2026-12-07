-- AlterTable
ALTER TABLE "Budget" ADD COLUMN     "endDate" TIMESTAMP(3),
ADD COLUMN     "name" TEXT,
ADD COLUMN     "startDate" TIMESTAMP(3);

-- AlterTable
ALTER TABLE "FinancialCategory" ADD COLUMN     "color" TEXT,
ADD COLUMN     "icon" TEXT;
