package com.hirecrux_backend.dto.response;

import com.hirecrux_backend.enums.QuestionType;
import lombok.Builder;
import lombok.Data;

@Data
@Builder
public class AttemptAnswerDetailResponse {
    private Integer questionId;
    private Integer questionOrder;
    private String questionText;
    private QuestionType questionType;
    private String optionA;
    private String optionB;
    private String optionC;
    private String optionD;
    private String correctAnswer;
    private Integer maxMarks;
    private Integer answerId;
    private String selectedAnswer;
    private Integer marksObtained;
    private Boolean isCorrect;
    private Boolean needsEvaluation;
}
