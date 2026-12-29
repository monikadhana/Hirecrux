package com.hirecrux_backend.service.impl;

import com.hirecrux_backend.dto.request.EvaluateAnswerItemRequest;
import com.hirecrux_backend.dto.request.EvaluateAssessmentAttemptRequest;
import com.hirecrux_backend.dto.response.AssessmentResultsResponse;
import com.hirecrux_backend.dto.response.AttemptAnswerDetailResponse;
import com.hirecrux_backend.dto.response.AttemptAnswersResponse;
import com.hirecrux_backend.entity.Assessment;
import com.hirecrux_backend.entity.AssessmentAnswer;
import com.hirecrux_backend.entity.AssessmentAttempt;
import com.hirecrux_backend.entity.AssessmentQuestion;
import com.hirecrux_backend.entity.User;
import com.hirecrux_backend.enums.QuestionType;
import com.hirecrux_backend.enums.UserRole;
import com.hirecrux_backend.exception.AccessDeniedException;
import com.hirecrux_backend.exception.InvalidOperationException;
import com.hirecrux_backend.exception.ResourceNotFoundException;
import com.hirecrux_backend.repository.AssessmentAnswerRepository;
import com.hirecrux_backend.repository.AssessmentAttemptRepository;
import com.hirecrux_backend.repository.AssessmentQuestionRepository;
import com.hirecrux_backend.repository.AssessmentRepository;
import com.hirecrux_backend.repository.UserRepository;
import com.hirecrux_backend.service.AssessmentResultsService;

