package com.hirecrux_backend.service;

import com.hirecrux_backend.dto.request.EvaluateAssessmentAttemptRequest;
import com.hirecrux_backend.dto.response.AssessmentResultsResponse;
import com.hirecrux_backend.dto.response.AttemptAnswersResponse;

import java.util.List;

public interface AssessmentResultsService {

    List<AssessmentResultsResponse> getAssessmentResults(Integer assessmentId);

    AttemptAnswersResponse getAttemptAnswers(Integer attemptId);

    AttemptAnswersResponse evaluateAttempt(Integer attemptId, EvaluateAssessmentAttemptRequest request);
}
