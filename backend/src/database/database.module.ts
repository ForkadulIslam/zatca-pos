import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';

/**
 * MySQL connection for the POS catalog.
 * Defaults target a local server (Laragon/XAMPP) where root has no password;
 * every value can be overridden through the backend/.env file.
 *
 * `synchronize` keeps the schema in step with the entities while the app is in
 * development. Switch to migrations before pointing it at production data.
 */
@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      useFactory: () => ({
        type: 'mysql' as const,
        host: process.env.DB_HOST ?? '127.0.0.1',
        port: Number(process.env.DB_PORT ?? 3306),
        username: process.env.DB_USER ?? 'root',
        password: process.env.DB_PASSWORD ?? '',
        database: process.env.DB_NAME ?? 'zatca_pos',
        charset: 'utf8mb4',
        autoLoadEntities: true,
        synchronize: process.env.DB_SYNC !== 'false',
      }),
    }),
  ],
})
export class DatabaseModule {}
