import { DrizzleModule } from '@nestjs/drizzle';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';

export type Database = NodePgDatabase;

export const migrationsFolder = new URL('../../drizzle', import.meta.url).pathname;

export function createDatabase(): Database {
  return drizzle({ connection: process.env.DATABASE_URL! });
}

// Las migraciones corren al arrancar: el evaluador levanta la API y el esquema queda creado.
export const DatabaseModule = DrizzleModule.forRootAsync({
  useFactory: async () => {
    const db = createDatabase();
    await migrate(db, { migrationsFolder });
    return { db };
  },
});
