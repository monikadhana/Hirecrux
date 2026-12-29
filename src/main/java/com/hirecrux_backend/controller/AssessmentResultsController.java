package com.hirecrux_backend.controller;

import com.hirecrux_backend.dto.request.EvaluateAssessmentAttemptRequest;
import com.hirecrux_backend.dto.response.AssessmentResultsResponse;
import com.hirecrux_backend.dto.response.AttemptAnswersResponse;
import com.hirecrux_backend.service.AssessmentResultsService;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequiredArgsConstructor
@RequestMapping("/api/assessment-results")
public class AssessmentResultsController {

    private final AssessmentResultsService assessmentResultsService;

    @GetMapping("/{assessmentId}")
    public ResponseEntity<List<AssessmentResultsResponse>>
    getAssessmentResults(@PathVariable Integer assessmentId) {

        List<AssessmentResultsResponse> results =
                assessmentResultsService.getAssessmentResults(assessmentId);

        return ResponseEntity.ok(results);
    }

    @GetMapping("/attempts/{attemptId}/answers")
    public ResponseEntity<AttemptAnswersResponse>
    getAttemptAnswers(@PathVariable Integer attemptId) {

        return ResponseEntity.ok(
                assessmentResultsService.getAttemptAnswers(attemptId));
    }

    @PutMapping("/attempts/{attemptId}/evaluate")
    public ResponseEntity<AttemptAnswersResponse>
    evaluateAttempt(
            @PathVariable Integer attemptId,
            @Valid @RequestBody EvaluateAssessmentAttemptRequest request) {

        return ResponseEntity.ok(
                assessmentResultsService.evaluateAttempt(attemptId, request));
    }
}
