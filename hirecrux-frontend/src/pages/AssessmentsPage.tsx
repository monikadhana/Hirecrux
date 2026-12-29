
import { useEffect, useMemo, useState } from "react";
import {
    ClipboardList,
    Plus,
    Trash2,
    RefreshCw,
    Send,
    X,
    BookOpen,
    CheckCircle2,
    AlertCircle,
    Clock3,
    Target,
} from "lucide-react";
import api from "../lib/api";
import "./Assessments.css";

type QuestionType = "SINGLE_CHOICE" | "MULTIPLE_CHOICE" | "TEXT";

interface Assessment {
    assessmentId: number;
    title: string;
    description?: string;
    durationMinutes: number;
    passingPercentage: number;
    assessmentType: string;
    assessmentStatus: string;
    createdBy?: string;
    createdAt?: string;
    updatedAt?: string;
}

interface AssessmentQuestion {
    questionId: number;
    assessmentId: number;
    questionText: string;
    questionType: QuestionType;
    optionA?: string;
    optionB?: string;
    optionC?: string;
    optionD?: string;
    marks: number;
    questionOrder: number;
}

interface QuestionForm {
    questionText: string;
    questionType: QuestionType;
    optionA: string;
    optionB: string;
    optionC: string;
    optionD: string;
    correctAnswer: string;
    marks: number;
}

const initialQuestion: QuestionForm = {
    questionText: "",
    questionType: "SINGLE_CHOICE",
    optionA: "",
    optionB: "",
    optionC: "",
    optionD: "",
    correctAnswer: "",
    marks: 1,
};

const initialAssessmentForm = {
    title: "",
    description: "",
    durationMinutes: 30,
    passingPercentage: 50,
    assessmentType: "",
};

