package com.voyage.workspace.auth;

import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import java.sql.DriverManager;
import static org.junit.jupiter.api.Assertions.assertEquals;

class UserActivityMigrationTests {
    @Test void flywayCreatesActivityWithoutUserAccountOrCredentials() throws Exception {
        String url = "jdbc:h2:mem:activity-migration;DB_CLOSE_DELAY=-1";
        Flyway.configure().dataSource(url, "sa", "").locations("classpath:db/migration").load().migrate();
        try (var conn = DriverManager.getConnection(url, "sa", "");
             var stmt = conn.createStatement();
             var rs = stmt.executeQuery("select count(*) from information_schema.tables where table_name = 'USER_ACTIVITY'")) {
            rs.next();
            assertEquals(1, rs.getInt(1));
        }
    }
}
