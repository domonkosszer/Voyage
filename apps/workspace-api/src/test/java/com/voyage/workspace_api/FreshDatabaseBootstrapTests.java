package com.voyage.workspace_api;

import com.voyage.workspace.WorkspaceApiApplication;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import tools.jackson.databind.json.JsonMapper;

import java.net.CookieManager;
import java.net.CookiePolicy;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.sql.DriverManager;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(classes = WorkspaceApiApplication.class, webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = {"spring.datasource.url=jdbc:h2:mem:fresh-workspace-bootstrap;DB_CLOSE_DELAY=-1",
                "spring.datasource.password=", "spring.jpa.hibernate.ddl-auto=validate",
                "spring.flyway.enabled=true", "spring.flyway.baseline-on-migrate=false",
                "spring.profiles.active=test", "spring.h2.console.enabled=false"})
class FreshDatabaseBootstrapTests {
    @Autowired Flyway flyway;
    @Autowired JdbcTemplate jdbc;
    @Autowired PasswordEncoder encoder;
    @Value("${local.server.port}") int port;
    @Autowired JsonMapper json;

    @Test void stockChangesAndOrdersRespectAvailableInventory() throws Exception {
        jdbc.update("insert into user_account (username, password_hash, role, active) values ('stock-test', ?, 'ADMIN', true)",
                encoder.encode("inventory-test-password"));
        var cookies = new CookieManager(null, CookiePolicy.ACCEPT_ALL);
        try (HttpClient client = HttpClient.newBuilder().cookieHandler(cookies).build()) {
            String base = "http://localhost:" + port;
            var login = client.send(HttpRequest.newBuilder(URI.create(base + "/login"))
                    .header("Content-Type", "application/x-www-form-urlencoded")
                    .POST(HttpRequest.BodyPublishers.ofString("username=stock-test&password=inventory-test-password"))
                    .build(), HttpResponse.BodyHandlers.ofString());
            assertEquals(302, login.statusCode());
            var me = client.send(HttpRequest.newBuilder(URI.create(base + "/api/me")).build(), HttpResponse.BodyHandlers.ofString());
            String csrf = json.readTree(me.body()).get("csrfToken").asString();
            var product = post(client, "/products", csrf, "{\"name\":\"Tee\"}", 200);
            long productId = json.readTree(product).get("id").asLong();
            var sku = post(client, "/skus", csrf,
                    "{\"productId\":" + productId + ",\"skuCode\":\"TEE-S\",\"price\":50}", 200);
            long skuId = json.readTree(sku).get("id").asLong();
            String movement = "{\"skuId\":" + skuId + ",\"delta\":3,\"reason\":\"PRODUCTION\"}";
            post(client, "/inventory/movements", csrf, movement, 200);
            String item = "{\"skuId\":" + skuId + ",\"qty\":2,\"unitPrice\":50}";
            post(client, "/orders", csrf, "{\"items\":[" + item + "," + item + "]}", 400);
            var order = postRequest("/orders", csrf, "{\"items\":[" + item + "]}");
            var first = client.sendAsync(order, HttpResponse.BodyHandlers.ofString());
            var second = client.sendAsync(order, HttpResponse.BodyHandlers.ofString());
            var statuses = java.util.stream.Stream.of(first.join(), second.join())
                    .map(HttpResponse::statusCode).sorted().toList();
            assertEquals(java.util.List.of(200, 400), statuses);
            var stock = client.send(HttpRequest.newBuilder(URI.create(base + "/api/inventory/stock/" + skuId)).build(),
                    HttpResponse.BodyHandlers.ofString());
            assertEquals("1", stock.body());
        }
    }

    private HttpRequest postRequest(String path, String csrf, String body) {
        return HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api" + path))
                .header("Content-Type", "application/json").header("X-CSRF-TOKEN", csrf)
                .POST(HttpRequest.BodyPublishers.ofString(body)).build();
    }

    private String post(HttpClient client, String path, String csrf, String body, int expected) throws Exception {
        var response = client.send(postRequest(path, csrf, body), HttpResponse.BodyHandlers.ofString());
        assertEquals(expected, response.statusCode(), path + " " + response.body());
        return response.body();
    }

