package com.hirecrux_backend.service.impl;

import com.hirecrux_backend.dto.request.AssessmentRequest;
import com.hirecrux_backend.dto.response.AssessmentResponse;
import com.hirecrux_backend.dto.response.AssignAssessmentResponse;
import com.hirecrux_backend.entity.Assessment;
import com.hirecrux_backend.entity.AssessmentAttempt;
import com.hirecrux_backend.entity.AssignAssessment;
import com.hirecrux_backend.entity.User;
import com.hirecrux_backend.enums.AssessmentStatus;
import com.hirecrux_backend.enums.UserRole;
import com.hirecrux_backend.exception.InvalidOperationException;
import com.hirecrux_backend.exception.ResourceNotFoundException;
import com.hirecrux_backend.exception.AccessDeniedException;
import com.hirecrux_backend.repository.AssessmentAttemptRepository;
import com.hirecrux_backend.repository.AssessmentQuestionRepository;
import com.hirecrux_backend.repository.AssessmentRepository;
import com.hirecrux_backend.repository.AssignAssessmentRepository;
import com.hirecrux_backend.repository.UserRepository;
import com.hirecrux_backend.service.AssessmentService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
public class AssessmentServiceImpl implements AssessmentService {
    private final AssessmentRepository assessmentRepository;
    private final AssessmentQuestionRepository assessmentQuestionRepository;
    private final AssessmentAttemptRepository assessmentAttemptRepository;
    private final UserRepository userRepository;
    private final AssignAssessmentRepository assignAssessmentRepository;

    @Override
    public AssessmentResponse createAssessment(AssessmentRequest request){
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        UserDetails userDetails = (UserDetails) authentication.getPrincipal();
        String email = userDetails.getUsername();

        Optional<User> userOptional = userRepository.findByEmail(email);
        if(userOptional.isEmpty()){
            throw new ResourceNotFoundException("User Not Found");
        }

        User user = userOptional.get();
        if(user.getRole() != UserRole.HR){
            throw new AccessDeniedException("Only HR can create assessment");
        }

        Assessment assessment = new Assessment();
        assessment.setTitle(request.getTitle());
        assessment.setDescription(request.getDescription());
        assessment.setDurationMinutes(request.getDurationMinutes());
        assessment.setPassingPercentage(request.getPassingPercentage());
        assessment.setAssessmentType(request.getAssessmentType());
        assessment.setCreatedBy(user);
        assessment.setAssessmentStatus(AssessmentStatus.DRAFT);

        Assessment savedAssessment = assessmentRepository.save(assessment);

        AssessmentResponse assessmentResponse = AssessmentResponse.builder()
                .assessmentId(savedAssessment.getAssessmentId())
                .title(savedAssessment.getTitle())
                .description(savedAssessment.getDescription())
                .durationMinutes(savedAssessment.getDurationMinutes())
                .passingPercentage(savedAssessment.getPassingPercentage())
                .assessmentType(savedAssessment.getAssessmentType())
                .assessmentStatus(savedAssessment.getAssessmentStatus())
                .createdBy(savedAssessment.getCreatedBy().getFullName())
                .createdAt(savedAssessment.getCreatedAt())
                .updatedAt(savedAssessment.getUpdatedAt())
                .build();

        return assessmentResponse;
    }

    @Override
    public AssessmentResponse updateAssessment(Integer assessmentId, AssessmentRequest request){
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        UserDetails userDetails = (UserDetails) authentication.getPrincipal();
        String email = userDetails.getUsername();
        Optional<User> userOptional = userRepository.findByEmail(email);
        if(userOptional.isEmpty()){
            throw new ResourceNotFoundException("User not found");
        }
        User user = userOptional.get();

        Optional<Assessment> assessmentOptional = assessmentRepository.findById(assessmentId);
        if(assessmentOptional.isEmpty()){
            throw new ResourceNotFoundException("Assessment not found");
        }
        Assessment assessment = assessmentOptional.get();

        if(user.getRole() != UserRole.HR){
            throw new AccessDeniedException("Only HR can update");
        }
        if (!user.getUserId().equals(assessment.getCreatedBy().getUserId())) {
            throw new AccessDeniedException("Not allowed");
        }

        if(assessment.getAssessmentStatus() != AssessmentStatus.DRAFT){
            throw new InvalidOperationException("Can't Update");
        }
        assessment.setTitle(request.getTitle());
        assessment.setDescription(request.getDescription());
        assessment.setDurationMinutes(request.getDurationMinutes());
        assessment.setPassingPercentage(request.getPassingPercentage());
        assessment.setAssessmentType(request.getAssessmentType());

        Assessment savedAssessment = assessmentRepository.save(assessment);
        AssessmentResponse response = AssessmentResponse.builder()
                .assessmentId(savedAssessment.getAssessmentId())
                .title(savedAssessment.getTitle())
                .description(savedAssessment.getDescription())
                .durationMinutes(savedAssessment.getDurationMinutes())
                .passingPercentage(savedAssessment.getPassingPercentage())
                .assessmentType(savedAssessment.getAssessmentType())
                .assessmentStatus(savedAssessment.getAssessmentStatus())
                .createdBy(savedAssessment.getCreatedBy().getFullName())
                .createdAt(savedAssessment.getCreatedAt())
                .updatedAt(savedAssessment.getUpdatedAt())
                .build();
        return response;
    }

