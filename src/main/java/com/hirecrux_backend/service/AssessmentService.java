package com.hirecrux_backend.service;

import com.hirecrux_backend.dto.request.AssessmentRequest;
import com.hirecrux_backend.dto.response.AssessmentResponse;
import com.hirecrux_backend.dto.response.AssignAssessmentResponse;

import java.util.List;

public interface AssessmentService {
    AssessmentResponse createAssessment(AssessmentRequest request);
    AssessmentResponse updateAssessment(Integer assessmentId, AssessmentRequest request);
    AssessmentResponse publishAssessment(Integer assessmentId);
    AssessmentResponse closeAssessment(Integer assessmentId);
    List<AssessmentResponse> getMyAssessments();
    List<AssignAssessmentResponse> getCandidateAssessments();
}
