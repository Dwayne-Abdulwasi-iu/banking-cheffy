# MongoDB Configuration - DISABLED FOR DUPLICATE

This is a duplicate of the banking website with **MongoDB connections disabled**.

**Last Updated: April 27, 2026**
**Sync Status: ✅ Complete (132 files synced from original)**

## Latest Updates

### 🆕 New Scripts Added
- **`scripts/update-admin-creds.js`** - Update existing admin user email and password
- **`scripts/update-admin-pin.js`** - Update existing admin user PIN

### 🔄 Files Updated
- `prisma/schema.prisma` - Database schema updated
- `scripts/seed-admin.js` - Admin seeding script enhanced
- `.env.local` - Configuration (MongoDB disabled)
- `next-env.d.ts` - TypeScript definitions
- `package-lock.json` - Dependencies updated

## Changes Made

### 1. Environment Variables (.env.local)
- ❌ `DATABASE_URL` (MongoDB connection string) - **COMMENTED OUT**
- ❌ `MONGODB_DB_NAME` - **COMMENTED OUT**
- ✅ PostgreSQL configuration available in `.env` (if needed)

### 2. MongoDB Client (src/lib/mongo.ts)
- ✅ File has been disabled/commented out
- MongoDB import and connection logic is now commented
- Will not attempt to connect to MongoDB

### 3. Database Monitor (src/lib/db-monitor.ts)
- ✅ `checkMongo()` function disabled and returns skipped status
- ✅ Still monitors PostgreSQL via Prisma
- MongoDB connectivity checks are commented out

## Current Database Setup

- **Primary DB**: PostgreSQL (via Prisma ORM)
- **Secondary DB**: MongoDB - **DISABLED**
- **Auth**: Next.js Auth (may need configuration)
- **Email**: SMTP configured (Gmail in .env.local)

## To Re-Enable MongoDB

When you're ready to connect MongoDB:

1. **Update `.env.local`**:
   ```
   DATABASE_URL=mongodb+srv://your-user:your-password@your-cluster.mongodb.net/database-name
   MONGODB_DB_NAME=your-database-name
   ```

2. **Uncomment `src/lib/mongo.ts`**:
   - Remove the comment markers (/* and */)
   - Restore the imports and connection logic

3. **Uncomment `src/lib/db-monitor.ts`**:
   - Restore the `checkMongo()` function to its original implementation

4. **Run migrations**:
   ```bash
   npm run seed:admin
   ```

## Project Structure

```
banking free/
├── src/
│   ├── app/              # Next.js app router
│   ├── components/       # React components
│   ├── lib/              # Utilities and database clients
│   └── types/            # TypeScript types
├── prisma/               # Database schema and migrations
├── public/               # Static assets
├── scripts/              # Seed scripts
├── package.json          # Dependencies
├── .env                  # Default environment variables
└── .env.local           # Local environment (MongoDB disabled)
```

## Available Scripts

```bash
npm run dev              # Start development server
npm run build            # Build for production
npm run start            # Start production server
npm run lint             # Run ESLint
npm run seed:admin       # Seed admin user
```

## Notes

- This is a **development duplicate** with MongoDB disabled
- PostgreSQL/Prisma ORM remains functional
- Use this for testing web UI without MongoDB dependency
- Keep original banking/ directory untouched for reference
