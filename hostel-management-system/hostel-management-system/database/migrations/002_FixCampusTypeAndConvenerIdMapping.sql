START TRANSACTION;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209021055_FixCampusTypeAndConvenerIdMapping') THEN
    ALTER TABLE hostels ALTER COLUMN campus TYPE integer;
    END IF;
END $EF$;

DO $EF$
BEGIN
    IF NOT EXISTS(SELECT 1 FROM "__EFMigrationsHistory" WHERE "MigrationId" = '20260209021055_FixCampusTypeAndConvenerIdMapping') THEN
    INSERT INTO "__EFMigrationsHistory" ("MigrationId", "ProductVersion")
    VALUES ('20260209021055_FixCampusTypeAndConvenerIdMapping', '10.0.2');
    END IF;
END $EF$;
COMMIT;

