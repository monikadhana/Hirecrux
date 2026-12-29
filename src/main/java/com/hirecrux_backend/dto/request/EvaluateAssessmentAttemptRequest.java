package com.hirecrux_backend.dto.request;

import jakarta.validation.Valid;
import lombok.Data;

import java.util.List;

@Data
public class EvaluateAssessmentAttemptRequest {
    @Valid
    private List<EvaluateAnswerItemRequest> evaluations;

    /**
     * Optional explicit status/result override: PASS, FAIL, or PENDING.
     * When omitted or blank, the backend auto-calculates the result from
     * passingPercentage (or keeps PENDING if any TEXT question is still ungraded).
     */
    private String resultOverride;
}
