package org.example.configuration;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
public class WebConfig implements WebMvcConfigurer {
	@Override
	public void addCorsMappings(CorsRegistry registry) {
		// Cho phép yêu cầu từ localhost:3124 (hoặc frontend của bạn)
		registry.addMapping("/**") // Cấu hình cho tất cả các endpoint
				.allowedOriginPatterns("*") // Cho phép localhost và các domain triển khai công khai
				.allowedMethods("GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS") // Các phương thức HTTP cho phép
				.allowedHeaders("*") // Cho phép tất cả các header
				.allowCredentials(true); // Cho phép cookie trong CORS
	}
}
