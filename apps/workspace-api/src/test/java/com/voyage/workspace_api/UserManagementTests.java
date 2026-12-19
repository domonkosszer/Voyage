package com.voyage.workspace.auth;

import com.voyage.workspace.WorkspaceApiApplication;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.web.servlet.MockMvc;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.user;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest(classes = WorkspaceApiApplication.class, properties = {
        "spring.datasource.url=jdbc:h2:mem:workspace-rbac;DB_CLOSE_DELAY=-1",
        "spring.jpa.hibernate.ddl-auto=create-drop", "spring.flyway.enabled=false",
        "spring.profiles.active=test", "spring.h2.console.enabled=false"})
@AutoConfigureMockMvc
class UserManagementTests {
    @Autowired MockMvc mvc;
    @Autowired UserAccountRepository users;
    @Autowired UserActivityRepository activity;
    @Autowired PasswordEncoder encoder;
    UserAccount admin, superAdmin, worker;

    private UserAccount add(String name, UserAccount.Role role) {
        UserAccount u = new UserAccount();
        u.setUsername(name);
        u.setRole(role);
        u.setActive(true);
        u.setPasswordHash(encoder.encode("original-password"));
        return users.save(u);
    }

    @BeforeEach void setup() {
        activity.deleteAll();
        users.deleteAll();
        admin = add("admin", UserAccount.Role.ADMIN);
        superAdmin = add("root", UserAccount.Role.SUPER_ADMIN);
        worker = add("worker", UserAccount.Role.WORKER);
    }

    @Test void unauthenticatedAndCsrf() throws Exception {
        mvc.perform(get("/api/admin/users")).andExpect(status().isUnauthorized());
        mvc.perform(get("/api/me")).andExpect(status().isUnauthorized());
        mvc.perform(post("/api/admin/users").with(user("admin"))).andExpect(status().isForbidden());
        mvc.perform(post("/api/admin/users").with(user("admin")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"username\":\"newbie\",\"password\":\"long-enough-password\",\"role\":\"VIEWER\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.passwordHash").doesNotExist());
        assertEquals(1, activity.count());
    }

    @Test void roleBoundaryAndMe() throws Exception {
        mvc.perform(get("/api/admin/users").with(user("worker"))).andExpect(status().isForbidden());
        mvc.perform(get("/api/me").with(user("worker"))).andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("WORKER")).andExpect(jsonPath("$.csrfToken").exists())
                .andExpect(jsonPath("$.permissions").isArray()).andExpect(jsonPath("$.passwordHash").doesNotExist());
        mvc.perform(post("/api/admin/users").with(user("admin")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"username\":\"otherroot\",\"password\":\"long-enough-password\",\"role\":\"SUPER_ADMIN\"}"))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/users/" + superAdmin.getId()).with(user("admin"))).andExpect(status().isForbidden());
        mvc.perform(post("/api/admin/users").with(user("admin")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"username\":\"newadmin\",\"password\":\"long-enough-password\",\"role\":\"ADMIN\"}"))
                .andExpect(status().isForbidden());
        UserAccount otherAdmin = add("otheradmin", UserAccount.Role.ADMIN);
        mvc.perform(delete("/api/admin/users/" + otherAdmin.getId()).with(user("admin")).with(csrf()))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/products").with(user("worker"))).andExpect(status().isOk());
        mvc.perform(post("/api/products").with(user("worker")).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"item\",\"category\":\"other\"}")).andExpect(status().isOk());
    }

    @Test void statusTransitionsAndLastSuperAdmin() throws Exception {
        mvc.perform(delete("/api/admin/users/" + admin.getId()).with(user("admin")).with(csrf()))
                .andExpect(status().isConflict());
        mvc.perform(delete("/api/admin/users/" + superAdmin.getId()).with(user("root")).with(csrf()))
                .andExpect(status().isConflict());
        mvc.perform(patch("/api/admin/users/" + superAdmin.getId()).with(user("admin")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"role\":\"WORKER\"}"))
                .andExpect(status().isForbidden());
        mvc.perform(delete("/api/admin/users/" + worker.getId()).with(user("admin")).with(csrf()))
                .andExpect(status().isOk()).andExpect(jsonPath("$.active").value(false));
        mvc.perform(get("/api/me").with(user("worker"))).andExpect(status().isUnauthorized());
        mvc.perform(patch("/api/admin/users/" + worker.getId()).with(user("admin")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"active\":true,\"role\":\"VIEWER\"}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.active").value(true));
        mvc.perform(post("/api/products").with(user("worker")).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"item\",\"category\":\"other\"}")).andExpect(status().isForbidden());
        assertEquals(2, activity.count());
        assertEquals(UserAccount.Role.VIEWER, users.findById(worker.getId()).orElseThrow().getRole());
    }

    @Test void superAdminLifecycleAndActivityVisibility() throws Exception {
        UserAccount second = add("second", UserAccount.Role.SUPER_ADMIN);
        mvc.perform(delete("/api/admin/users/" + second.getId()).with(user("root")).with(csrf()))
                .andExpect(status().isOk());
        mvc.perform(patch("/api/admin/users/" + superAdmin.getId()).with(user("root")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"role\":\"ADMIN\"}"))
                .andExpect(status().isConflict());
        mvc.perform(get("/api/admin/users/activity").with(user("admin"))).andExpect(status().isForbidden());
        mvc.perform(get("/api/admin/users/activity").with(user("root"))).andExpect(status().isOk());
        assertEquals(1, activity.count());
    }

    @Test void passwordOnlyChangesExplicitly() throws Exception {
        String original = users.findById(worker.getId()).orElseThrow().getPasswordHash();
        mvc.perform(patch("/api/admin/users/" + worker.getId()).with(user("admin")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"role\":\"EDITOR\"}"))
                .andExpect(status().isOk());
        assertEquals(original, users.findById(worker.getId()).orElseThrow().getPasswordHash());
        mvc.perform(post("/api/me/password").with(user("worker")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"currentPassword\":\"wrong\",\"newPassword\":\"a-long-new-password\"}"))
                .andExpect(status().isForbidden());
        mvc.perform(post("/api/me/password").with(user("worker")).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("{\"currentPassword\":\"original-password\",\"newPassword\":\"a-long-new-password\"}"))
                .andExpect(status().isOk());
        assertTrue(encoder.matches("a-long-new-password", users.findById(worker.getId()).orElseThrow().getPasswordHash()));
    }
}