    @Test void freshMigrationsValidateAndAuthenticateOverHttp() throws Exception {
        assertEquals(3, flyway.info().applied().length);
        var tables = jdbc.queryForList("select table_name from information_schema.tables where table_schema = 'PUBLIC'", String.class);
        assertTrue(tables.containsAll(Set.of("USERS", "USER_ACTIVITY", "USER_ACCOUNT", "PRODUCTS",
                "SKUS", "INVENTORY_MOVEMENTS", "ORDERS", "ORDER_ITEMS")));

        String username = "bootstrap-test-admin";
        String password = "isolated-test-password";
        jdbc.update("insert into user_account (username, password_hash, role, active) values (?, ?, 'ADMIN', true)",
                username, encoder.encode(password));
        CookieManager cookies = new CookieManager(null, CookiePolicy.ACCEPT_ALL);
        try (HttpClient client = HttpClient.newBuilder().cookieHandler(cookies)
                .followRedirects(HttpClient.Redirect.NEVER).build()) {
            String base = "http://localhost:" + port;
            var health = client.send(HttpRequest.newBuilder(URI.create(base + "/health")).GET().build(),
                    HttpResponse.BodyHandlers.ofString());
            assertEquals(200, health.statusCode(), health.body());
            var anonymous = client.send(HttpRequest.newBuilder(URI.create(base + "/api/me")).GET().build(),
                    HttpResponse.BodyHandlers.ofString());
            assertEquals(401, anonymous.statusCode(), anonymous.body());
            String form = "username=" + URLEncoder.encode(username, StandardCharsets.UTF_8)
                    + "&password=" + URLEncoder.encode(password, StandardCharsets.UTF_8);
            var login = client.send(HttpRequest.newBuilder(URI.create(base + "/login"))
                            .header("Content-Type", "application/x-www-form-urlencoded")
                            .POST(HttpRequest.BodyPublishers.ofString(form)).build(), HttpResponse.BodyHandlers.ofString());
            assertEquals(302, login.statusCode(), login.body());
            var me = client.send(HttpRequest.newBuilder(URI.create(base + "/api/me")).GET().build(),
                    HttpResponse.BodyHandlers.ofString());
            assertEquals(200, me.statusCode(), me.body());
            assertTrue(me.body().contains("\"name\":\"" + username + "\""), me.body());
        }
    }

    @Test void v3LeavesExistingAccountAndCredentialUnchanged() throws Exception {
        String url = "jdbc:h2:mem:preexisting-account-compatibility;DB_CLOSE_DELAY=-1";
        var before = Flyway.configure().dataSource(url, "sa", "").locations("classpath:db/migration")
                .target("2").load();
        before.migrate();
        String hash = encoder.encode("existing-test-password");
        try (var connection = DriverManager.getConnection(url, "sa", ""); var statement = connection.createStatement()) {
            statement.execute("create table user_account (id bigint generated by default as identity primary key, username varchar(64) not null unique, password_hash varchar(120) not null, role enum ('ADMIN','AUTHOR','EDITOR','SUPER_ADMIN','VIEWER','WORKER') not null, active boolean not null)");
            try (var insert = connection.prepareStatement("insert into user_account (username, password_hash, role, active) values ('retained-admin', ?, 'ADMIN', true)")) {
                insert.setString(1, hash);
                insert.executeUpdate();
            }
        }
        var full = Flyway.configure().dataSource(url, "sa", "").locations("classpath:db/migration").load();
        full.migrate();
        full.migrate();
        try (var connection = DriverManager.getConnection(url, "sa", ""); var statement = connection.createStatement();
             var result = statement.executeQuery("select username, password_hash, role, active from user_account")) {
            assertTrue(result.next());
            assertEquals("retained-admin", result.getString(1));
            assertEquals(hash, result.getString(2));
            assertEquals("ADMIN", result.getString(3));
            assertTrue(result.getBoolean(4));
            assertFalse(result.next());
        }
        assertEquals(3, full.info().applied().length);
    }
}
