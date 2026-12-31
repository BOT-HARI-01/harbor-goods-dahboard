import { readFileSync } from "node:fs";
import { join } from "node:path";
import { PrismaClient } from "@prisma/client";
import { parseOrdersCsv } from "../src/lib/domain/import";

const prisma = new PrismaClient();
const CHUNK_SIZE = 1000;

async function main() {
  const csvPath = join(process.cwd(), "data", "orders.csv");
  const csv = readFileSync(csvPath, "utf8");
  const { orders, summary } = parseOrdersCsv(csv);

  const chunks = [];
  for (let index = 0; index < orders.length; index += CHUNK_SIZE) {
    chunks.push(orders.slice(index, index + CHUNK_SIZE));
  }

  const report = {
    sourceRows: summary.totalRows,
    importedOrders: summary.uniqueOrders,
    duplicateRows: summary.duplicateRows,
    blankCityOrders: summary.blankCityOrders,
  };

  await prisma.$transaction([
    prisma.order.deleteMany(),
    ...chunks.map((chunk) => prisma.order.createMany({ data: chunk })),
    prisma.importReport.upsert({
      where: { id: 1 },
      create: { id: 1, ...report },
      update: report,
    }),
  ]);

  console.log(`Source rows: ${summary.totalRows}`);
  console.log(`Imported orders: ${summary.uniqueOrders}`);
  console.log(`Exact duplicate rows skipped: ${summary.duplicateRows}`);
  console.log(`Orders with no city: ${summary.blankCityOrders}`);
  console.log(`Order dates: ${summary.dateFrom} to ${summary.dateTo}`);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
