package com.hirecrux_backend.service.impl;

import com.hirecrux_backend.dto.request.StartAssessmentRequest;
import com.hirecrux_backend.dto.response.SavedAnswerResponse;
import com.hirecrux_backend.dto.response.StartAssessmentResponse;
import com.hirecrux_backend.entity.AssessmentAnswer;
import com.hirecrux_backend.entity.AssessmentAttempt;
import com.hirecrux_backend.entity.AssignAssessment;
import com.hirecrux_backend.entity.User;
import com.hirecrux_backend.enums.AssessmentStatus;
import com.hirecrux_backend.enums.UserRole;
import com.hirecrux_backend.exception.AccessDeniedException;
import com.hirecrux_backend.exception.InvalidOperationException;
import com.hirecrux_backend.exception.ResourceNotFoundException;
import com.hirecrux_backend.repository.AssessmentAnswerRepository;
import com.hirecrux_backend.repository.AssessmentAttemptRepository;
import com.hirecrux_backend.repository.AssessmentQuestionRepository;
import com.hirecrux_backend.repository.AssignAssessmentRepository;
import com.hirecrux_backend.repository.UserRepository;
import com.hirecrux_backend.service.AssessmentAttemptService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class AssessmentAttemptServiceImpl implements AssessmentAttemptService {
    private final AssessmentAttemptRepository assessmentAttemptRepository;
    private final AssignAssessmentRepository assignAssessmentRepository;
    private final AssessmentAnswerRepository assessmentAnswerRepository;
    private final UserRepository userRepository;
    private final AssessmentQuestionRepository assessmentQuestionRepository;

    @Override
    @Transactional
    public StartAssessmentResponse startAssessment(StartAssessmentRequest request){
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        UserDetails userDetails = (UserDetails) authentication.getPrincipal();
        String email = userDetails.getUsername();

        Optional<User> userOptional = userRepository.findByEmail(email);
        if(userOptional.isEmpty()){
            throw new ResourceNotFoundException("User not found");
        }
        User user = userOptional.get();
        if(user.getRole() != UserRole.CANDIDATE){
            throw new AccessDeniedException("Only candidate can attend the assessment");
        }

        AssignAssessment assignAssessment =
                assignAssessmentRepository.findById(request.getAssignmentId())
                        .orElseThrow(() ->
                                new ResourceNotFoundException(
                                        "Assignment not found"));

        // 4. Verify that the assignment belongs to this candidate
        if (!assignAssessment.getCandidate().getUserId()
                .equals(user.getUserId())) {
            throw new AccessDeniedException(
                    "You can start only your own assigned assessments");
        }

        // 5. Verify that the assessment is published
        if (assignAssessment.getAssessment().getAssessmentStatus()
                != AssessmentStatus.PUBLISHED) {
            throw new InvalidOperationException(
                    "Only published assessments can be started");
        }

        // 6. Check the assignment deadline, if one exists
        if (assignAssessment.getDueAt() != null
                && !assignAssessment.getDueAt().isAfter(LocalDateTime.now())) {
            throw new InvalidOperationException(
                    "The assessment deadline has passed");
        }

        // 7. Prevent duplicate attempts
        if (assessmentAttemptRepository
                .findByAssignment(assignAssessment).isPresent()) {
            throw new InvalidOperationException(
                    "An attempt already exists for this assignment");
        }

        // 8. Calculate the total marks from the assessment questions
        int totalMarks = assessmentQuestionRepository
                .findByAssessment(assignAssessment.getAssessment())
                .stream()
                .mapToInt(question -> question.getMarks())
                .sum();

        if (totalMarks <= 0) {
            throw new InvalidOperationException(
                    "The assessment must contain questions with valid marks");
        }

        // 9. Create and initialize the attempt and mark assignment IN_PROGRESS
        LocalDateTime now = LocalDateTime.now();
        AssessmentAttempt attempt = new AssessmentAttempt();

        attempt.setAssignment(assignAssessment);
        attempt.setStartedAt(now);
        attempt.setStatus("IN_PROGRESS");
        attempt.setScore(0);
        attempt.setTotalMarks(totalMarks);

        AssessmentAttempt savedAttempt =
                assessmentAttemptRepository.save(attempt);

        assignAssessment.setStatus("IN_PROGRESS");
        assignAssessmentRepository.save(assignAssessment);

        int durationMinutes = savedAttempt.getAssignment()
                .getAssessment()
                .getDurationMinutes();
        LocalDateTime startedAt = savedAttempt.getStartedAt() != null
                ? savedAttempt.getStartedAt()
                : now;
        LocalDateTime deadline = startedAt.plusMinutes(durationMinutes);
        long remainingSeconds = Math.max(0L, Duration.between(LocalDateTime.now(), deadline).getSeconds());

        // 10. Build the response
        return StartAssessmentResponse.builder()
                .attemptId(savedAttempt.getAttemptId())
                .assignmentId(savedAttempt.getAssignment().getAssignmentId())
                .status(savedAttempt.getStatus())
                .startedAt(startedAt)
                .deadline(deadline)
                .submittedAt(savedAttempt.getSubmittedAt())
                .durationMinutes(durationMinutes)
                .remainingSeconds(remainingSeconds)
                .build();

    }

    @Override
    @Transactional(readOnly = true)
    public List<SavedAnswerResponse> getSavedAnswers(Integer attemptId) {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        UserDetails userDetails = (UserDetails) authentication.getPrincipal();
        String email = userDetails.getUsername();

        User user = userRepository.findByEmail(email)
                .orElseThrow(() -> new ResourceNotFoundException("User not found"));

        if (user.getRole() != UserRole.CANDIDATE) {
            throw new AccessDeniedException("Only candidates can view saved answers");
        }

        AssessmentAttempt attempt = assessmentAttemptRepository.findById(attemptId)
                .orElseThrow(() -> new ResourceNotFoundException("Assessment attempt not found"));

        if (!attempt.getAssignment().getCandidate().getUserId().equals(user.getUserId())) {
            throw new AccessDeniedException("You cannot view another candidate's answers");
        }

        List<AssessmentAnswer> answers = assessmentAnswerRepository.findByAttempt(attempt);

        // Never expose isCorrect or marksObtained to candidates here
        return answers.stream()
                .filter(answer -> answer.getSelectedAnswer() != null)
                .map(answer -> SavedAnswerResponse.builder()
                        .questionId(answer.getQuestion().getQuestionId())
                        .selectedAnswer(answer.getSelectedAnswer())
                        .build())
                .toList();
    }
}