    @Override
    public AssessmentResponse publishAssessment(Integer assessmentId){
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        UserDetails userDetails = (UserDetails) authentication.getPrincipal();
        String email = userDetails.getUsername();
        Optional<User> userOptional = userRepository.findByEmail(email);
        if(userOptional.isEmpty()){
            throw new ResourceNotFoundException("User not found");
        }
        User user = userOptional.get();

        Optional<Assessment> assessmentOptional = assessmentRepository.findById(assessmentId);
        if(assessmentOptional.isEmpty()){
            throw new ResourceNotFoundException("Assessment not found");
        }
        Assessment assessment = assessmentOptional.get();

        if(user.getRole() != UserRole.HR){
            throw new AccessDeniedException("Only HR can publish");
        }
        if (!user.getUserId().equals(assessment.getCreatedBy().getUserId())){
            throw new AccessDeniedException("Not allowed");
        }

        if(assessment.getAssessmentStatus() == AssessmentStatus.PUBLISHED){
            throw new InvalidOperationException("Already published");
        }

        if(assessment.getAssessmentStatus() != AssessmentStatus.DRAFT){
            throw new InvalidOperationException("Not able to publish");
        }

        // Check whether the assessment contains at least one question
        if (assessmentQuestionRepository.findByAssessment(assessment).isEmpty()) {
            throw new InvalidOperationException(
                    "Cannot publish an assessment without questions");
        }

        assessment.setAssessmentStatus(AssessmentStatus.PUBLISHED);
        Assessment savedAssessment = assessmentRepository.save(assessment);
        AssessmentResponse publishResponse = AssessmentResponse.builder()
                .assessmentId(savedAssessment.getAssessmentId())
                .title(savedAssessment.getTitle())
                .description(savedAssessment.getDescription())
                .durationMinutes(savedAssessment.getDurationMinutes())
                .passingPercentage(savedAssessment.getPassingPercentage())
                .assessmentType(savedAssessment.getAssessmentType())
                .assessmentStatus(savedAssessment.getAssessmentStatus())
                .createdBy(savedAssessment.getCreatedBy().getFullName())
                .createdAt(savedAssessment.getCreatedAt())
                .updatedAt(savedAssessment.getUpdatedAt())
                .build();
        return publishResponse;
    }

    @Override
    public AssessmentResponse closeAssessment(Integer assessmentId){
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        UserDetails userDetails = (UserDetails) authentication.getPrincipal();
        String email = userDetails.getUsername();
        Optional<User> userOptional = userRepository.findByEmail(email);
        if(userOptional.isEmpty()){
            throw new ResourceNotFoundException("User not found");
        }
        User user = userOptional.get();

        Optional<Assessment> assessmentOptional = assessmentRepository.findById(assessmentId);
        if(assessmentOptional.isEmpty()){
            throw new ResourceNotFoundException("Assessment not found");
        }
        Assessment assessment = assessmentOptional.get();

        if(user.getRole() != UserRole.HR){
            throw new AccessDeniedException("Only HR can close assessment");
        }
        if (!user.getUserId().equals(assessment.getCreatedBy().getUserId())) {
            throw new AccessDeniedException("Not allowed");
        }

        if(assessment.getAssessmentStatus() == AssessmentStatus.CLOSED){
            throw new InvalidOperationException("Already closed");
        }

        if(assessment.getAssessmentStatus() != AssessmentStatus.PUBLISHED){
            throw new InvalidOperationException("Assessment must be published before closing");
        }

        assessment.setAssessmentStatus(AssessmentStatus.CLOSED);
        Assessment savedAssessment = assessmentRepository.save(assessment);
        AssessmentResponse closeResponse = AssessmentResponse.builder()
                .assessmentId(savedAssessment.getAssessmentId())
                .title(savedAssessment.getTitle())
                .description(savedAssessment.getDescription())
                .durationMinutes(savedAssessment.getDurationMinutes())
                .passingPercentage(savedAssessment.getPassingPercentage())
                .assessmentType(savedAssessment.getAssessmentType())
                .assessmentStatus(savedAssessment.getAssessmentStatus())
                .createdBy(savedAssessment.getCreatedBy().getFullName())
                .createdAt(savedAssessment.getCreatedAt())
                .updatedAt(savedAssessment.getUpdatedAt())
                .build();
        return closeResponse;
    }

