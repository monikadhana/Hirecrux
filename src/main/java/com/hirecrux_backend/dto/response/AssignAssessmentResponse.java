package com.hirecrux_backend.dto.response;

import com.hirecrux_backend.enums.AssessmentType;
import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Builder
public class AssignAssessmentResponse {
    private Integer assignmentId;
    private Integer assessmentId;
    private String assessmentTitle;
    private AssessmentType assessmentType;
    private Integer durationMinutes;
    private Integer passingPercentage;

    private Integer candidateId;
    private Integer applicationId;
    private String status;
    private LocalDateTime dueAt;
    private LocalDateTime assignedAt;

    // Attempt summary so candidates can resume IN_PROGRESS attempts or view submitted results
    private Integer attemptId;
    private String attemptStatus;
    private LocalDateTime attemptStartedAt;
    private LocalDateTime attemptSubmittedAt;
    private Integer attemptScore;
    private Integer attemptTotalMarks;
    private BigDecimal attemptPercentage;
    private String attemptResult;
    private Long remainingSeconds;
}