import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AssessmentResultsServiceImpl implements AssessmentResultsService {

    private static final Set<String> ALLOWED_RESULTS = Set.of("PASS", "FAIL", "PENDING");

    private final AssessmentAttemptRepository assessmentAttemptRepository;
    private final AssessmentRepository assessmentRepository;
    private final AssessmentQuestionRepository assessmentQuestionRepository;
    private final AssessmentAnswerRepository assessmentAnswerRepository;
    private final UserRepository userRepository;

    private User requireAuthenticatedHR() {
        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        if (authentication == null
                || !authentication.isAuthenticated()
                || "anonymousUser".equals(authentication.getPrincipal())) {
            throw new AccessDeniedException("Please log in to view assessment results");
        }

        User user = userRepository.findByEmail(authentication.getName())
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (user.getRole() != UserRole.HR) {
            throw new AccessDeniedException("Only HR users can view or evaluate assessment results");
        }

        return user;
    }

    private void verifyOwnership(User hr, Assessment assessment) {
        if (assessment.getCreatedBy() == null
                || !assessment.getCreatedBy().getUserId().equals(hr.getUserId())) {
            throw new AccessDeniedException("You cannot access another HR user's assessment");
        }
    }

    private long countPendingManual(
            List<AssessmentQuestion> questions,
            Map<Integer, AssessmentAnswer> answerByQuestionId) {
        return questions.stream()
                .filter(question -> question.getQuestionType() == QuestionType.TEXT)
                .filter(question -> {
                    AssessmentAnswer answer = answerByQuestionId.get(question.getQuestionId());
                    return answer == null || answer.getIsCorrect() == null;
                })
                .count();
    }

    @Override
    @Transactional(readOnly = true)
    public List<AssessmentResultsResponse> getAssessmentResults(Integer assessmentId) {
        User hr = requireAuthenticatedHR();

        Assessment assessment = assessmentRepository.findById(assessmentId)
                .orElseThrow(() -> new ResourceNotFoundException("Assessment not found"));

        verifyOwnership(hr, assessment);

        List<AssessmentQuestion> questions =
                assessmentQuestionRepository
                        .findByAssessmentOrderByQuestionOrderAscQuestionIdAsc(assessment);

        List<AssessmentAttempt> attempts =
                assessmentAttemptRepository
                        .findByAssignment_Assessment_AssessmentIdAndStatus(
                                assessmentId, "SUBMITTED");

        return attempts.stream()
                .sorted(Comparator.comparing(
                        AssessmentAttempt::getSubmittedAt,
                        Comparator.nullsLast(Comparator.reverseOrder())))
                .map(attempt -> {
                    Map<Integer, AssessmentAnswer> answerByQuestionId =
                            assessmentAnswerRepository.findByAttempt(attempt).stream()
                                    .collect(Collectors.toMap(
                                            answer -> answer.getQuestion().getQuestionId(),
                                            answer -> answer,
                                            (first, second) -> second
                                    ));

                    long pendingManualCount = countPendingManual(questions, answerByQuestionId);

                    return AssessmentResultsResponse.builder()
                            .attemptId(attempt.getAttemptId())
                            .assignmentId(attempt.getAssignment().getAssignmentId())
                            .applicationId(attempt.getAssignment().getApplication().getApplicationId())
                            .applicationStatus(attempt.getAssignment().getApplication().getApplicationStatus())
                            .assignmentStatus(attempt.getAssignment().getStatus())
                            .candidateId(attempt.getAssignment().getCandidate().getUserId())
                            .candidateName(attempt.getAssignment().getCandidate().getFullName())
                            .candidateEmail(attempt.getAssignment().getCandidate().getEmail())
                            .passingPercentage(assessment.getPassingPercentage())
                            .status(attempt.getStatus())
                            .startedAt(attempt.getStartedAt())
                            .submittedAt(attempt.getSubmittedAt())
                            .score(attempt.getScore())
                            .totalMarks(attempt.getTotalMarks())
                            .percentage(attempt.getPercentage())
                            .result(attempt.getResult())
                            .pendingManualCount(pendingManualCount)
                            .build();
                })
                .toList();
    }

    @Override
    @Transactional(readOnly = true)
    public AttemptAnswersResponse getAttemptAnswers(Integer attemptId) {
        User hr = requireAuthenticatedHR();

        AssessmentAttempt attempt = assessmentAttemptRepository.findById(attemptId)
                .orElseThrow(() -> new ResourceNotFoundException("Assessment attempt not found"));

        Assessment assessment = attempt.getAssignment().getAssessment();
        verifyOwnership(hr, assessment);

        return buildAttemptAnswersResponse(attempt, assessment);
    }

    @Override
    @Transactional
    public AttemptAnswersResponse evaluateAttempt(
            Integer attemptId,
            EvaluateAssessmentAttemptRequest request) {
        User hr = requireAuthenticatedHR();

        AssessmentAttempt attempt = assessmentAttemptRepository.findById(attemptId)
                .orElseThrow(() -> new ResourceNotFoundException("Assessment attempt not found"));

        Assessment assessment = attempt.getAssignment().getAssessment();
        verifyOwnership(hr, assessment);

        if (!"SUBMITTED".equals(attempt.getStatus())) {
            throw new InvalidOperationException("Only submitted attempts can be evaluated");
        }

        List<AssessmentQuestion> questions =
                assessmentQuestionRepository
                        .findByAssessmentOrderByQuestionOrderAscQuestionIdAsc(assessment);

        Map<Integer, AssessmentQuestion> questionById = questions.stream()
                .collect(Collectors.toMap(
                        AssessmentQuestion::getQuestionId,
                        question -> question
                ));

        List<AssessmentAnswer> existingAnswers = assessmentAnswerRepository.findByAttempt(attempt);
        Map<Integer, AssessmentAnswer> answerByQuestionId = existingAnswers.stream()
                .collect(Collectors.toMap(
                        answer -> answer.getQuestion().getQuestionId(),
                        answer -> answer,
                        (first, second) -> second
                ));

        // Apply manual evaluations for TEXT questions
        if (request != null && request.getEvaluations() != null) {
            for (EvaluateAnswerItemRequest item : request.getEvaluations()) {
                AssessmentQuestion question = questionById.get(item.getQuestionId());
                if (question == null) {
                    throw new InvalidOperationException(
                            "Question #" + item.getQuestionId() + " does not belong to this assessment");
                }
                if (question.getQuestionType() != QuestionType.TEXT) {
                    throw new InvalidOperationException(
                            "Only TEXT questions can be manually graded (question #" + item.getQuestionId() + ")");
                }
                if (item.getMarksObtained() < 0 || item.getMarksObtained() > question.getMarks()) {
                    throw new InvalidOperationException(
                            "Marks for question #" + item.getQuestionId()
                                    + " must be between 0 and " + question.getMarks());
                }

                AssessmentAnswer answer = answerByQuestionId.get(question.getQuestionId());
                if (answer == null) {
                    answer = new AssessmentAnswer();
                    answer.setAttempt(attempt);
                    answer.setQuestion(question);
                    answer.setSelectedAnswer(null);
                }

                answer.setMarksObtained(item.getMarksObtained());
                answer.setIsCorrect(item.getMarksObtained() > 0);
                AssessmentAnswer savedAnswer = assessmentAnswerRepository.save(answer);
                answerByQuestionId.put(question.getQuestionId(), savedAnswer);
            }
        }

        // Recompute total score and percentage
        int score = answerByQuestionId.values().stream()
                .map(AssessmentAnswer::getMarksObtained)
                .filter(marks -> marks != null)
                .mapToInt(Integer::intValue)
                .sum();

        int totalMarks = attempt.getTotalMarks() != null && attempt.getTotalMarks() > 0
                ? attempt.getTotalMarks()
                : questions.stream().mapToInt(AssessmentQuestion::getMarks).sum();

        if (totalMarks <= 0) {
            throw new InvalidOperationException("Total assessment marks must be greater than zero");
        }

        BigDecimal percentage = BigDecimal.valueOf(score)
                .multiply(BigDecimal.valueOf(100))
                .divide(BigDecimal.valueOf(totalMarks), 2, RoundingMode.HALF_UP);

        long pendingManualCount = countPendingManual(questions, answerByQuestionId);

        // Determine updated result (explicit override or auto-calculated)
        String resultOverride = request != null && request.getResultOverride() != null
                ? request.getResultOverride().trim().toUpperCase()
                : "";

        String result;
        if (!resultOverride.isEmpty()) {
            if (!ALLOWED_RESULTS.contains(resultOverride)) {
                throw new InvalidOperationException("Result must be PASS, FAIL, or PENDING");
            }
            result = resultOverride;
        } else if (pendingManualCount > 0) {
            result = "PENDING";
        } else {
            result = percentage.compareTo(BigDecimal.valueOf(assessment.getPassingPercentage())) >= 0
                    ? "PASS"
                    : "FAIL";
        }

        attempt.setScore(score);
        attempt.setTotalMarks(totalMarks);
        attempt.setPercentage(percentage);
        attempt.setResult(result);

        AssessmentAttempt savedAttempt = assessmentAttemptRepository.save(attempt);

        return buildAttemptAnswersResponse(savedAttempt, assessment);
    }

    private AttemptAnswersResponse buildAttemptAnswersResponse(
            AssessmentAttempt attempt,
            Assessment assessment) {

        List<AssessmentQuestion> questions =
                assessmentQuestionRepository
                        .findByAssessmentOrderByQuestionOrderAscQuestionIdAsc(assessment);

        Map<Integer, AssessmentAnswer> answerByQuestionId =
                assessmentAnswerRepository.findByAttempt(attempt).stream()
                        .collect(Collectors.toMap(
                                answer -> answer.getQuestion().getQuestionId(),
                                answer -> answer,
                                (first, second) -> second
                        ));

        List<AttemptAnswerDetailResponse> questionDetails = questions.stream()
                .map(question -> {
                    AssessmentAnswer answer = answerByQuestionId.get(question.getQuestionId());
                    boolean needsEvaluation = question.getQuestionType() == QuestionType.TEXT
                            && (answer == null || answer.getIsCorrect() == null);

                    return AttemptAnswerDetailResponse.builder()
                            .questionId(question.getQuestionId())
                            .questionOrder(question.getQuestionOrder())
                            .questionText(question.getQuestionText())
                            .questionType(question.getQuestionType())
                            .optionA(question.getOptionA())
                            .optionB(question.getOptionB())
                            .optionC(question.getOptionC())
                            .optionD(question.getOptionD())
                            .correctAnswer(question.getCorrectAnswer())
                            .maxMarks(question.getMarks())
                            .answerId(answer != null ? answer.getAnswerId() : null)
                            .selectedAnswer(answer != null ? answer.getSelectedAnswer() : null)
                            .marksObtained(answer != null && answer.getMarksObtained() != null
                                    ? answer.getMarksObtained()
                                    : 0)
                            .isCorrect(answer != null ? answer.getIsCorrect() : null)
                            .needsEvaluation(needsEvaluation)
                            .build();
                })
                .toList();

        long pendingManualCount = countPendingManual(questions, answerByQuestionId);

        return AttemptAnswersResponse.builder()
                .attemptId(attempt.getAttemptId())
                .assignmentId(attempt.getAssignment().getAssignmentId())
                .assessmentId(assessment.getAssessmentId())
                .assessmentTitle(assessment.getTitle())
                .assessmentType(assessment.getAssessmentType())
                .applicationId(attempt.getAssignment().getApplication().getApplicationId())
                .applicationStatus(attempt.getAssignment().getApplication().getApplicationStatus())
                .candidateId(attempt.getAssignment().getCandidate().getUserId())
                .candidateName(attempt.getAssignment().getCandidate().getFullName())
                .candidateEmail(attempt.getAssignment().getCandidate().getEmail())
                .passingPercentage(assessment.getPassingPercentage())
                .status(attempt.getStatus())
                .startedAt(attempt.getStartedAt())
                .submittedAt(attempt.getSubmittedAt())
                .score(attempt.getScore())
                .totalMarks(attempt.getTotalMarks())
                .percentage(attempt.getPercentage())
                .result(attempt.getResult())
                .pendingManualCount(pendingManualCount)
                .questions(questionDetails)
                .build();
    }
}
