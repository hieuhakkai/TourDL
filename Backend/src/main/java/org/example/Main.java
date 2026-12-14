package org.example;

import io.github.cdimascio.dotenv.Dotenv;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class Main {
	public static void main(String[] args) {
		Dotenv dotenv = null;
		try {
			dotenv = Dotenv.configure().ignoreIfMissing().ignoreIfMalformed().load();
		} catch (Exception ignored) {
			// Ignore missing or malformed .env files in Docker/container environments.
		}

		String[] envKeys = {
			"MAIL_USERNAME",
			"MAIL_PASSWORD",
			"SERVER_PORT",
			"SPRING_DATASOURCE_URL",
			"SPRING_DATASOURCE_USERNAME",
			"SPRING_DATASOURCE_PASSWORD",
			"SPRING_JPA_HIBERNATE_DDL_AUTO"
		};
		for (String key : envKeys) {
			String val = System.getenv(key);
			if (val == null && dotenv != null) {
				val = dotenv.get(key);
			}
			if (val != null) {
				System.setProperty(key, val);
			}
		}

		SpringApplication.run(Main.class, args);
	}
}