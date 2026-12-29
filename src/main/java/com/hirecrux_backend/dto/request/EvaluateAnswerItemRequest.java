package com.hirecrux_backend.dto.request;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import lombok.Data;

@Data
public class EvaluateAnswerItemRequest {
    @NotNull(message = "Question ID is required")
    private Integer questionId;

    @NotNull(message = "Marks obtained is required")
    @Min(value = 0, message = "Marks obtained cannot be negative")
    private Integer marksObtained;
}
