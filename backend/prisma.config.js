import "dotenv/config";

// CommonJS export format for basic Node.js execution compatible with Prisma 7 config resolution
export default {
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: process.env["DATABASE_URL"],
  },
};
