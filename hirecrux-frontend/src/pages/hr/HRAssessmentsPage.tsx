import { useCallback, useEffect, useState } from "react";
import type { FormEvent } from "react";
import {
    applicationApi,
    assessmentApi,
    assessmentQuestionApi,
    assessmentResultsApi,
    assignAssessmentApi,
    getApiErrorMessage,
} from "../../lib/api";
import "../Assessments.css";

type AssessmentType = "APTITUDE" | "CODING";
type AssessmentStatus = "DRAFT" | "PUBLISHED" | "CLOSED";
type QuestionType = "SINGLE_CHOICE" | "MULTIPLE_CHOICE" | "TEXT";
type ApplicationStatus =
    | "APPLIED"
    | "UNDER_REVIEW"
    | "SHORTLISTED"
    | "REJECTED";

interface Assessment {
    assessmentId: number;
    title: string;
    description: string;
    durationMinutes: number;
    passingPercentage: number;
    assessmentType: AssessmentType;
    assessmentStatus: AssessmentStatus;
    createdAt?: string;
}

interface Question {
    questionId: number;
    assessmentId: number;
    questionText: string;
    questionType: QuestionType;
    optionA?: string;
    optionB?: string;
    optionC?: string;
    optionD?: string;
    correctAnswer?: string;
    marks: number;
    questionOrder: number;
}

interface Result {
    attemptId: number;
    assignmentId: number;
    applicationId?: number;
    applicationStatus?: ApplicationStatus;
    assignmentStatus?: string;
    candidateId: number;
    candidateName: string;
    candidateEmail: string;
    passingPercentage?: number;
    status?: string;
    score: number;
    totalMarks: number;
    percentage: number;
    result: string;
    pendingManualCount?: number;
    submittedAt: string;
}

interface AttemptAnswerDetail {
    questionId: number;
    questionOrder: number;
    questionText: string;
    questionType: QuestionType;
    optionA?: string;
    optionB?: string;
    optionC?: string;
    optionD?: string;
    correctAnswer?: string;
    maxMarks: number;
    answerId?: number | null;
    selectedAnswer?: string | null;
    marksObtained: number;
    isCorrect?: boolean | null;
    needsEvaluation: boolean;
}

interface AttemptAnswersResponse {
    attemptId: number;
    assignmentId: number;
    assessmentId: number;
    assessmentTitle: string;
    assessmentType: AssessmentType;
    applicationId: number;
    applicationStatus: ApplicationStatus;
    candidateId: number;
    candidateName: string;
    candidateEmail: string;
    passingPercentage: number;
    status: string;
    startedAt: string;
    submittedAt: string;
    score: number;
    totalMarks: number;
    percentage: number;
    result: string;
    pendingManualCount: number;
    questions: AttemptAnswerDetail[];
}

