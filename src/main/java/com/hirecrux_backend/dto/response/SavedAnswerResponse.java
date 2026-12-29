package com.hirecrux_backend.dto.response;

import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class SavedAnswerResponse {
    private Integer questionId;
    private String selectedAnswer;
}
