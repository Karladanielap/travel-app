-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_PackingItem" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "packingListId" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'Essentials',
    "name" TEXT NOT NULL,
    "packed" BOOLEAN NOT NULL DEFAULT false,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "PackingItem_packingListId_fkey" FOREIGN KEY ("packingListId") REFERENCES "PackingList" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);
INSERT INTO "new_PackingItem" ("createdAt", "id", "name", "packed", "packingListId") SELECT "createdAt", "id", "name", "packed", "packingListId" FROM "PackingItem";
DROP TABLE "PackingItem";
ALTER TABLE "new_PackingItem" RENAME TO "PackingItem";
CREATE TABLE "new_Trip" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "destination" TEXT NOT NULL,
    "startDate" DATETIME NOT NULL,
    "endDate" DATETIME NOT NULL,
    "tripType" TEXT NOT NULL,
    "travelerCount" INTEGER NOT NULL DEFAULT 1,
    "kidsCount" INTEGER NOT NULL DEFAULT 0,
    "travelerProfile" TEXT NOT NULL DEFAULT 'single',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);
INSERT INTO "new_Trip" ("createdAt", "destination", "endDate", "id", "name", "startDate", "tripType", "updatedAt") SELECT "createdAt", "destination", "endDate", "id", "name", "startDate", "tripType", "updatedAt" FROM "Trip";
DROP TABLE "Trip";
ALTER TABLE "new_Trip" RENAME TO "Trip";
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;