interface AssessmentForm {
    title: string;
    description: string;
    durationMinutes: number;
    passingPercentage: number;
    assessmentType: AssessmentType | "";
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

const emptyAssessment: AssessmentForm = {
    title: "",
    description: "",
    durationMinutes: 30,
    passingPercentage: 50,
    assessmentType: "",
};

const emptyQuestion: QuestionForm = {
    questionText: "",
    questionType: "SINGLE_CHOICE",
    optionA: "",
    optionB: "",
    optionC: "",
    optionD: "",
    correctAnswer: "",
    marks: 1,
};

const APPLICATION_STATUSES: ApplicationStatus[] = [
    "APPLIED",
    "UNDER_REVIEW",
    "SHORTLISTED",
    "REJECTED",
];

function parseOptionSet(value: string | null | undefined): Set<string> {
    if (!value) return new Set();
    return new Set(
        value
            .split(",")
            .map((item) => item.trim().toUpperCase())
            .filter(Boolean)
    );
}

export default function HRAssessmentsPage() {
    const [assessments, setAssessments] = useState<Assessment[]>([]);
    const [selected, setSelected] = useState<Assessment | null>(null);
    const [questions, setQuestions] = useState<Question[]>([]);
    const [results, setResults] = useState<Result[]>([]);

    const [reviewAttempt, setReviewAttempt] =
        useState<AttemptAnswersResponse | null>(null);
    const [manualMarks, setManualMarks] = useState<Record<number, string>>({});
    const [resultOverride, setResultOverride] = useState<string>("");
    const [nextAppStatus, setNextAppStatus] =
        useState<ApplicationStatus>("UNDER_REVIEW");
    const [reviewLoading, setReviewLoading] = useState(false);
    const [evaluating, setEvaluating] = useState(false);
    const [updatingAppStatus, setUpdatingAppStatus] = useState(false);

    const [form, setForm] = useState<AssessmentForm>(emptyAssessment);
    const [question, setQuestion] = useState<QuestionForm>(emptyQuestion);
    const [draftQuestions, setDraftQuestions] = useState<QuestionForm[]>([]);

    const [candidateId, setCandidateId] = useState("");
    const [applicationId, setApplicationId] = useState("");
    const [dueAt, setDueAt] = useState("");

    const [editingQuestionId, setEditingQuestionId] = useState<number | null>(
        null
    );

    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [questionLoading, setQuestionLoading] = useState(false);
    const [resultsLoading, setResultsLoading] = useState(false);
    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const clearMessages = () => {
        setError("");
        setSuccess("");
    };

    const notifyError = (e: unknown) => setError(getApiErrorMessage(e).message);

    const loadAssessments = useCallback(
        async (preserveSelectedId?: number | null): Promise<Assessment[]> => {
            try {
                setLoading(true);
                const response = await assessmentApi.getMyAssessments();
                const data = (response.data as Assessment[]) || [];
                setAssessments(data);

                if (preserveSelectedId) {
                    const updated = data.find(
                        (item) => item.assessmentId === preserveSelectedId
                    );
                    setSelected(updated || null);
                }

                return data;
            } catch (e) {
                notifyError(e);
                return [];
            } finally {
                setLoading(false);
            }
        },
        []
    );

    const loadQuestions = useCallback(async (assessmentId: number) => {
        try {
            setQuestionLoading(true);
            const response =
                await assessmentQuestionApi.getByAssessment(assessmentId);
            setQuestions((response.data as Question[]) || []);
        } catch (e) {
            notifyError(e);
        } finally {
            setQuestionLoading(false);
        }
    }, []);

    const loadResults = useCallback(async (assessmentId: number) => {
        try {
            setResultsLoading(true);
            const response =
                await assessmentResultsApi.getByAssessment(assessmentId);
            setResults((response.data as Result[]) || []);
        } catch (e) {
            notifyError(e);
        } finally {
            setResultsLoading(false);
        }
    }, []);

    useEffect(() => {
        let cancelled = false;
        assessmentApi
            .getMyAssessments()
            .then((response) => {
                if (cancelled) return;
                setAssessments((response.data as Assessment[]) || []);
            })
            .catch((e) => {
                if (cancelled) return;
                setError(getApiErrorMessage(e).message);
            })
            .finally(() => {
                if (!cancelled) {
                    setLoading(false);
                }
            });
        return () => {
            cancelled = true;
        };
    }, []);

    const openReviewAttempt = async (attemptId: number) => {
        try {
            clearMessages();
            setReviewLoading(true);
            const response =
                await assessmentResultsApi.getAttemptAnswers(attemptId);
            const data = response.data as AttemptAnswersResponse;
            setReviewAttempt(data);

            const initialMarks: Record<number, string> = {};
            for (const q of data.questions) {
                if (q.questionType === "TEXT") {
                    initialMarks[q.questionId] = String(q.marksObtained ?? 0);
                }
            }
            setManualMarks(initialMarks);
            setResultOverride("");
            setNextAppStatus(data.applicationStatus);
        } catch (e) {
            notifyError(e);
        } finally {
            setReviewLoading(false);
        }
    };

    const submitEvaluation = async () => {
        if (!reviewAttempt || !selected) return;

        const evaluations: { questionId: number; marksObtained: number }[] = [];
        for (const q of reviewAttempt.questions) {
            if (q.questionType !== "TEXT") continue;
            const raw = manualMarks[q.questionId];
            if (raw === undefined || raw.trim() === "") continue;
            const parsed = Number(raw);
            if (!Number.isInteger(parsed) || parsed < 0 || parsed > q.maxMarks) {
                setError(
                    `Marks for "${q.questionText.slice(0, 40)}..." must be a whole number between 0 and ${q.maxMarks}.`
                );
                return;
            }
            evaluations.push({ questionId: q.questionId, marksObtained: parsed });
        }

        try {
            clearMessages();
            setEvaluating(true);
            const response = await assessmentResultsApi.evaluateAttempt(
                reviewAttempt.attemptId,
                {
                    evaluations,
                    resultOverride: resultOverride || null,
                }
            );
            const updated = response.data as AttemptAnswersResponse;
            setReviewAttempt(updated);
            setResultOverride("");
            setSuccess(
                `Evaluation saved. Score: ${updated.score}/${updated.totalMarks} (${updated.percentage}%) — Result: ${updated.result}.`
            );
            await loadResults(selected.assessmentId);
        } catch (e) {
            notifyError(e);
        } finally {
            setEvaluating(false);
        }
    };

    const updateApplicationStatusFromReview = async () => {
        if (!reviewAttempt || !selected) return;

        try {
            clearMessages();
            setUpdatingAppStatus(true);
            await applicationApi.updateStatus(reviewAttempt.applicationId, {
                applicationStatus: nextAppStatus,
            });
            setReviewAttempt((prev) =>
                prev ? { ...prev, applicationStatus: nextAppStatus } : null
            );
            setSuccess(
                `Application #${reviewAttempt.applicationId} status updated to ${nextAppStatus}.`
            );
            await loadResults(selected.assessmentId);
        } catch (e) {
            notifyError(e);
        } finally {
            setUpdatingAppStatus(false);
        }
    };

    const selectAssessment = async (assessment: Assessment) => {
        clearMessages();

        setSelected(assessment);
        setQuestions([]);
        setResults([]);
        setReviewAttempt(null);
        setEditingQuestionId(null);
        setQuestion(emptyQuestion);
        setDraftQuestions([]);

        if (assessment.assessmentStatus === "DRAFT") {
            setForm({
                title: assessment.title,
                description: assessment.description || "",
                durationMinutes: assessment.durationMinutes,
                passingPercentage: assessment.passingPercentage,
                assessmentType: assessment.assessmentType,
            });
        } else {
            setForm(emptyAssessment);
        }

        await loadQuestions(assessment.assessmentId);

        if (assessment.assessmentStatus !== "DRAFT") {
            await loadResults(assessment.assessmentId);
        }
    };

    const createOrUpdateAssessment = async (e: FormEvent) => {
        e.preventDefault();

        if (!form.title.trim() || !form.assessmentType) {
            setError("Title and assessment type are required.");
            return;
        }

        if (form.durationMinutes < 1) {
            setError("Duration must be at least one minute.");
            return;
        }

        if (form.passingPercentage < 0 || form.passingPercentage > 100) {
            setError("Passing percentage must be between 0 and 100.");
            return;
        }

        const payload = {
            title: form.title.trim(),
            description: form.description.trim(),
            durationMinutes: Number(form.durationMinutes),
            passingPercentage: Number(form.passingPercentage),
            assessmentType: form.assessmentType,
        };

        try {
            clearMessages();
            setSaving(true);

            if (selected?.assessmentStatus === "DRAFT") {
                await assessmentApi.update(selected.assessmentId, payload);
                setSuccess("Assessment updated.");
                await loadAssessments(selected.assessmentId);
            } else {
                const response = await assessmentApi.create(payload);
                const created = response.data as Assessment;
                setQuestions([]);
                setResults([]);
                setReviewAttempt(null);
                setSuccess("Assessment created. Add questions before publishing.");
                await loadAssessments(created.assessmentId);
                setSelected(created);
            }

            setForm(emptyAssessment);
        } catch (e) {
            notifyError(e);
        } finally {
            setSaving(false);
        }
    };

    const saveQuestion = async (e: FormEvent) => {
        e.preventDefault();

        if (!selected || selected.assessmentStatus !== "DRAFT") return;

        const questionText = question.questionText.trim();
        if (!questionText) {
            setError("Question text is required.");
            return;
        }

        const choice = question.questionType !== "TEXT";

        if (choice && (!question.optionA.trim() || !question.optionB.trim())) {
            setError("Options A and B are required.");
            return;
        }

        if (choice && !question.correctAnswer.trim()) {
            setError("Correct answer is required.");
            return;
        }

        if (question.marks < 1) {
            setError("Marks must be at least 1.");
            return;
        }

        const payload = {
            questionText,
            questionType: question.questionType,
            optionA: choice ? question.optionA.trim() : null,
            optionB: choice ? question.optionB.trim() : null,
            optionC: choice ? question.optionC.trim() || null : null,
            optionD: choice ? question.optionD.trim() || null : null,
            correctAnswer: choice
                ? question.correctAnswer.trim().toUpperCase().replace(/\s/g, "")
                : null,
            marks: Number(question.marks),
        };

        if (editingQuestionId) {
            const existing = questions.find(
                (item) => item.questionId === editingQuestionId
            );
            if (!existing) {
                setError(
                    "Question not found. Refresh the question list and try again."
                );
                return;
            }

            try {
                clearMessages();
                setSaving(true);

                await assessmentQuestionApi.update(
                    selected.assessmentId,
                    editingQuestionId,
                    {
                        ...payload,
                        questionOrder: existing.questionOrder,
                    }
                );

                setSuccess("Question updated.");
                setQuestion(emptyQuestion);
                setEditingQuestionId(null);
                await loadQuestions(selected.assessmentId);
            } catch (e) {
                notifyError(e);
            } finally {
                setSaving(false);
            }
            return;
        }

        setDraftQuestions((previous) => [...previous, { ...question }]);
        setQuestion(emptyQuestion);
        clearMessages();
        setSuccess("Question added to the list. You can add another question.");
    };

    const saveAllQuestions = async () => {
        if (!selected || selected.assessmentStatus !== "DRAFT") return;
        if (draftQuestions.length === 0) {
            setError("Add at least one new question first.");
            return;
        }

        try {
            clearMessages();
            setSaving(true);

            const queue = [...draftQuestions];
            let savedCount = 0;

            for (let index = 0; index < queue.length; index++) {
                const item = queue[index];
                const choice = item.questionType !== "TEXT";

                const payload = {
                    questionText: item.questionText.trim(),
                    questionType: item.questionType,
                    optionA: choice ? item.optionA.trim() || null : null,
                    optionB: choice ? item.optionB.trim() || null : null,
                    optionC: choice ? item.optionC.trim() || null : null,
                    optionD: choice ? item.optionD.trim() || null : null,
                    correctAnswer: choice
                        ? item.correctAnswer
                              .trim()
                              .toUpperCase()
                              .replace(/\s/g, "")
                        : null,
                    marks: Number(item.marks),
                    questionOrder: questions.length + index + 1,
                };

                await assessmentQuestionApi.add(selected.assessmentId, payload);

                savedCount++;
                setDraftQuestions((previous) => previous.slice(1));
            }

            await loadQuestions(selected.assessmentId);
            setSuccess(
                `${savedCount} question(s) saved successfully. You can now publish the assessment.`
            );
        } catch (e) {
            notifyError(e);
        } finally {
            setSaving(false);
        }
    };

    const removeDraftQuestion = (indexToRemove: number) => {
        setDraftQuestions((previous) =>
            previous.filter((_, index) => index !== indexToRemove)
        );
    };

    const editQuestion = (item: Question) => {
        setEditingQuestionId(item.questionId);
        setQuestion({
            questionText: item.questionText,
            questionType: item.questionType,
            optionA: item.optionA || "",
            optionB: item.optionB || "",
            optionC: item.optionC || "",
            optionD: item.optionD || "",
            correctAnswer: item.correctAnswer || "",
            marks: item.marks,
        });
    };

    const cancelQuestionEdit = () => {
        setEditingQuestionId(null);
        setQuestion(emptyQuestion);
    };

    const deleteQuestion = async (questionId: number) => {
        if (!selected || !window.confirm("Delete this question?")) return;

        try {
            clearMessages();
            await assessmentQuestionApi.delete(
                selected.assessmentId,
                questionId
            );
            setSuccess("Question deleted.");
            await loadQuestions(selected.assessmentId);
        } catch (e) {
            notifyError(e);
        }
    };

    const publishAssessment = async () => {
        if (!selected) return;

        if (draftQuestions.length > 0) {
            setError("Save all pending questions before publishing.");
            return;
        }

        if (questions.length === 0) {
            setError("Add at least one question before publishing.");
            return;
        }

        if (!window.confirm("Publish this assessment?")) return;

        try {
            clearMessages();
            await assessmentApi.publish(selected.assessmentId);
            setSuccess("Assessment published.");
            const refreshed = await loadAssessments(selected.assessmentId);
            const updated = refreshed.find(
                (item) => item.assessmentId === selected.assessmentId
            );
            if (updated && updated.assessmentStatus !== "DRAFT") {
                await loadResults(selected.assessmentId);
            }
        } catch (e) {
            notifyError(e);
        }
    };

    const closeAssessment = async () => {
        if (!selected || !window.confirm("Close this assessment?")) return;

        try {
            clearMessages();
            await assessmentApi.close(selected.assessmentId);
            setSuccess("Assessment closed.");
            await loadAssessments(selected.assessmentId);
            await loadResults(selected.assessmentId);
        } catch (e) {
            notifyError(e);
        }
    };

    const assignAssessment = async (e: FormEvent) => {
        e.preventDefault();

        if (!selected || selected.assessmentStatus !== "PUBLISHED") return;

        const candidate = Number(candidateId);
        const application = Number(applicationId);

        if (!Number.isInteger(candidate) || candidate <= 0) {
            setError("Enter a valid candidate ID.");
            return;
        }

        if (!Number.isInteger(application) || application <= 0) {
            setError("Enter a valid application ID.");
            return;
        }

        if (dueAt && new Date(dueAt).getTime() <= Date.now()) {
            setError("Due date and time must be in the future.");
            return;
        }

        try {
            clearMessages();
            setSaving(true);

            await assignAssessmentApi.assign({
                assessmentId: selected.assessmentId,
                candidateId: candidate,
                applicationId: application,
                dueAt: dueAt || null,
            });

            setSuccess("Assessment assigned to candidate.");
            setCandidateId("");
            setApplicationId("");
            setDueAt("");
        } catch (e) {
            notifyError(e);
        } finally {
            setSaving(false);
        }
    };

    const clearSelection = () => {
        setSelected(null);
        setQuestions([]);
        setResults([]);
        setReviewAttempt(null);
        setForm(emptyAssessment);
        setQuestion(emptyQuestion);
        setDraftQuestions([]);
        setEditingQuestionId(null);
        setCandidateId("");
        setApplicationId("");
        setDueAt("");
        clearMessages();
    };

    const isDraft = selected?.assessmentStatus === "DRAFT";

    return (
        <main className="assessments-page">
            <header className="assessments-header">
                <div>
                    <span className="assessments-kicker">HIRECRUX / HR</span>
                    <h1>Assessment Management</h1>
                    <p>
                        Create assessments, assign candidates, review answers and
                        update results.
                    </p>
                </div>

                <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() =>
                        void loadAssessments(selected?.assessmentId ?? null)
                    }
                    disabled={loading}
                >
                    {loading ? "Refreshing..." : "Refresh"}
                </button>
            </header>

            {error && <div className="alert alert-error">{error}</div>}
            {success && <div className="alert alert-success">{success}</div>}

            <section className="panel">
                <div className="panel-heading">
                    <div>
                        <h2>
                            {isDraft ? "Update Assessment" : "Create Assessment"}
                        </h2>
                        <p>Only HR can create and manage assessments.</p>
                    </div>

                    {selected && (
                        <button
                            type="button"
                            className="btn btn-outline"
                            onClick={clearSelection}
                        >
                            New Assessment
                        </button>
                    )}
                </div>

                <form onSubmit={createOrUpdateAssessment}>
                    <div className="form-grid">
                        <label>
                            Title *
                            <input
                                required
                                value={form.title}
                                onChange={(e) =>
                                    setForm({ ...form, title: e.target.value })
                                }
                            />
                        </label>

                        <label>
                            Assessment Type *
                            <select
                                required
                                value={form.assessmentType}
                                onChange={(e) =>
                                    setForm({
                                        ...form,
                                        assessmentType: e.target
                                            .value as AssessmentType,
                                    })
                                }
                            >
                                <option value="">Select Assessment Type</option>
                                <option value="APTITUDE">Aptitude</option>
                                <option value="CODING">Coding</option>
                            </select>
                        </label>

                        <label>
                            Duration (minutes) *
                            <input
                                required
                                type="number"
                                min="1"
                                value={form.durationMinutes}
                                onChange={(e) =>
                                    setForm({
                                        ...form,
                                        durationMinutes: Number(e.target.value),
                                    })
                                }
                            />
                        </label>

                        <label>
                            Passing percentage *
                            <input
                                required
                                type="number"
                                min="0"
                                max="100"
                                value={form.passingPercentage}
                                onChange={(e) =>
                                    setForm({
                                        ...form,
                                        passingPercentage: Number(e.target.value),
                                    })
                                }
                            />
                        </label>
                    </div>

                    <label>
                        Description
                        <textarea
                            rows={3}
                            value={form.description}
                            onChange={(e) =>
                                setForm({
                                    ...form,
                                    description: e.target.value,
                                })
                            }
                        />
                    </label>

                    <button
                        className="btn btn-primary"
                        type="submit"
                        disabled={saving}
                    >
                        {saving
                            ? "Saving..."
                            : isDraft
                              ? "Update Assessment"
                              : "Create Assessment"}
                    </button>
                </form>
            </section>

            <section className="panel">
                <div className="panel-heading">
                    <div>
                        <h2>My Assessments</h2>
                        <p>{assessments.length} assessment(s) created</p>
                    </div>
                </div>

                {loading ? (
                    <p className="muted">Loading assessments...</p>
                ) : assessments.length === 0 ? (
                    <p className="empty">No assessments created yet.</p>
                ) : (
                    <div className="assessment-grid">
                        {assessments.map((item) => (
                            <article
                                className={`assessment-card ${
                                    selected?.assessmentId === item.assessmentId
                                        ? "active"
                                        : ""
                                }`}
                                key={item.assessmentId}
                            >
                                <div className="card-top">
                                    <span
                                        className={`status ${item.assessmentStatus.toLowerCase()}`}
                                    >
                                        {item.assessmentStatus}
                                    </span>
                                    <span className="muted">
                                        #{item.assessmentId}
                                    </span>
                                </div>

                                <h3>{item.title}</h3>
                                <p>
                                    {item.description ||
                                        "No description provided."}
                                </p>

                                <div className="card-meta">
                                    <span>{item.durationMinutes} minutes</span>
                                    <span>
                                        {item.passingPercentage}% to pass
                                    </span>
                                    <span>{item.assessmentType}</span>
                                </div>

                                <button
                                    type="button"
                                    className="btn btn-outline"
                                    onClick={() => void selectAssessment(item)}
                                >
                                    Manage
                                </button>
                            </article>
                        ))}
                    </div>
                )}
            </section>

            {selected && (
                <section className="panel">
                    <div className="panel-heading">
                        <div>
                            <span className="assessments-kicker">
                                ASSESSMENT #{selected.assessmentId}
                            </span>
                            <h2>{selected.title}</h2>
                            <p>
                                Question management, candidate assignments and
                                result evaluation.
                            </p>
                        </div>

                        <span
                            className={`status ${selected.assessmentStatus.toLowerCase()}`}
                        >
                            {selected.assessmentStatus}
                        </span>
                    </div>

                    {isDraft && (
                        <form className="sub-panel" onSubmit={saveQuestion}>
                            <h3>
                                {editingQuestionId
                                    ? "Update Existing Question"
                                    : "Add Questions"}
                            </h3>

                            <label>
                                Question *
                                <textarea
                                    required
                                    rows={3}
                                    value={question.questionText}
                                    onChange={(e) =>
                                        setQuestion({
                                            ...question,
                                            questionText: e.target.value,
                                        })
                                    }
                                />
                            </label>

                            <div className="form-grid">
                                <label>
                                    Question type
                                    <select
                                        value={question.questionType}
                                        onChange={(e) =>
                                            setQuestion({
                                                ...question,
                                                questionType: e.target
                                                    .value as QuestionType,
                                                correctAnswer: "",
                                            })
                                        }
                                    >
                                        <option value="SINGLE_CHOICE">
                                            Single choice
                                        </option>
                                        <option value="MULTIPLE_CHOICE">
                                            Multiple choice
                                        </option>
                                        <option value="TEXT">Text</option>
                                    </select>
                                </label>

                                <label>
                                    Marks
                                    <input
                                        type="number"
                                        min="1"
                                        required
                                        value={question.marks}
                                        onChange={(e) =>
                                            setQuestion({
                                                ...question,
                                                marks: Number(e.target.value),
                                            })
                                        }
                                    />
                                </label>
                            </div>

                            {question.questionType !== "TEXT" && (
                                <>
                                    <div className="form-grid">
                                        {(["A", "B", "C", "D"] as const).map(
                                            (option) => {
                                                const key =
                                                    `option${option}` as keyof Pick<
                                                        QuestionForm,
                                                        | "optionA"
                                                        | "optionB"
                                                        | "optionC"
                                                        | "optionD"
                                                    >;

                                                return (
                                                    <label key={option}>
                                                        Option {option}
                                                        {option === "A" ||
                                                        option === "B"
                                                            ? " *"
                                                            : ""}
                                                        <input
                                                            required={
                                                                option ===
                                                                    "A" ||
                                                                option === "B"
                                                            }
                                                            value={
                                                                question[key]
                                                            }
                                                            onChange={(e) =>
                                                                setQuestion({
                                                                    ...question,
                                                                    [key]: e
                                                                        .target
                                                                        .value,
                                                                })
                                                            }
                                                        />
                                                    </label>
                                                );
                                            }
                                        )}
                                    </div>

                                    <label>
                                        Correct answer *
                                        <input
                                            required
                                            value={question.correctAnswer}
                                            placeholder={
                                                question.questionType ===
                                                "SINGLE_CHOICE"
                                                    ? "A"
                                                    : "A,C"
                                            }
                                            onChange={(e) =>
                                                setQuestion({
                                                    ...question,
                                                    correctAnswer:
                                                        e.target.value.toUpperCase(),
                                                })
                                            }
                                        />
                                        <small>
                                            Enter option keys. Multiple answers
                                            must be comma-separated, for example
                                            A,C.
                                        </small>
                                    </label>
                                </>
                            )}

                            <div className="button-row">
                                <button
                                    className="btn btn-primary"
                                    type="submit"
                                    disabled={saving}
                                >
                                    {saving
                                        ? "Saving..."
                                        : editingQuestionId
                                          ? "Update Question"
                                          : "+ Add to List"}
                                </button>

                                {editingQuestionId && (
                                    <button
                                        className="btn btn-outline"
                                        type="button"
                                        onClick={cancelQuestionEdit}
                                    >
                                        Cancel
                                    </button>
                                )}
                            </div>
                        </form>
                    )}

                    {isDraft && draftQuestions.length > 0 && (
                        <div className="sub-panel">
                            <div className="panel-heading">
                                <div>
                                    <h3>
                                        Questions to Save (
                                        {draftQuestions.length})
                                    </h3>
                                    <p className="muted">
                                        These questions are not saved to the
                                        backend yet.
                                    </p>
                                </div>
                                <button
                                    type="button"
                                    className="btn btn-primary"
                                    onClick={() => void saveAllQuestions()}
                                    disabled={saving}
                                >
                                    {saving
                                        ? "Saving questions..."
                                        : "Save All Questions"}
                                </button>
                            </div>

                            {draftQuestions.map((item, index) => (
                                <article
                                    className="question-card"
                                    key={`draft-${index}`}
                                >
                                    <div className="question-number">
                                        {questions.length + index + 1}
                                    </div>
                                    <div className="question-body">
                                        <div className="card-meta">
                                            <span>
                                                {item.questionType.replace(
                                                    "_",
                                                    " "
                                                )}
                                            </span>
                                            <span>{item.marks} marks</span>
                                        </div>
                                        <h4>{item.questionText}</h4>
                                        {item.questionType !== "TEXT" && (
                                            <div className="options-preview">
                                                {(
                                                    [
                                                        "A",
                                                        "B",
                                                        "C",
                                                        "D",
                                                    ] as const
                                                ).map((option) => {
                                                    const value =
                                                        item[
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
                                        {item.correctAnswer && (
                                            <div className="correct-answer-hint">
                                                Correct answer:{" "}
                                                {item.correctAnswer}
                                            </div>
                                        )}
                                    </div>
                                    <button
                                        type="button"
                                        className="btn btn-danger btn-small"
                                        onClick={() =>
                                            removeDraftQuestion(index)
                                        }
                                        disabled={saving}
                                    >
                                        Remove
                                    </button>
                                </article>
                            ))}
                        </div>
                    )}

                    <div className="question-list">
                        <div className="panel-heading">
                            <h3>Saved Questions ({questions.length})</h3>

                            <button
                                type="button"
                                className="btn btn-outline btn-small"
                                onClick={() =>
                                    void loadQuestions(selected.assessmentId)
                                }
                                disabled={questionLoading}
                            >
                                {questionLoading
                                    ? "Loading..."
                                    : "Refresh questions"}
                            </button>
                        </div>

                        {questionLoading ? (
                            <p className="muted">Loading questions...</p>
                        ) : questions.length === 0 ? (
                            <p className="empty">No questions added yet.</p>
                        ) : (
                            questions.map((item, index) => (
                                <article
                                    className="question-card"
                                    key={item.questionId}
                                >
                                    <div className="question-number">
                                        {index + 1}
                                    </div>

                                    <div className="question-body">
                                        <div className="card-meta">
                                            <span>
                                                {item.questionType.replace(
                                                    "_",
                                                    " "
                                                )}
                                            </span>
                                            <span>{item.marks} marks</span>
                                        </div>

                                        <h4>{item.questionText}</h4>

                                        {item.questionType !== "TEXT" && (
                                            <div className="options-preview">
                                                {(
                                                    [
                                                        "A",
                                                        "B",
                                                        "C",
                                                        "D",
                                                    ] as const
                                                ).map((option) => {
                                                    const value =
                                                        item[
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

                                        {item.questionType !== "TEXT" &&
                                            item.correctAnswer && (
                                                <div className="correct-answer-hint">
                                                    Correct answer:{" "}
                                                    {item.correctAnswer}
                                                </div>
                                            )}
                                    </div>

                                    {isDraft && (
                                        <div className="button-row">
                                            <button
                                                type="button"
                                                className="btn btn-outline btn-small"
                                                onClick={() =>
                                                    editQuestion(item)
                                                }
                                            >
                                                Edit
                                            </button>

                                            <button
                                                type="button"
                                                className="btn btn-danger btn-small"
                                                onClick={() =>
                                                    void deleteQuestion(
                                                        item.questionId
                                                    )
                                                }
                                            >
                                                Delete
                                            </button>
                                        </div>
                                    )}
                                </article>
                            ))
                        )}
                    </div>

                    <div className="button-row section-actions">
                        {isDraft && (
                            <button
                                type="button"
                                className="btn btn-primary"
                                disabled={
                                    !questions.length ||
                                    draftQuestions.length > 0 ||
                                    saving
                                }
                                onClick={() => void publishAssessment()}
                            >
                                Publish Assessment
                            </button>
                        )}

                        {selected.assessmentStatus === "PUBLISHED" && (
                            <button
                                type="button"
                                className="btn btn-danger"
                                onClick={() => void closeAssessment()}
                            >
                                Close Assessment
                            </button>
                        )}
                    </div>

                    {selected.assessmentStatus === "PUBLISHED" && (
                        <form className="sub-panel" onSubmit={assignAssessment}>
                            <h3>Assign Assessment to Candidate</h3>
                            <p className="muted">
                                Enter the candidate and application IDs. The
                                backend validates that the application belongs
                                to your job and that candidate.
                            </p>

                            <div className="form-grid">
                                <label>
                                    Candidate ID *
                                    <input
                                        required
                                        type="number"
                                        min="1"
                                        value={candidateId}
                                        onChange={(e) =>
                                            setCandidateId(e.target.value)
                                        }
                                    />
                                </label>

                                <label>
                                    Application ID *
                                    <input
                                        required
                                        type="number"
                                        min="1"
                                        value={applicationId}
                                        onChange={(e) =>
                                            setApplicationId(e.target.value)
                                        }
                                    />
                                </label>

                                <label>
                                    Due date and time
                                    <input
                                        type="datetime-local"
                                        value={dueAt}
                                        onChange={(e) =>
                                            setDueAt(e.target.value)
                                        }
                                    />
                                </label>
                            </div>

                            <button
                                className="btn btn-primary"
                                type="submit"
                                disabled={saving}
                            >
                                {saving ? "Assigning..." : "Assign Assessment"}
                            </button>
                        </form>
                    )}

                    {selected.assessmentStatus !== "DRAFT" && (
                        <div className="results-section">
                            <div className="panel-heading">
                                <div>
                                    <h3>Candidate Results</h3>
                                    <p>
                                        View candidate scores, inspect answers,
                                        grade text questions, and update
                                        results/application status.
                                    </p>
                                </div>

                                <button
                                    type="button"
                                    className="btn btn-outline btn-small"
                                    onClick={() =>
                                        void loadResults(selected.assessmentId)
                                    }
                                    disabled={resultsLoading}
                                >
                                    {resultsLoading
                                        ? "Loading..."
                                        : "Refresh results"}
                                </button>
                            </div>

                            {resultsLoading ? (
                                <p className="muted">Loading results...</p>
                            ) : results.length === 0 ? (
                                <p className="empty">
                                    No submitted results yet.
                                </p>
                            ) : (
                                <div className="table-wrap">
                                    <table>
                                        <thead>
                                            <tr>
                                                <th>Candidate</th>
                                                <th>Email</th>
                                                <th>App Status</th>
                                                <th>Score</th>
                                                <th>Percentage</th>
                                                <th>Result</th>
                                                <th>Pending Review</th>
                                                <th>Submitted</th>
                                                <th>Action</th>
                                            </tr>
                                        </thead>

                                        <tbody>
                                            {results.map((item) => (
                                                <tr key={item.attemptId}>
                                                    <td>{item.candidateName}</td>
                                                    <td>
                                                        {item.candidateEmail}
                                                    </td>
                                                    <td>
                                                        {item.applicationStatus ? (
                                                            <span className="status">
                                                                {
                                                                    item.applicationStatus
                                                                }
                                                            </span>
                                                        ) : (
                                                            "-"
                                                        )}
                                                    </td>
                                                    <td>
                                                        {item.score}/
                                                        {item.totalMarks}
                                                    </td>
                                                    <td>{item.percentage}%</td>
                                                    <td>
                                                        <span
                                                            className={`status ${String(
                                                                item.result
                                                            ).toLowerCase()}`}
                                                        >
                                                            {item.result}
                                                        </span>
                                                    </td>
                                                    <td>
                                                        {item.pendingManualCount &&
                                                        item.pendingManualCount >
                                                            0 ? (
                                                            <span className="status pending">
                                                                {
                                                                    item.pendingManualCount
                                                                }{" "}
                                                                to grade
                                                            </span>
                                                        ) : (
                                                            <span className="muted">
                                                                None
                                                            </span>
                                                        )}
                                                    </td>
                                                    <td>
                                                        {item.submittedAt
                                                            ? new Date(
                                                                  item.submittedAt
                                                              ).toLocaleString()
                                                            : "-"}
                                                    </td>
                                                    <td>
                                                        <button
                                                            type="button"
                                                            className="btn btn-outline btn-small"
                                                            disabled={
                                                                reviewLoading
                                                            }
                                                            onClick={() =>
                                                                void openReviewAttempt(
                                                                    item.attemptId
                                                                )
                                                            }
                                                        >
                                                            {reviewAttempt?.attemptId ===
                                                            item.attemptId
                                                                ? "Viewing"
                                                                : item.pendingManualCount &&
                                                                    item.pendingManualCount >
                                                                        0
                                                                  ? "Evaluate"
                                                                  : "View Answers"}
                                                        </button>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}

                            {reviewAttempt && (
                                <div className="sub-panel evaluation-panel">
                                    <div className="panel-heading">
                                        <div>
                                            <span className="assessments-kicker">
                                                ATTEMPT #
                                                {reviewAttempt.attemptId} ·
                                                APPLICATION #
                                                {reviewAttempt.applicationId}
                                            </span>
                                            <h3>
                                                {reviewAttempt.candidateName} (
                                                {reviewAttempt.candidateEmail})
                                            </h3>
                                            <p>
                                                Review answers, grade text
                                                questions, and update result or
                                                application status.
                                            </p>
                                        </div>

                                        <button
                                            type="button"
                                            className="btn btn-outline btn-small"
                                            onClick={() =>
                                                setReviewAttempt(null)
                                            }
                                        >
                                            Close Review
                                        </button>
                                    </div>

                                    <div className="evaluation-summary">
                                        <div className="evaluation-stat">
                                            <span>Score</span>
                                            <strong>
                                                {reviewAttempt.score} /{" "}
                                                {reviewAttempt.totalMarks}
                                            </strong>
                                        </div>
                                        <div className="evaluation-stat">
                                            <span>Percentage</span>
                                            <strong>
                                                {reviewAttempt.percentage}%
                                                (Pass:{" "}
                                                {
                                                    reviewAttempt.passingPercentage
                                                }
                                                %)
                                            </strong>
                                        </div>
                                        <div className="evaluation-stat">
                                            <span>Assessment Result</span>
                                            <strong>
                                                <span
                                                    className={`status ${String(
                                                        reviewAttempt.result
                                                    ).toLowerCase()}`}
                                                >
                                                    {reviewAttempt.result}
                                                </span>
                                            </strong>
                                        </div>
                                        <div className="evaluation-stat">
                                            <span>Application Status</span>
                                            <strong>
                                                <span className="status">
                                                    {
                                                        reviewAttempt.applicationStatus
                                                    }
                                                </span>
                                            </strong>
                                        </div>
                                    </div>

                                    {reviewAttempt.questions.map(
                                        (item, index) => {
                                            const correctSet = parseOptionSet(
                                                item.correctAnswer
                                            );
                                            const selectedSet = parseOptionSet(
                                                item.selectedAnswer
                                            );

                                            return (
                                                <article
                                                    className="review-question"
                                                    key={item.questionId}
                                                >
                                                    <div className="candidate-question-top">
                                                        <span>
                                                            Question {index + 1}{" "}
                                                            ·{" "}
                                                            {item.questionType.replace(
                                                                "_",
                                                                " "
                                                            )}
                                                        </span>
                                                        <span>
                                                            {item.marksObtained}{" "}
                                                            / {item.maxMarks}{" "}
                                                            marks
                                                        </span>
                                                    </div>

                                                    <h4>{item.questionText}</h4>

                                                    {item.questionType ===
                                                    "TEXT" ? (
                                                        <div className="review-text-answer">
                                                            {item.selectedAnswer ? (
                                                                item.selectedAnswer
                                                            ) : (
                                                                <span className="muted">
                                                                    Not answered
                                                                    by candidate
                                                                </span>
                                                            )}
                                                        </div>
                                                    ) : (
                                                        <div className="options-preview">
                                                            {(
                                                                [
                                                                    "A",
                                                                    "B",
                                                                    "C",
                                                                    "D",
                                                                ] as const
                                                            ).map((option) => {
                                                                const value =
                                                                    item[
                                                                        `option${option}` as
                                                                            | "optionA"
                                                                            | "optionB"
                                                                            | "optionC"
                                                                            | "optionD"
                                                                    ];
                                                                if (!value)
                                                                    return null;
                                                                const isCorrectOption =
                                                                    correctSet.has(
                                                                        option
                                                                    );
                                                                const isSelected =
                                                                    selectedSet.has(
                                                                        option
                                                                    );
                                                                const cls =
                                                                    isCorrectOption
                                                                        ? "correct"
                                                                        : isSelected
                                                                          ? "selected-wrong"
                                                                          : "";

                                                                return (
                                                                    <div
                                                                        className={`review-option ${cls}`}
                                                                        key={
                                                                            option
                                                                        }
                                                                    >
                                                                        <b>
                                                                            {
                                                                                option
                                                                            }
                                                                            .
                                                                        </b>{" "}
                                                                        {value}
                                                                        {isSelected &&
                                                                            " (Selected)"}
                                                                        {isCorrectOption &&
                                                                            " ✓"}
                                                                    </div>
                                                                );
                                                            })}
                                                        </div>
                                                    )}

                                                    <div className="review-controls">
                                                        <div className="card-meta">
                                                            {item.questionType ===
                                                            "TEXT" ? (
                                                                item.needsEvaluation ? (
                                                                    <span className="status pending">
                                                                        Needs
                                                                        Grading
                                                                    </span>
                                                                ) : (
                                                                    <span className="status completed">
                                                                        Evaluated
                                                                    </span>
                                                                )
                                                            ) : item.selectedAnswer ? (
                                                                item.isCorrect ? (
                                                                    <span className="status pass">
                                                                        Correct
                                                                    </span>
                                                                ) : (
                                                                    <span className="status fail">
                                                                        Incorrect
                                                                    </span>
                                                                )
                                                            ) : (
                                                                <span className="status fail">
                                                                    Not Answered
                                                                </span>
                                                            )}

                                                            {item.questionType !==
                                                                "TEXT" && (
                                                                <span>
                                                                    Selected:{" "}
                                                                    <strong>
                                                                        {item.selectedAnswer ||
                                                                            "None"}
                                                                    </strong>{" "}
                                                                    · Correct:{" "}
                                                                    <strong>
                                                                        {item.correctAnswer ||
                                                                            "-"}
                                                                    </strong>
                                                                </span>
                                                            )}
                                                        </div>

                                                        {item.questionType ===
                                                            "TEXT" && (
                                                            <label className="review-mark-input">
                                                                Marks Awarded
                                                                (0–
                                                                {item.maxMarks})
                                                                <input
                                                                    type="number"
                                                                    min="0"
                                                                    max={
                                                                        item.maxMarks
                                                                    }
                                                                    value={
                                                                        manualMarks[
                                                                            item
                                                                                .questionId
                                                                        ] ?? "0"
                                                                    }
                                                                    onChange={(
                                                                        e
                                                                    ) =>
                                                                        setManualMarks(
                                                                            (
                                                                                prev
                                                                            ) => ({
                                                                                ...prev,
                                                                                [item.questionId]:
                                                                                    e
                                                                                        .target
                                                                                        .value,
                                                                            })
                                                                        )
                                                                    }
                                                                />
                                                            </label>
                                                        )}
                                                    </div>
                                                </article>
                                            );
                                        }
                                    )}

                                    <div className="review-actions-grid">
                                        <div className="review-action-box">
                                            <h4>
                                                Save Marks & Update Assessment
                                                Result
                                            </h4>
                                            <div className="review-action-row">
                                                <select
                                                    value={resultOverride}
                                                    onChange={(e) =>
                                                        setResultOverride(
                                                            e.target.value
                                                        )
                                                    }
                                                >
                                                    <option value="">
                                                        Auto-calculate (
                                                        {
                                                            reviewAttempt.passingPercentage
                                                        }
                                                        % threshold)
                                                    </option>
                                                    <option value="PASS">
                                                        Set PASS
                                                    </option>
                                                    <option value="FAIL">
                                                        Set FAIL
                                                    </option>
                                                    <option value="PENDING">
                                                        Keep PENDING
                                                    </option>
                                                </select>

                                                <button
                                                    type="button"
                                                    className="btn btn-primary"
                                                    disabled={evaluating}
                                                    onClick={() =>
                                                        void submitEvaluation()
                                                    }
                                                >
                                                    {evaluating
                                                        ? "Saving..."
                                                        : "Save Evaluation"}
                                                </button>
                                            </div>
                                        </div>

                                        <div className="review-action-box">
                                            <h4>
                                                Update Candidate Application
                                                Status
                                            </h4>
                                            <div className="review-action-row">
                                                <select
                                                    value={nextAppStatus}
                                                    onChange={(e) =>
                                                        setNextAppStatus(
                                                            e.target
                                                                .value as ApplicationStatus
                                                        )
                                                    }
                                                >
                                                    {APPLICATION_STATUSES.map(
                                                        (statusOption) => (
                                                            <option
                                                                key={
                                                                    statusOption
                                                                }
                                                                value={
                                                                    statusOption
                                                                }
                                                            >
                                                                {statusOption}
                                                            </option>
                                                        )
                                                    )}
                                                </select>

                                                <button
                                                    type="button"
                                                    className="btn btn-outline"
                                                    disabled={updatingAppStatus}
                                                    onClick={() =>
                                                        void updateApplicationStatusFromReview()
                                                    }
                                                >
                                                    {updatingAppStatus
                                                        ? "Updating..."
                                                        : "Update Status"}
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            )}
                        </div>
                    )}
                </section>
            )}
        </main>
    );
}
