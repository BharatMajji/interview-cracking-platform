// src/db.js — a single, shared Prisma Client instance for the whole app.
//
// WHY a single instance? Creating a new PrismaClient on every request would
// open too many database connections and crash under load. So we create it
// ONCE here and import it wherever we need the database.

const { PrismaClient } = require('@prisma/client');

// `log` prints the SQL queries Prisma runs — great for learning what's
// happening under the hood. Remove 'query' later if it's too noisy.
const prisma = new PrismaClient({
  log: ['query', 'warn', 'error'],
});

module.exports = prisma;
