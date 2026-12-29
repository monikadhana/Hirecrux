package com.hirecrux_backend.service;

import com.hirecrux_backend.dto.request.StartAssessmentRequest;
import com.hirecrux_backend.dto.response.SavedAnswerResponse;
import com.hirecrux_backend.dto.response.StartAssessmentResponse;

import java.util.List;

public interface AssessmentAttemptService {
    StartAssessmentResponse startAssessment(StartAssessmentRequest request);
    List<SavedAnswerResponse> getSavedAnswers(Integer attemptId);
}
