package com.hirecrux_backend.dto.response;

import com.hirecrux_backend.enums.ApplicationStatus;
import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Data
@Builder
public class AssessmentResultsResponse {

    private Integer attemptId;
    private Integer assignmentId;
    private Integer applicationId;
    private ApplicationStatus applicationStatus;
    private String assignmentStatus;

    private Integer candidateId;
    private String candidateName;
    private String candidateEmail;

    private Integer passingPercentage;
    private String status;
    private LocalDateTime startedAt;
    private LocalDateTime submittedAt;

    private Integer score;
    private Integer totalMarks;
    private BigDecimal percentage;
    private String result;
    private Long pendingManualCount;
}
