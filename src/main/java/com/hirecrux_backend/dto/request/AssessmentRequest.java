package com.hirecrux_backend.dto.request;

import com.hirecrux_backend.enums.AssessmentType;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Data;

@Data
public class AssessmentRequest {
    @NotBlank(message = "Assessment title is required")
    @Size(max = 150, message = "Title must not exceed 150 characters")
    private String title;
    private String description;
    @NotNull(message = "Duration is required")
    @Min(value = 1, message = "Duration must be at least 1 minute")
    private Integer durationMinutes;
    @NotNull(message = "Assessment type is required")
    private AssessmentType assessmentType;
    @NotNull(message = "Passing percentage is required")
    @Min(value = 0, message = "Passing percentage cannot be less than 0")
    @Max(value = 100, message = "Passing percentage cannot exceed 100")
    private Integer passingPercentage;

}
