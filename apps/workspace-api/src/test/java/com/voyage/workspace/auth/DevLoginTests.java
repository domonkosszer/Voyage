package com.voyage.workspace.auth;

import com.voyage.workspace.WorkspaceApiApplication;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest(classes = WorkspaceApiApplication.class, properties = {
        "spring.profiles.active=dev",
        "VOYAGE_DEV_LOGIN_PASSWORD=test-password-1234",
        "spring.datasource.url=jdbc:h2:mem:dev-login;DB_CLOSE_DELAY=-1",
        "spring.jpa.hibernate.ddl-auto=create-drop",
        "spring.flyway.enabled=false", "spring.h2.console.enabled=false"})
@AutoConfigureMockMvc
class DevLoginTests {
    @Autowired MockMvc mvc;
    @Autowired UserAccountRepository users;

    @Test void localLoginDoesNotCreateOrRequireAnAccountRow() throws Exception {
        assertEquals(0, users.count());
        mvc.perform(get("/api/me")).andExpect(status().isUnauthorized());
        mvc.perform(post("/login").param("username", "admin").param("password", "wrong"))
                .andExpect(status().is3xxRedirection())
                .andExpect(header().string("Location", "/login?error"));
        var result = mvc.perform(post("/login").param("username", "admin")
                .param("password", "test-password-1234"))
                .andExpect(status().is3xxRedirection())
                .andExpect(header().string("Location", "http://localhost:3000/admin"))
                .andReturn();
        mvc.perform(get("/api/me").session((MockHttpSession) result.getRequest().getSession(false)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.name").value("admin"))
                .andExpect(jsonPath("$.role").value("ADMIN"));
        mvc.perform(get("/api/admin/users").session((MockHttpSession) result.getRequest().getSession(false)))
                .andExpect(status().isForbidden());
        assertEquals(0, users.count());
    }
}
