package com.hirecrux_backend.repository;

import com.hirecrux_backend.entity.Assessment;
import com.hirecrux_backend.entity.AssignAssessment;
import com.hirecrux_backend.entity.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface AssessmentRepository extends JpaRepository<Assessment, Integer> {
    List<Assessment> findByCreatedByOrderByCreatedAtDesc(User createdBy);
}