    @Override
    public List<AssessmentResponse> getMyAssessments() {

        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        UserDetails userDetails =
                (UserDetails) authentication.getPrincipal();

        String email = userDetails.getUsername();

        User user = userRepository.findByEmail(email)
                .orElseThrow(() ->
                        new ResourceNotFoundException("User not found"));

        if (user.getRole() != UserRole.HR) {
            throw new AccessDeniedException(
                    "Only HR can view created assessments");
        }

        List<Assessment> assessments =
                assessmentRepository.findByCreatedByOrderByCreatedAtDesc(user);

        return assessments.stream()
                .map(assessment -> AssessmentResponse.builder()
                        .assessmentId(assessment.getAssessmentId())
                        .title(assessment.getTitle())
                        .description(assessment.getDescription())
                        .durationMinutes(assessment.getDurationMinutes())
                        .passingPercentage(assessment.getPassingPercentage())
                        .assessmentType(assessment.getAssessmentType())
                        .assessmentStatus(assessment.getAssessmentStatus())
                        .createdBy(assessment.getCreatedBy().getFullName())
                        .createdAt(assessment.getCreatedAt())
                        .updatedAt(assessment.getUpdatedAt())
                        .build())
                .toList();
    }

    @Override
    public List<AssignAssessmentResponse> getCandidateAssessments() {

        Authentication authentication =
                SecurityContextHolder.getContext().getAuthentication();

        UserDetails userDetails =
                (UserDetails) authentication.getPrincipal();

        String email = userDetails.getUsername();

        User candidate = userRepository.findByEmail(email)
                .orElseThrow(() ->
                        new ResourceNotFoundException("User not found"));

        if (candidate.getRole() != UserRole.CANDIDATE) {
            throw new AccessDeniedException(
                    "Only candidates can view their assessments");
        }

        List<AssignAssessment> assignments =
                assignAssessmentRepository.findByCandidate(candidate);

        if (assignments.isEmpty()) {
            return List.of();
        }

        // Batch-fetch attempts for all assignments (avoid N+1 queries)
        Map<Integer, AssessmentAttempt> attemptByAssignmentId =
                assessmentAttemptRepository.findByAssignmentIn(assignments).stream()
                        .collect(Collectors.toMap(
                                attempt -> attempt.getAssignment().getAssignmentId(),
                                attempt -> attempt,
                                (first, second) -> second
                        ));

        LocalDateTime now = LocalDateTime.now();

        return assignments.stream()
                .map(assignment -> {
                    Assessment assessment = assignment.getAssessment();
                    AssessmentAttempt attempt = attemptByAssignmentId.get(assignment.getAssignmentId());

                    Long remainingSeconds = null;
                    if (attempt != null
                            && "IN_PROGRESS".equals(attempt.getStatus())
                            && attempt.getStartedAt() != null) {
                        LocalDateTime deadline = attempt.getStartedAt()
                                .plusMinutes(assessment.getDurationMinutes());
                        remainingSeconds = Math.max(0L, Duration.between(now, deadline).getSeconds());
                    }

                    return AssignAssessmentResponse.builder()
                            .assignmentId(assignment.getAssignmentId())
                            .assessmentId(assessment.getAssessmentId())
                            .assessmentTitle(assessment.getTitle())
                            .assessmentType(assessment.getAssessmentType())
                            .durationMinutes(assessment.getDurationMinutes())
                            .passingPercentage(assessment.getPassingPercentage())
                            .candidateId(assignment.getCandidate().getUserId())
                            .applicationId(assignment.getApplication().getApplicationId())
                            .status(assignment.getStatus())
                            .dueAt(assignment.getDueAt())
                            .assignedAt(assignment.getAssignedAt())
                            .attemptId(attempt != null ? attempt.getAttemptId() : null)
                            .attemptStatus(attempt != null ? attempt.getStatus() : null)
                            .attemptStartedAt(attempt != null ? attempt.getStartedAt() : null)
                            .attemptSubmittedAt(attempt != null ? attempt.getSubmittedAt() : null)
                            .attemptScore(attempt != null ? attempt.getScore() : null)
                            .attemptTotalMarks(attempt != null ? attempt.getTotalMarks() : null)
                            .attemptPercentage(attempt != null ? attempt.getPercentage() : null)
                            .attemptResult(attempt != null ? attempt.getResult() : null)
                            .remainingSeconds(remainingSeconds)
                            .build();
                })
                .toList();
    }
}
