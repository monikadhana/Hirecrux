package com.hirecrux_backend.config;

import com.hirecrux_backend.security.JwtAuthenticationFilter;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

@RequiredArgsConstructor
@Configuration
public class SecurityConfig {

    private final JwtAuthenticationFilter jwtAuthenticationFilter;
    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {

        http
                .cors(cors ->
                        cors.configurationSource(corsConfigurationSource())
                )
                .csrf(csrf -> csrf.disable())  //Cross-Site Request Forgery isn't needed for our JWT-based API.
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/api/users/register", "/api/users/login").permitAll()

                        .requestMatchers(HttpMethod.POST, "/api/job/create")
                        .hasRole("HR")

                        .requestMatchers(HttpMethod.PUT, "/api/job/update/*")
                        .hasRole("HR")

                        .requestMatchers(HttpMethod.PUT, "/api/job/close/*")
                        .hasRole("HR")

                        .requestMatchers(HttpMethod.GET, "/api/candidate-profile/getCandidateProfile/**")
                        .hasRole("HR")

                        .requestMatchers(HttpMethod.GET, "/api/application/all")
                        .hasRole("HR")

                        .requestMatchers(HttpMethod.GET, "/api/application/job/*")
                        .hasRole("HR")

                        .requestMatchers(HttpMethod.PUT, "/api/application/update/*")
                        .hasRole("HR")

                        .requestMatchers(HttpMethod.GET, "/api/application/*")
                        .authenticated()

                        .requestMatchers(HttpMethod.POST, "/api/notification/create-notification")
                        .hasRole("HR")

                        .requestMatchers(HttpMethod.POST, "/api/interview/schedule-interview")
                        .hasRole("HR")

                        .requestMatchers("/api/interview/completeInterview/**")
                        .hasAnyRole("HR", "INTERVIEWER")

                        .requestMatchers("/api/interview/cancelInterview/**")
                        .hasRole("HR")

                        .requestMatchers("/api/interview/schedule-interview")
                        .hasRole("HR")

                        .requestMatchers(HttpMethod.GET, "/api/interview/dashboard")
                        .hasRole("HR")

                        .requestMatchers(HttpMethod.GET, "/api/interview/getMyInterviews")
                        .authenticated()

                        .requestMatchers(HttpMethod.GET, "/api/interview/*")
                        .hasRole("HR")

                        // Candidate APIs
                        .requestMatchers(HttpMethod.POST, "/api/application/createApplication")
                        .hasRole("CANDIDATE")

                        .requestMatchers(HttpMethod.GET, "/api/application/myApplications")
                        .hasRole("CANDIDATE")

                        .requestMatchers(HttpMethod.PUT, "/api/candidate-profile/updateProfile")
                        .hasRole("CANDIDATE")

                        .requestMatchers(HttpMethod.POST, "/api/candidate-profile/create")
                        .hasRole("CANDIDATE")

                        .requestMatchers("/api/interview/acceptInterview/**")
                        .hasRole("CANDIDATE")

                        .requestMatchers("/api/interview/rejectInterview/**")
                        .hasRole("CANDIDATE")

                        .requestMatchers(HttpMethod.POST, "/api/assessment/create-assessment")
                        .hasRole("HR")

                        // View HR's created assessments
                        .requestMatchers(HttpMethod.GET, "/api/assessment/my-assessments")
                        .hasRole("HR")

                        // Update assessment
                        .requestMatchers(HttpMethod.PUT, "/api/assessment/update-assessment/*")
                        .hasRole("HR")

                        // Publish assessment
                        .requestMatchers(HttpMethod.PUT, "/api/assessment/publish-assessment/*")
                        .hasRole("HR")

                        // Close assessment
                        .requestMatchers(HttpMethod.PUT, "/api/assessment/close-assessment/*")
                        .hasRole("HR")

                        // Add questions
                        .requestMatchers(HttpMethod.POST, "/api/assessmentQuestion/add-questions/*")
                        .hasRole("HR")

                        // Get questions (HR owns assessment; Candidate must have active IN_PROGRESS attempt)
                        .requestMatchers(HttpMethod.GET, "/api/assessmentQuestion/*/questions")
                        .hasAnyRole("HR", "CANDIDATE")

                        // Update question
                        .requestMatchers(HttpMethod.PUT, "/api/assessmentQuestion/updateQuestion/*/*")
                        .hasRole("HR")

                        // Delete question
                        .requestMatchers(HttpMethod.DELETE, "/api/assessmentQuestion/*/questions/*")
                        .hasRole("HR")

                        // HR assigns assessment to candidate
                        .requestMatchers(HttpMethod.POST, "/api/assign-assessment/assign")
                        .hasRole("HR")

                        // Candidate views assigned assessments
                        .requestMatchers(HttpMethod.GET, "/api/assessment/candidate/my-assessment")
                        .hasRole("CANDIDATE")

                        // Start assessment
                        .requestMatchers(HttpMethod.POST, "/api/assessment-attempt/start-assessment")
                        .hasRole("CANDIDATE")

                        // Submit assessment
                        .requestMatchers(HttpMethod.POST, "/api/assessment-attempt/submit-assessment")
                        .hasRole("CANDIDATE")

                        // Candidate views saved answers to resume an attempt
                        .requestMatchers(HttpMethod.GET, "/api/assessment-attempt/*/saved-answers")
                        .hasRole("CANDIDATE")

                        // Candidate views own result
                        .requestMatchers(HttpMethod.GET, "/api/assessment-attempt/my-result/*")
                        .hasRole("CANDIDATE")

                        .requestMatchers(HttpMethod.POST, "/api/assessment-answers/submit-answer")
                        .hasRole("CANDIDATE")

                        // HR views candidate answers and evaluates / updates result
                        .requestMatchers(HttpMethod.GET, "/api/assessment-results/attempts/*/answers")
                        .hasRole("HR")

                        .requestMatchers(HttpMethod.PUT, "/api/assessment-results/attempts/*/evaluate")
                        .hasRole("HR")

                        .requestMatchers(HttpMethod.GET, "/api/assessment-results/*")
                        .hasRole("HR")


                        // Shared APIs (HR + Candidate)
                        .requestMatchers(HttpMethod.GET, "/api/job/all")
                        .authenticated()

                        .requestMatchers(HttpMethod.GET, "/api/job/*")
                        .authenticated()

                        .requestMatchers(HttpMethod.GET, "/api/job/searchJob")
                        .authenticated()

                        .requestMatchers(HttpMethod.GET, "/api/candidate-profile/myProfile")
                        .authenticated()

                        .requestMatchers(HttpMethod.GET, "/api/notification/myNotification")
                        .authenticated()

                        .requestMatchers(HttpMethod.PUT, "/api/notification/markAsRead/*")
                        .authenticated()

                )
                .addFilterBefore(
                        jwtAuthenticationFilter,
                        UsernamePasswordAuthenticationFilter.class
                );
        return http.build();
    }

    @Bean
    public PasswordEncoder passwordEncoder(){
        return new BCryptPasswordEncoder(10);
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration configuration = new CorsConfiguration();

        configuration.setAllowedOrigins(
                java.util.List.of("http://localhost:5173")
        );

        configuration.setAllowedMethods(
                java.util.List.of(
                        "GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"
                )
        );

        configuration.setAllowedHeaders(
                java.util.List.of("Authorization", "Content-Type")
        );

        configuration.setAllowCredentials(false);

        UrlBasedCorsConfigurationSource source =
                new UrlBasedCorsConfigurationSource();

        source.registerCorsConfiguration("/**", configuration);

        return source;
    }

}