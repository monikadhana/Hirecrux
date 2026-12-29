package com.hirecrux_backend.dto.response;

import com.hirecrux_backend.enums.ApplicationStatus;
import com.hirecrux_backend.enums.AssessmentType;
import lombok.Builder;
import lombok.Data;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

@Data
@Builder
public class AttemptAnswersResponse {
    private Integer attemptId;
    private Integer assignmentId;
    private Integer assessmentId;
    private String assessmentTitle;
    private AssessmentType assessmentType;

    private Integer applicationId;
    private ApplicationStatus applicationStatus;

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

    private List<AttemptAnswerDetailResponse> questions;
}
