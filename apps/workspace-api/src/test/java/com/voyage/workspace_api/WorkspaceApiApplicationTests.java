package com.voyage.workspace_api;

import org.junit.jupiter.api.Test;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest(classes = com.voyage.workspace.WorkspaceApiApplication.class, properties = {
        "spring.datasource.url=jdbc:h2:mem:workspace-context;DB_CLOSE_DELAY=-1",
        "spring.jpa.hibernate.ddl-auto=create-drop", "spring.flyway.enabled=false",
        "spring.profiles.active=test", "spring.h2.console.enabled=false"})
class WorkspaceApiApplicationTests {

	@Test
	void contextLoads() {
	}

}
