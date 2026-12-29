package com.hirecrux_backend.service.impl;

import com.hirecrux_backend.dto.request.AssignAssessmentRequest;
import com.hirecrux_backend.dto.response.AssignAssessmentResponse;
import com.hirecrux_backend.entity.Application;
import com.hirecrux_backend.entity.Assessment;
import com.hirecrux_backend.entity.AssignAssessment;
import com.hirecrux_backend.entity.User;
import com.hirecrux_backend.enums.AssessmentStatus;
import com.hirecrux_backend.enums.UserRole;
import com.hirecrux_backend.exception.AccessDeniedException;
import com.hirecrux_backend.exception.DuplicateResourceException;
import com.hirecrux_backend.exception.InvalidOperationException;
import com.hirecrux_backend.exception.ResourceNotFoundException;
import com.hirecrux_backend.repository.*;
import com.hirecrux_backend.service.AssignAssessmentService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.Optional;

@Service
@RequiredArgsConstructor
public class AssignAssessmentServiceImpl implements AssignAssessmentService {
    private final AssignAssessmentRepository assignAssessmentRepository;
    private final UserRepository userRepository;
    private final AssessmentRepository assessmentRepository;
    private final ApplicationRepository applicationRepository;

    @Override
    public AssignAssessmentResponse assignAssessment(AssignAssessmentRequest request){
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        UserDetails userDetails = (UserDetails) authentication.getPrincipal();
        String email = userDetails.getUsername();
        Optional<User> userOptional = userRepository.findByEmail(email);
        if(userOptional.isEmpty()){
            throw new ResourceNotFoundException("User not found");
        }
        User user = userOptional.get();
        if(user.getRole() != UserRole.HR){
            throw new AccessDeniedException("Only HR can Assign the assessment");
        }

        Optional<Assessment> assessmentOptional = assessmentRepository.findById(request.getAssessmentId());
        if(assessmentOptional.isEmpty()){
            throw new ResourceNotFoundException("Assessment not found");
        }
        Assessment assessment = assessmentOptional.get();
        if(assessment.getAssessmentStatus() != AssessmentStatus.PUBLISHED){
            throw new InvalidOperationException("Only published assessment can be assigned");
        }
        if(!assessment.getCreatedBy().getUserId().equals(user.getUserId())){
            throw new AccessDeniedException(
                    "You can assign only your own assessments");
        }

        Optional<User> candidateOptional = userRepository.findById(request.getCandidateId());
        if(candidateOptional.isEmpty()){
            throw new ResourceNotFoundException("Candidate not found");
        }
        User candidate = candidateOptional.get();
        if(candidate.getRole() != UserRole.CANDIDATE){
            throw new InvalidOperationException("Assessments can only be assigned to candidates");
        }

        Optional<Application> applicationOptional = applicationRepository.findById(request.getApplicationId());
        if(applicationOptional.isEmpty()){
            throw new ResourceNotFoundException("Application does not exist");
        }
        Application application = applicationOptional.get();
        if(!application.getJob().getHr().getUserId().equals(user.getUserId())){
            throw new AccessDeniedException(
                    "You can assign assessments only to applications for your own jobs");
        }
        if(!application.getCandidate().getUserId()
                .equals(candidate.getUserId())){
            throw new InvalidOperationException(
                    "Application does not belong to the selected candidate");
        }
        if(request.getDueAt() != null && !request.getDueAt().isAfter(LocalDateTime.now())){
            throw new InvalidOperationException(
                    "Due date and time must be in the future");
        }
        if(assignAssessmentRepository.existsByAssessmentAndCandidateAndApplication(assessment,candidate,application)){
            throw new DuplicateResourceException("Assignment already exist");
        }

        AssignAssessment assignAssessment = new AssignAssessment();
        assignAssessment.setAssessment(assessment);
        assignAssessment.setCandidate(candidate);
        assignAssessment.setApplication(application);
        assignAssessment.setDueAt(request.getDueAt());

        AssignAssessment savedAssignment = assignAssessmentRepository.save(assignAssessment);

        AssignAssessmentResponse response = AssignAssessmentResponse.builder()
                .assignmentId(savedAssignment.getAssignmentId())
                .assessmentId(assessment.getAssessmentId())
                .assessmentTitle(assessment.getTitle())
                .assessmentType(assessment.getAssessmentType())
                .durationMinutes(assessment.getDurationMinutes())
                .passingPercentage(assessment.getPassingPercentage())
                .applicationId(savedAssignment.getApplication().getApplicationId())
                .candidateId(savedAssignment.getCandidate().getUserId())
                .status(savedAssignment.getStatus())
                .dueAt(savedAssignment.getDueAt())
                .assignedAt(savedAssignment.getAssignedAt())
                .build();

        return response;
    }
}