export default function AssessmentsPage() {
    const [assessments, setAssessments] = useState<Assessment[]>([]);
    const [selectedAssessment, setSelectedAssessment] =
        useState<Assessment | null>(null);

    const [questions, setQuestions] = useState<AssessmentQuestion[]>([]);

    const [assessmentForm, setAssessmentForm] =
        useState(initialAssessmentForm);

    const [questionForm, setQuestionForm] =
        useState<QuestionForm>(initialQuestion);

    const [loading, setLoading] = useState(true);
    const [creating, setCreating] = useState(false);
    const [savingQuestion, setSavingQuestion] = useState(false);
    const [actionLoading, setActionLoading] = useState(false);

    const [error, setError] = useState("");
    const [notice, setNotice] = useState("");
    const [filter, setFilter] = useState("ALL");

    const getErrorMessage = (err: unknown) => {
        const error = err as {
            response?: {
                data?: {
                    message?: string;
                    error?: string;
                };
            };
        };

        return (
            error.response?.data?.message ||
            error.response?.data?.error ||
            "Something went wrong. Please try again."
        );
    };

    // GET all assessments created by logged-in HR
    const loadAssessments = async () => {
        try {
            setLoading(true);
            setError("");

            const response = await api.get(
                "/api/assessment/my-assessments"
            );

            const data: Assessment[] = Array.isArray(response.data)
                ? response.data
                : [];

            setAssessments(data);

            // Refresh selected assessment with latest backend data
            if (selectedAssessment) {
                const updated = data.find(
                    (item) =>
                        item.assessmentId === selectedAssessment.assessmentId
                );

                if (updated) {
                    setSelectedAssessment(updated);
                } else {
                    setSelectedAssessment(null);
                    setQuestions([]);
                }
            }
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setLoading(false);
        }
    };

    // GET questions for selected assessment
    const loadQuestions = async (assessmentId: number) => {
        try {
            const response = await api.get(
                `/api/assessmentQuestion/${assessmentId}/questions`
            );

            setQuestions(
                Array.isArray(response.data) ? response.data : []
            );
        } catch (err) {
            setQuestions([]);
            setError(getErrorMessage(err));
        }
    };

    useEffect(() => {
        void loadAssessments();
    }, []);

    const filteredAssessments = useMemo(() => {
        if (filter === "ALL") return assessments;

        return assessments.filter(
            (item) => item.assessmentStatus === filter
        );
    }, [assessments, filter]);

    const draftCount = assessments.filter(
        (item) => item.assessmentStatus === "DRAFT"
    ).length;

    const publishedCount = assessments.filter(
        (item) => item.assessmentStatus === "PUBLISHED"
    ).length;

    const closedCount = assessments.filter(
        (item) => item.assessmentStatus === "CLOSED"
    ).length;

    const selectAssessment = async (assessment: Assessment) => {
        setSelectedAssessment(assessment);
        setQuestions([]);
        setQuestionForm(initialQuestion);
        setError("");
        setNotice("");

        await loadQuestions(assessment.assessmentId);
    };

    // CREATE assessment
    const createAssessment = async (event: React.FormEvent) => {
        event.preventDefault();

        try {
            setCreating(true);
            setError("");
            setNotice("");

            const payload = {
                title: assessmentForm.title.trim(),
                description: assessmentForm.description.trim(),
                durationMinutes: Number(
                    assessmentForm.durationMinutes
                ),
                passingPercentage: Number(
                    assessmentForm.passingPercentage
                ),
                assessmentType: assessmentForm.assessmentType.trim(),
            };

            const response = await api.post(
                "/api/assessment/create-assessment",
                payload
            );

            const createdAssessment: Assessment = response.data;

            setAssessmentForm(initialAssessmentForm);
            setNotice("Assessment created successfully.");

            await loadAssessments();

            setSelectedAssessment(createdAssessment);
            setQuestions([]);
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setCreating(false);
        }
    };

    // ADD question
    const addQuestion = async (event: React.FormEvent) => {
        event.preventDefault();

        if (!selectedAssessment) return;

        const isChoiceQuestion =
            questionForm.questionType === "SINGLE_CHOICE" ||
            questionForm.questionType === "MULTIPLE_CHOICE";

        if (
            isChoiceQuestion &&
            (!questionForm.optionA.trim() ||
                !questionForm.optionB.trim())
        ) {
            setError("Option A and Option B are required.");
            return;
        }

        if (isChoiceQuestion && !questionForm.correctAnswer.trim()) {
            setError("Please enter the correct answer.");
            return;
        }

        try {
            setSavingQuestion(true);
            setError("");
            setNotice("");

            const payload = {
                questionText: questionForm.questionText.trim(),
                questionType: questionForm.questionType,
                optionA: isChoiceQuestion
                    ? questionForm.optionA.trim()
                    : null,
                optionB: isChoiceQuestion
                    ? questionForm.optionB.trim()
                    : null,
                optionC: isChoiceQuestion
                    ? questionForm.optionC.trim() || null
                    : null,
                optionD: isChoiceQuestion
                    ? questionForm.optionD.trim() || null
                    : null,
                correctAnswer: isChoiceQuestion
                    ? questionForm.correctAnswer
                        .split(",")
                        .map((answer) => answer.trim().toUpperCase())
                        .join(",")
                    : null,
                marks: Number(questionForm.marks),
                questionOrder: questions.length + 1,
            };

            await api.post(
                `/api/assessmentQuestion/add-questions/${selectedAssessment.assessmentId}`,
                payload
            );

            await loadQuestions(selectedAssessment.assessmentId);

            setQuestionForm(initialQuestion);
            setNotice("Question added successfully.");
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setSavingQuestion(false);
        }
    };

    // DELETE question
    const deleteQuestion = async (questionId: number) => {
        if (!selectedAssessment) return;

        if (!window.confirm("Delete this question?")) return;

        try {
            setError("");
            setNotice("");

            await api.delete(
                `/api/assessmentQuestion/${selectedAssessment.assessmentId}/questions/${questionId}`
            );

            await loadQuestions(selectedAssessment.assessmentId);
            setNotice("Question deleted successfully.");
        } catch (err) {
            setError(getErrorMessage(err));
        }
    };

    // PUBLISH assessment
    const publishAssessment = async () => {
        if (!selectedAssessment) return;

        if (questions.length === 0) {
            setError("Add at least one question before publishing.");
            return;
        }

        try {
            setActionLoading(true);
            setError("");
            setNotice("");

            await api.put(
                `/api/assessment/publish-assessment/${selectedAssessment.assessmentId}`
            );

            setNotice("Assessment published successfully.");
            await loadAssessments();
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setActionLoading(false);
        }
    };

    // CLOSE assessment
    const closeAssessment = async () => {
        if (!selectedAssessment) return;

        if (!window.confirm("Are you sure you want to close this assessment?")) {
            return;
        }

        try {
            setActionLoading(true);
            setError("");
            setNotice("");

            await api.put(
                `/api/assessment/close-assessment/${selectedAssessment.assessmentId}`
            );

            setNotice("Assessment closed successfully.");
            await loadAssessments();
        } catch (err) {
            setError(getErrorMessage(err));
        } finally {
            setActionLoading(false);
        }
    };

    const isDraft =
        selectedAssessment?.assessmentStatus === "DRAFT";

    return (
        <div className="assessment-page">

            {/* PAGE HEADER */}
            <div className="assessment-page-header">
                <div>
                    <div className="assessment-eyebrow">
                        <ClipboardList size={15} />
                        HIRECRUX / ASSESSMENTS
                    </div>

                    <h1>Assessment Management</h1>

                    <p>
                        Create assessments, manage questions and evaluate
                        candidates.
                    </p>
                </div>

                <button
                    className="assessment-refresh-button"
                    onClick={() => void loadAssessments()}
                    disabled={loading}
                    type="button"
                >
                    <RefreshCw
                        size={16}
                        className={loading ? "assessment-spin" : ""}
                    />
                    Refresh
                </button>
            </div>

            {/* ALERTS */}
            {error && (
                <div className="assessment-alert assessment-alert-error">
                    <AlertCircle size={17} />
                    <span>{error}</span>
                    <button
                        type="button"
                        onClick={() => setError("")}
                        aria-label="Dismiss error"
                    >
                        <X size={16} />
                    </button>
                </div>
            )}

            {notice && (
                <div className="assessment-alert assessment-alert-success">
                    <CheckCircle2 size={17} />
                    <span>{notice}</span>
                    <button
                        type="button"
                        onClick={() => setNotice("")}
                        aria-label="Dismiss message"
                    >
                        <X size={16} />
                    </button>
                </div>
            )}

            {/* STATISTICS */}
            <div className="assessment-stats-grid">
                <div className="assessment-stat-card">
                    <div className="assessment-stat-icon">
                        <ClipboardList size={19} />
                    </div>
                    <div>
                        <span>Total Assessments</span>
                        <strong>{assessments.length}</strong>
                    </div>
                </div>

                <div className="assessment-stat-card">
                    <div className="assessment-stat-icon draft-icon">
                        <Clock3 size={19} />
                    </div>
                    <div>
                        <span>Draft</span>
                        <strong>{draftCount}</strong>
                    </div>
                </div>

                <div className="assessment-stat-card">
                    <div className="assessment-stat-icon published-icon">
                        <Send size={19} />
                    </div>
                    <div>
                        <span>Published</span>
                        <strong>{publishedCount}</strong>
                    </div>
                </div>

                <div className="assessment-stat-card">
                    <div className="assessment-stat-icon closed-icon">
                        <CheckCircle2 size={19} />
                    </div>
                    <div>
                        <span>Closed</span>
                        <strong>{closedCount}</strong>
                    </div>
                </div>
            </div>

            {/* CREATE ASSESSMENT */}
            <section className="assessment-panel">
                <div className="assessment-panel-heading">
                    <div className="assessment-heading-icon">
                        <Plus size={19} />
                    </div>
                    <div>
                        <h2>Create New Assessment</h2>
                        <p>
                            Configure the assessment details before adding
                            questions.
                        </p>
                    </div>
                </div>

                <form onSubmit={createAssessment}>
                    <div className="assessment-form-grid">
                        <div className="assessment-form-field">
                            <label>Assessment Title *</label>
                            <input
                                required
                                value={assessmentForm.title}
                                onChange={(e) =>
                                    setAssessmentForm({
                                        ...assessmentForm,
                                        title: e.target.value,
                                    })
                                }
                                placeholder="e.g. Java Developer Assessment"
                            />
                        </div>

                        <div className="assessment-form-field">
                            <label>Assessment Type *</label>
                            <input
                                required
                                value={assessmentForm.assessmentType}
                                onChange={(e) =>
                                    setAssessmentForm({
                                        ...assessmentForm,
                                        assessmentType: e.target.value,
                                    })
                                }
                                placeholder="Enter exact enum value"
                            />
                        </div>

                        <div className="assessment-form-field">
                            <label>Duration (minutes) *</label>
                            <input
                                type="number"
                                min="1"
                                required
                                value={assessmentForm.durationMinutes}
                                onChange={(e) =>
                                    setAssessmentForm({
                                        ...assessmentForm,
                                        durationMinutes: Number(e.target.value),
                                    })
                                }
                            />
                        </div>

                        <div className="assessment-form-field">
                            <label>Passing Percentage *</label>
                            <input
                                type="number"
                                min="0"
                                max="100"
                                required
                                value={assessmentForm.passingPercentage}
                                onChange={(e) =>
                                    setAssessmentForm({
                                        ...assessmentForm,
                                        passingPercentage: Number(e.target.value),
                                    })
                                }
                            />
                        </div>
                    </div>

                    <div className="assessment-form-field">
                        <label>Description</label>
                        <textarea
                            rows={3}
                            value={assessmentForm.description}
                            onChange={(e) =>
                                setAssessmentForm({
                                    ...assessmentForm,
                                    description: e.target.value,
                                })
                            }
                            placeholder="Describe the assessment..."
                        />
                    </div>

                    <button
                        className="assessment-primary-button"
                        type="submit"
                        disabled={creating}
                    >
                        <Plus size={17} />
                        {creating ? "Creating..." : "Create Assessment"}
                    </button>
                </form>
            </section>

            {/* ASSESSMENT LIST */}
            <section className="assessment-panel">
                <div className="assessment-section-heading">
                    <div>
                        <h2>My Assessments</h2>
                        <p>Assessments created by your HR account.</p>
                    </div>

                    <span className="assessment-result-count">
                        {filteredAssessments.length} results
                    </span>
                </div>

                <div className="assessment-filter-row">
                    {["ALL", "DRAFT", "PUBLISHED", "CLOSED"].map((status) => (
                        <button
                            key={status}
                            type="button"
                            className={`assessment-filter-button ${
                                filter === status ? "active" : ""
                            }`}
                            onClick={() => setFilter(status)}
                        >
                            {status === "ALL" ? "All" : status}
                        </button>
                    ))}
                </div>

                {loading ? (
                    <div className="assessment-empty">
                        <RefreshCw size={25} className="assessment-spin" />
                        <strong>Loading assessments...</strong>
                    </div>
                ) : filteredAssessments.length === 0 ? (
                    <div className="assessment-empty">
                        <ClipboardList size={30} />
                        <strong>No assessments found</strong>
                        <p>
                            Create your first assessment using the form above.
                        </p>
                    </div>
                ) : (
                    <div className="assessment-list">
                        {filteredAssessments.map((item) => (
                            <div
                                key={item.assessmentId}
                                className={`assessment-list-card ${
                                    selectedAssessment?.assessmentId ===
                                    item.assessmentId
                                        ? "selected"
                                        : ""
                                }`}
                            >
                                <div className="assessment-list-main">
                                    <div className="assessment-list-icon">
                                        <BookOpen size={20} />
                                    </div>

                                    <div className="assessment-list-details">
                                        <h3>{item.title}</h3>
                                        <p>
                                            ID: #{item.assessmentId}
                                            {" · "}
                                            {item.assessmentType}
                                        </p>

                                        <div className="assessment-list-meta">
                                            <span>
                                                <Clock3 size={13} />
                                                {item.durationMinutes} min
                                            </span>
                                            <span>
                                                <Target size={13} />
                                                {item.passingPercentage}% pass
                                            </span>
                                        </div>
                                    </div>
                                </div>

                                <div className="assessment-list-actions">
                                    <span
                                        className={`assessment-status ${item.assessmentStatus.toLowerCase()}`}
                                    >
                                        {item.assessmentStatus}
                                    </span>

                                    <button
                                        type="button"
                                        className="assessment-secondary-button"
                                        onClick={() =>
                                            void selectAssessment(item)
                                        }
                                    >
                                        Manage
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </section>

            {/* QUESTION MANAGEMENT */}
            {selectedAssessment && (
                <section className="assessment-panel assessment-questions-panel">
                    <div className="assessment-section-heading">
                        <div>
                            <div className="assessment-eyebrow">
                                ASSESSMENT #{selectedAssessment.assessmentId}
                            </div>
                            <h2>{selectedAssessment.title}</h2>
                            <p>
                                Manage the questions for this assessment.
                            </p>
                        </div>

                        <span
                            className={`assessment-status ${selectedAssessment.assessmentStatus.toLowerCase()}`}
                        >
                            {selectedAssessment.assessmentStatus}
                        </span>
                    </div>

                    <div className="assessment-question-summary">
                        <div>
                            <strong>{questions.length}</strong>
                            <span>Questions</span>
                        </div>
                        <div>
                            <strong>
                                {questions.reduce(
                                    (total, question) =>
                                        total + question.marks,
                                    0
                                )}
                            </strong>
                            <span>Total Marks</span>
                        </div>
                    </div>

                    {/* ADD QUESTION - DRAFT ONLY */}
                    {isDraft && (
                        <form
                            className="assessment-question-form"
                            onSubmit={addQuestion}
                        >
                            <h3>Add New Question</h3>

                            <div className="assessment-form-field">
                                <label>Question *</label>
                                <textarea
                                    required
                                    rows={3}
                                    value={questionForm.questionText}
                                    onChange={(e) =>
                                        setQuestionForm({
                                            ...questionForm,
                                            questionText: e.target.value,
                                        })
                                    }
                                    placeholder="Enter your question"
                                />
                            </div>

                            <div className="assessment-form-grid">
                                <div className="assessment-form-field">
                                    <label>Question Type *</label>
                                    <select
                                        value={questionForm.questionType}
                                        onChange={(e) =>
                                            setQuestionForm({
                                                ...questionForm,
                                                questionType: e.target.value as QuestionType,
                                                correctAnswer: "",
                                            })
                                        }
                                    >
                                        <option value="SINGLE_CHOICE">
                                            Single Choice
                                        </option>
                                        <option value="MULTIPLE_CHOICE">
                                            Multiple Choice
                                        </option>
                                        <option value="TEXT">
                                            Text Answer
                                        </option>
                                    </select>
                                </div>

                                <div className="assessment-form-field">
                                    <label>Marks *</label>
                                    <input
                                        type="number"
                                        min="1"
                                        required
                                        value={questionForm.marks}
                                        onChange={(e) =>
                                            setQuestionForm({
                                                ...questionForm,
                                                marks: Number(e.target.value),
                                            })
                                        }
                                    />
                                </div>
                            </div>

                            {questionForm.questionType !== "TEXT" && (
                                <>
                                    <div className="assessment-options-grid">
                                        {(
                                            ["A", "B", "C", "D"] as const
                                        ).map((option) => {
                                            const key =
                                                `option${option}` as
                                                    | "optionA"
                                                    | "optionB"
                                                    | "optionC"
                                                    | "optionD";

                                            return (
                                                <div
                                                    className="assessment-form-field"
                                                    key={option}
                                                >
                                                    <label>
                                                        Option {option}
                                                        {option === "A" ||
                                                        option === "B"
                                                            ? " *"
                                                            : ""}
                                                    </label>
                                                    <input
                                                        value={questionForm[key]}
                                                        onChange={(e) =>
                                                            setQuestionForm({
                                                                ...questionForm,
                                                                [key]: e.target.value,
                                                            })
                                                        }
                                                        placeholder={`Enter option ${option}`}
                                                    />
                                                </div>
                                            );
                                        })}
                                    </div>

                                    <div className="assessment-form-field">
                                        <label>Correct Answer *</label>
                                        <input
                                            required
                                            value={questionForm.correctAnswer}
                                            onChange={(e) =>
                                                setQuestionForm({
                                                    ...questionForm,
                                                    correctAnswer:
                                                        e.target.value.toUpperCase(),
                                                })
                                            }
                                            placeholder={
                                                questionForm.questionType ===
                                                "SINGLE_CHOICE"
                                                    ? "Example: A"
                                                    : "Example: A,C"
                                            }
                                        />
                                        <small>
                                            Enter option keys. For multiple
                                            choice, separate keys with commas.
                                        </small>
                                    </div>
                                </>
                            )}

                            <button
                                className="assessment-primary-button"
                                type="submit"
                                disabled={savingQuestion}
                            >
                                <Plus size={17} />
                                {savingQuestion
                                    ? "Adding..."
                                    : "Add Question"}
                            </button>
                        </form>
                    )}

                    {/* EXISTING QUESTIONS */}
                    <div className="assessment-question-list">
                        {questions.length === 0 ? (
                            <div className="assessment-empty">
                                <BookOpen size={28} />
                                <strong>No questions added yet</strong>
                                <p>
                                    Add your first question to this assessment.
                                </p>
                            </div>
                        ) : (
                            questions.map((question, index) => (
                                <div
                                    className="assessment-question-card"
                                    key={question.questionId}
                                >
                                    <div className="assessment-question-number">
                                        {index + 1}
                                    </div>

                                    <div className="assessment-question-content">
                                        <div className="assessment-question-meta">
                                            <span>
                                                {question.questionType.replace(
                                                    "_",
                                                    " "
                                                )}
                                            </span>
                                            <span>
                                                {question.marks} marks
                                            </span>
                                        </div>

                                        <h3>{question.questionText}</h3>

                                        {question.questionType !== "TEXT" && (
                                            <div className="assessment-question-options">
                                                {(
                                                    ["A", "B", "C", "D"] as const
                                                ).map((option) => {
                                                    const value =
                                                        question[
                                                            `option${option}` as
                                                                | "optionA"
                                                                | "optionB"
                                                                | "optionC"
                                                                | "optionD"
                                                            ];

                                                    return value ? (
                                                        <span key={option}>
                                                            <b>{option}.</b>{" "}
                                                            {value}
                                                        </span>
                                                    ) : null;
                                                })}
                                            </div>
                                        )}
                                    </div>

                                    {isDraft && (
                                        <button
                                            type="button"
                                            className="assessment-icon-button"
                                            title="Delete question"
                                            onClick={() =>
                                                void deleteQuestion(
                                                    question.questionId
                                                )
                                            }
                                        >
                                            <Trash2 size={17} />
                                        </button>
                                    )}
                                </div>
                            ))
                        )}
                    </div>

                    {/* ASSESSMENT ACTIONS */}
                    <div className="assessment-bottom-actions">
                        {isDraft && (
                            <button
                                type="button"
                                className="assessment-primary-button"
                                onClick={() => void publishAssessment()}
                                disabled={
                                    actionLoading || questions.length === 0
                                }
                            >
                                <Send size={16} />
                                Publish Assessment
                            </button>
                        )}

                        {selectedAssessment.assessmentStatus ===
                            "PUBLISHED" && (
                                <button
                                    type="button"
                                    className="assessment-danger-button"
                                    onClick={() => void closeAssessment()}
                                    disabled={actionLoading}
                                >
                                    Close Assessment
                                </button>
                            )}
                    </div>
                </section>
            )}
        </div>
    );
}
