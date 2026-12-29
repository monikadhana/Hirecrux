import { useCallback, useEffect, useRef, useState } from "react";
import {
    assessmentApi,
    assessmentAttemptApi,
    assessmentQuestionApi,
    getApiErrorMessage,
} from "../../lib/api";
import "../Assessments.css";

type QuestionType = "SINGLE_CHOICE" | "MULTIPLE_CHOICE" | "TEXT";

interface Assignment {
    assignmentId: number;
    assessmentId: number;
    assessmentTitle?: string;
    assessmentType?: string;
    durationMinutes?: number;
    passingPercentage?: number;
    candidateId: number;
    applicationId: number;
    status: string;
    dueAt?: string;
    assignedAt?: string;
    attemptId?: number;
    attemptStatus?: string;
    attemptStartedAt?: string;
    attemptSubmittedAt?: string;
    attemptScore?: number;
    attemptTotalMarks?: number;
    attemptPercentage?: number;
    attemptResult?: string;
    remainingSeconds?: number | null;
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
    marks: number;
    questionOrder: number;
}

interface StartResponse {
    attemptId: number;
    assignmentId: number;
    status: string;
    startedAt: string;
    deadline?: string;
    submittedAt?: string;
    durationMinutes: number;
    remainingSeconds?: number;
}

interface SavedAnswer {
    questionId: number;
    selectedAnswer: string;
}

interface Result {
    attemptId: number;
    assignmentId: number;
    assessmentTitle: string;
    status: string;
    startedAt: string;
    submittedAt: string;
    score: number;
    totalMarks: number;
    percentage: number;
    result: string;
    timeExpired?: boolean;
    pendingManualGrading?: boolean;
}

function formatTime(seconds: number): string {
    const safe = Math.max(0, seconds);
    const minutes = Math.floor(safe / 60);
    const remainingSeconds = safe % 60;

    return `${String(minutes).padStart(2, "0")}:${String(
        remainingSeconds
    ).padStart(2, "0")}`;
}

function hasAnswerValue(values: string[] | undefined): boolean {
    if (!values || values.length === 0) return false;
    return values.some((item) => item.trim().length > 0);
}

function normalizeSelectedForSave(values: string[] | undefined): string {
    if (!values) return "";
    return values
        .map((item) => item.trim())
        .filter((item) => item.length > 0)
        .join(",");
}

export default function CandidateAssessmentsPage() {
    const [assignments, setAssignments] = useState<Assignment[]>([]);
    const [activeAssignment, setActiveAssignment] =
        useState<Assignment | null>(null);

    const [attempt, setAttempt] = useState<StartResponse | null>(null);
    const [questions, setQuestions] = useState<Question[]>([]);

    const [answers, setAnswers] = useState<Record<number, string[]>>({});
    const [savedQuestions, setSavedQuestions] = useState<number[]>([]);

    const [secondsLeft, setSecondsLeft] = useState(0);
    const [timerReady, setTimerReady] = useState(false);
    const [nowMs, setNowMs] = useState(() => Date.now());

    const [result, setResult] = useState<Result | null>(null);

    const [loading, setLoading] = useState(true);
    const [questionsLoading, setQuestionsLoading] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [savingQuestionId, setSavingQuestionId] = useState<number | null>(
        null
    );

    const [error, setError] = useState("");
    const [success, setSuccess] = useState("");

    const autoSubmitStarted = useRef(false);
    const submitInProgress = useRef(false);
    const deadlineMsRef = useRef<number | null>(null);
    const attemptRef = useRef<StartResponse | null>(null);
    const questionsRef = useRef<Question[]>([]);
    const answersRef = useRef<Record<number, string[]>>({});
    const savedQuestionsRef = useRef<number[]>([]);
    const activeAssignmentRef = useRef<Assignment | null>(null);

    useEffect(() => {
        attemptRef.current = attempt;
    }, [attempt]);

    useEffect(() => {
        questionsRef.current = questions;
    }, [questions]);

    useEffect(() => {
        answersRef.current = answers;
    }, [answers]);

    useEffect(() => {
        savedQuestionsRef.current = savedQuestions;
    }, [savedQuestions]);

    useEffect(() => {
        activeAssignmentRef.current = activeAssignment;
    }, [activeAssignment]);

    const loadAssignments = useCallback(async () => {
        try {
            setLoading(true);
            const response = await assessmentApi.getCandidateAssessments();
            setAssignments((response.data as Assignment[]) || []);
            setNowMs(Date.now());
        } catch (e) {
            setError(getApiErrorMessage(e).message);
        } finally {
            setLoading(false);
        }
    }, []);

    useEffect(() => {
        let cancelled = false;
        assessmentApi
            .getCandidateAssessments()
            .then((response) => {
                if (cancelled) return;
                setAssignments((response.data as Assignment[]) || []);
                setNowMs(Date.now());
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

    // Periodically refresh current clock for assignment due-date display
    useEffect(() => {
        const interval = window.setInterval(() => setNowMs(Date.now()), 30000);
        return () => window.clearInterval(interval);
    }, []);

    const clearAttemptState = useCallback(() => {
        setAttempt(null);
        setActiveAssignment(null);
        setQuestions([]);
        setAnswers({});
        setSavedQuestions([]);
        setTimerReady(false);
        setSecondsLeft(0);
        deadlineMsRef.current = null;
        autoSubmitStarted.current = false;
    }, []);

    const finalizeSubmission = useCallback(
        async (autoSubmit = false, explicitAttemptId?: number) => {
            const currentAttempt = attemptRef.current;
            const targetAttemptId = explicitAttemptId ?? currentAttempt?.attemptId;
            if (!targetAttemptId || submitInProgress.current) {
                return;
            }

            const currentQuestions = questionsRef.current;
            const currentAnswers = answersRef.current;
            const currentSaved = savedQuestionsRef.current;
            const currentAssignment = activeAssignmentRef.current;
            const timeUp =
                deadlineMsRef.current !== null &&
                Date.now() >= deadlineMsRef.current;

            if (!explicitAttemptId && !autoSubmit && !timeUp && currentQuestions.length > 0) {
                const unanswered = currentQuestions.filter(
                    (question) => !hasAnswerValue(currentAnswers[question.questionId])
                );

                if (unanswered.length > 0) {
                    const proceed = window.confirm(
                        `${unanswered.length} question(s) are unanswered. Submit anyway?`
                    );
                    if (!proceed) return;
                }
            }

            try {
                submitInProgress.current = true;
                setSubmitting(true);
                setError("");
                setSuccess("");

                // Before expiry, flush any unsaved non-empty answers.
                // On auto-submit / expired attempts, skip late saves so we ALWAYS
                // finalize the attempt on the server with already-saved answers.
                if (!explicitAttemptId && !autoSubmit && !timeUp) {
                    for (const question of currentQuestions) {
                        const selectedAnswer = normalizeSelectedForSave(
                            currentAnswers[question.questionId]
                        );
                        if (
                            selectedAnswer &&
                            !currentSaved.includes(question.questionId)
                        ) {
                            try {
                                await assessmentAttemptApi.submitAnswer({
                                    attemptId: targetAttemptId,
                                    questionId: question.questionId,
                                    selectedAnswer,
                                });
                            } catch (saveErr) {
                                const msg = getApiErrorMessage(saveErr).message;
                                // If time ran out mid-save, proceed to finalize
                                if (msg.toLowerCase().includes("time has expired")) {
                                    break;
                                }
                                throw saveErr;
                            }
                        }
                    }
                }

                const submitResponse = await assessmentAttemptApi.submit({
                    attemptId: targetAttemptId,
                });
                const submitted = submitResponse.data as Result;

                // Clear active attempt immediately once submission succeeds on server
                clearAttemptState();

                // Fetch full result (includes assessmentTitle) with graceful fallback
                try {
                    const resultResponse =
                        await assessmentAttemptApi.getMyResult(targetAttemptId);
                    const fetched = resultResponse.data as Result;
                    setResult({
                        ...fetched,
                        timeExpired: submitted.timeExpired,
                        pendingManualGrading: submitted.pendingManualGrading,
                    });
                } catch {
                    setResult({
                        ...submitted,
                        assessmentTitle:
                            currentAssignment?.assessmentTitle ||
                            `Assessment #${currentAssignment?.assessmentId ?? ""}`,
                    });
                }

                setSuccess(
                    autoSubmit || submitted.timeExpired
                        ? "Time expired. Your assessment has been submitted with all saved answers."
                        : "Assessment submitted successfully."
                );

                await loadAssignments();
            } catch (e) {
                setError(getApiErrorMessage(e).message);
                autoSubmitStarted.current = true;
            } finally {
                setSubmitting(false);
                submitInProgress.current = false;
            }
        },
        [clearAttemptState, loadAssignments]
    );

    const loadQuestionsAndSavedAnswers = useCallback(
        async (assignment: Assignment, attemptId: number) => {
            try {
                setQuestionsLoading(true);
                setError("");

                const [questionsRes, savedRes] = await Promise.all([
                    assessmentQuestionApi.getByAssessment(assignment.assessmentId),
                    assessmentAttemptApi
                        .getSavedAnswers(attemptId)
                        .catch(() => ({ data: [] as SavedAnswer[] })),
                ]);

                const sortedQuestions = [
                    ...((questionsRes.data as Question[]) || []),
                ].sort(
                    (a, b) =>
                        (a.questionOrder ?? 0) - (b.questionOrder ?? 0) ||
                        a.questionId - b.questionId
                );

                setQuestions(sortedQuestions);

                const questionTypeMap = new Map(
                    sortedQuestions.map((q) => [q.questionId, q.questionType])
                );

                const restoredAnswers: Record<number, string[]> = {};
                const restoredSaved: number[] = [];

                for (const item of (savedRes.data as SavedAnswer[]) || []) {
                    if (!item.selectedAnswer) continue;
                    const qType = questionTypeMap.get(item.questionId);
                    restoredAnswers[item.questionId] =
                        qType === "MULTIPLE_CHOICE"
                            ? item.selectedAnswer
                                  .split(",")
                                  .map((opt) => opt.trim())
                                  .filter(Boolean)
                            : [item.selectedAnswer];
                    restoredSaved.push(item.questionId);
                }

                setAnswers(restoredAnswers);
                setSavedQuestions(restoredSaved);

                if (sortedQuestions.length === 0) {
                    setError("No questions are available for this assessment.");
                }
            } catch (e) {
                setError(getApiErrorMessage(e).message);
            } finally {
                setQuestionsLoading(false);
            }
        },
        []
    );

    // Compute deadline from server remainingSeconds (avoids client clock skew)
    useEffect(() => {
        if (!attempt) {
            deadlineMsRef.current = null;
            return;
        }

        const fallbackStart = new Date(attempt.startedAt).getTime();
        const durationSeconds = attempt.durationMinutes * 60;

        let targetDeadlineMs: number;
        if (
            typeof attempt.remainingSeconds === "number" &&
            !Number.isNaN(attempt.remainingSeconds)
        ) {
            targetDeadlineMs = Date.now() + attempt.remainingSeconds * 1000;
        } else if (!Number.isNaN(fallbackStart) && durationSeconds > 0) {
            targetDeadlineMs = fallbackStart + durationSeconds * 1000;
        } else {
            return;
        }

        deadlineMsRef.current = targetDeadlineMs;

        const tick = () => {
            const remaining = Math.max(
                0,
                Math.ceil((targetDeadlineMs - Date.now()) / 1000)
            );
            setSecondsLeft(remaining);
            setTimerReady(true);
        };

        tick();
        const timer = window.setInterval(tick, 1000);
        return () => window.clearInterval(timer);
    }, [attempt]);

    // Auto-submit once initialized timer hits 0
    useEffect(() => {
        if (
            attempt &&
            timerReady &&
            secondsLeft <= 0 &&
            !autoSubmitStarted.current &&
            !submitting
        ) {
            autoSubmitStarted.current = true;
            void finalizeSubmission(true);
        }
    }, [attempt, timerReady, secondsLeft, submitting, finalizeSubmission]);

    const startAssessment = async (assignment: Assignment) => {
        if (
            assignment.dueAt &&
            new Date(assignment.dueAt).getTime() <= nowMs
        ) {
            setError("The deadline for this assessment has passed.");
            return;
        }

        if (
            !window.confirm(
                "Start this assessment now? The timer will begin immediately."
            )
        ) {
            return;
        }

        try {
            setError("");
            setSuccess("");
            setResult(null);
            setQuestions([]);
            setAnswers({});
            setSavedQuestions([]);
            setTimerReady(false);
            setSecondsLeft(0);
            autoSubmitStarted.current = false;
            submitInProgress.current = false;

            const response = await assessmentAttemptApi.start({
                assignmentId: assignment.assignmentId,
            });
            const startedAttempt = response.data as StartResponse;

            setAttempt(startedAttempt);
            setActiveAssignment(assignment);

            await loadQuestionsAndSavedAnswers(
                assignment,
                startedAttempt.attemptId
            );
        } catch (e) {
            setError(getApiErrorMessage(e).message);
        }
    };

    const resumeAssessment = async (assignment: Assignment) => {
        if (!assignment.attemptId || !assignment.attemptStartedAt) {
            setError("Attempt details are missing. Please refresh the page.");
            return;
        }

        const remaining =
            typeof assignment.remainingSeconds === "number"
                ? assignment.remainingSeconds
                : 0;

        if (remaining <= 0) {
            await finalizeSubmission(true, assignment.attemptId);
            return;
        }

        setError("");
        setSuccess("");
        setResult(null);
        setQuestions([]);
        setAnswers({});
        setSavedQuestions([]);
        setTimerReady(false);
        setSecondsLeft(remaining);
        autoSubmitStarted.current = false;
        submitInProgress.current = false;

        const resumedAttempt: StartResponse = {
            attemptId: assignment.attemptId,
            assignmentId: assignment.assignmentId,
            status: assignment.attemptStatus || "IN_PROGRESS",
            startedAt: assignment.attemptStartedAt,
            durationMinutes: assignment.durationMinutes || 30,
            remainingSeconds: remaining,
        };

        setAttempt(resumedAttempt);
        setActiveAssignment(assignment);

        await loadQuestionsAndSavedAnswers(assignment, resumedAttempt.attemptId);
    };

    const viewResult = async (assignment: Assignment) => {
        if (!assignment.attemptId) {
            setError("Result is not available yet.");
            return;
        }

        try {
            setError("");
            setSuccess("");
            const response = await assessmentAttemptApi.getMyResult(
                assignment.attemptId
            );
            setResult(response.data as Result);
        } catch (e) {
            setError(getApiErrorMessage(e).message);
        }
    };

    const updateAnswer = (
        questionId: number,
        value: string,
        checked?: boolean
    ) => {
        if (secondsLeft <= 0) return;

        setAnswers((previous) => {
            const current = previous[questionId] || [];

            if (checked === undefined) {
                return {
                    ...previous,
                    [questionId]: value.length > 0 ? [value] : [],
                };
            }

            const updated = checked
                ? current.includes(value)
                    ? current
                    : [...current, value]
                : current.filter((item) => item !== value);

            return { ...previous, [questionId]: updated };
        });

        setSavedQuestions((previous) =>
            previous.filter((id) => id !== questionId)
        );
        setSuccess("");
    };

    const saveAnswer = async (question: Question) => {
        if (!attempt || secondsLeft <= 0) return;

        const selectedAnswer = normalizeSelectedForSave(
            answers[question.questionId]
        );

        if (!selectedAnswer) {
            setError("Please enter or select an answer before saving.");
            return;
        }

        try {
            setError("");
            setSuccess("");
            setSavingQuestionId(question.questionId);

            await assessmentAttemptApi.submitAnswer({
                attemptId: attempt.attemptId,
                questionId: question.questionId,
                selectedAnswer,
            });

            setSavedQuestions((previous) =>
                previous.includes(question.questionId)
                    ? previous
                    : [...previous, question.questionId]
            );

            setSuccess("Answer saved.");
        } catch (e) {
            setError(getApiErrorMessage(e).message);
        } finally {
            setSavingQuestionId(null);
        }
    };

    const resetPage = () => {
        clearAttemptState();
        setResult(null);
        setError("");
        setSuccess("");
    };

    const getAssignmentTitle = (item: Assignment) =>
        item.assessmentTitle || `Assessment #${item.assessmentId}`;

    const answeredCount = questions.filter((q) =>
        hasAnswerValue(answers[q.questionId])
    ).length;

    return (
        <main className="assessments-page candidate-assessments">
            <header className="assessments-header">
                <div>
                    <span className="assessments-kicker">
                        HIRECRUX / CANDIDATE
                    </span>
                    <h1>My Assessments</h1>
                    <p>View your assigned assessments and track your results.</p>
                </div>

                {!attempt && (
                    <button
                        type="button"
                        className="btn btn-outline"
                        onClick={() => void loadAssignments()}
                        disabled={loading}
                    >
                        {loading ? "Refreshing..." : "Refresh"}
                    </button>
                )}
            </header>

            {error && <div className="alert alert-error">{error}</div>}
            {success && <div className="alert alert-success">{success}</div>}

            {/* Candidate result */}
            {result && (
                <section className="panel result-panel">
                    <span className="assessments-kicker">ASSESSMENT RESULT</span>

                    <h2>{result.assessmentTitle}</h2>

                    <div className="result-score">
                        <strong>{result.percentage}%</strong>
                        <span>
                            {result.score} / {result.totalMarks} marks
                        </span>
                    </div>

                    <span
                        className={`status ${String(result.result).toLowerCase()}`}
                    >
                        {result.result}
                    </span>

                    {result.result === "PENDING" && (
                        <p className="muted">
                            Your result is pending manual evaluation of text answers by HR.
                        </p>
                    )}

                    {result.timeExpired && (
                        <p className="muted">
                            This attempt was finalized after the time limit ended using your saved answers.
                        </p>
                    )}

                    <button
                        type="button"
                        className="btn btn-primary"
                        onClick={resetPage}
                    >
                        Back to My Assessments
                    </button>
                </section>
            )}

            {/* Active assessment */}
            {attempt && activeAssignment ? (
                <section className="panel candidate-attempt">
                    <div className="attempt-header">
                        <div>
                            <span className="assessments-kicker">
                                ATTEMPT #{attempt.attemptId}
                            </span>

                            <h2>{getAssignmentTitle(activeAssignment)}</h2>

                            <p>
                                Save each answer or click Submit Assessment before time expires.
                            </p>
                        </div>

                        <div
                            className={`timer ${
                                secondsLeft <= 60 ? "timer-warning" : ""
                            }`}
                        >
                            <span>Time remaining</span>
                            <strong>{formatTime(secondsLeft)}</strong>
                        </div>
                    </div>

                    {questions.length > 0 && (
                        <div className="attempt-progress">
                            <span>
                                Answered: <strong>{answeredCount}</strong> /{" "}
                                {questions.length}
                            </span>
                            <span>
                                Saved: <strong>{savedQuestions.length}</strong> /{" "}
                                {questions.length}
                            </span>
                            {activeAssignment.passingPercentage !== undefined && (
                                <span>
                                    Passing score:{" "}
                                    <strong>
                                        {activeAssignment.passingPercentage}%
                                    </strong>
                                </span>
                            )}
                        </div>
                    )}

                    {questions.length === 0 && (
                        <div className="sub-panel">
                            <p className="muted">
                                {questionsLoading
                                    ? "Loading assessment questions..."
                                    : "Questions could not be loaded. Your attempt is still active."}
                            </p>

                            {!questionsLoading && secondsLeft > 0 && (
                                <button
                                    type="button"
                                    className="btn btn-primary"
                                    onClick={() =>
                                        void loadQuestionsAndSavedAnswers(
                                            activeAssignment,
                                            attempt.attemptId
                                        )
                                    }
                                >
                                    Retry Loading Questions
                                </button>
                            )}
                        </div>
                    )}

                    {questions.map((question, index) => {
                        const selected = answers[question.questionId] || [];
                        const canSave =
                            hasAnswerValue(selected) &&
                            secondsLeft > 0 &&
                            !submitting &&
                            savingQuestionId !== question.questionId;

                        const options: [string, string][] = [
                            ["A", question.optionA || ""],
                            ["B", question.optionB || ""],
                            ["C", question.optionC || ""],
                            ["D", question.optionD || ""],
                        ].filter(
                            (item): item is [string, string] => Boolean(item[1])
                        );

                        return (
                            <article
                                className="candidate-question"
                                key={question.questionId}
                            >
                                <div className="candidate-question-top">
                                    <span>
                                        Question {index + 1} ·{" "}
                                        {question.questionType.replace("_", " ")}
                                    </span>
                                    <span>{question.marks} marks</span>
                                </div>

                                <h3>{question.questionText}</h3>

                                {question.questionType === "TEXT" ? (
                                    <textarea
                                        rows={4}
                                        value={selected[0] || ""}
                                        disabled={secondsLeft <= 0 || submitting}
                                        placeholder="Type your answer..."
                                        onChange={(e) =>
                                            updateAnswer(
                                                question.questionId,
                                                e.target.value
                                            )
                                        }
                                    />
                                ) : (
                                    <div className="candidate-options">
                                        {options.map(([key, value]) => (
                                            <label
                                                className="candidate-option"
                                                key={key}
                                            >
                                                <input
                                                    type={
                                                        question.questionType ===
                                                        "SINGLE_CHOICE"
                                                            ? "radio"
                                                            : "checkbox"
                                                    }
                                                    name={`question-${question.questionId}`}
                                                    checked={selected.includes(key)}
                                                    disabled={
                                                        secondsLeft <= 0 || submitting
                                                    }
                                                    onChange={(e) =>
                                                        updateAnswer(
                                                            question.questionId,
                                                            key,
                                                            question.questionType ===
                                                                "MULTIPLE_CHOICE"
                                                                ? e.target.checked
                                                                : undefined
                                                        )
                                                    }
                                                />

                                                <span>
                                                    <b>{key}.</b> {value}
                                                </span>
                                            </label>
                                        ))}
                                    </div>
                                )}

                                <div className="candidate-answer-footer">
                                    <span
                                        className={
                                            savedQuestions.includes(
                                                question.questionId
                                            )
                                                ? "answer-saved"
                                                : "answer-unsaved"
                                        }
                                    >
                                        {savedQuestions.includes(question.questionId)
                                            ? "Saved"
                                            : "Not saved"}
                                    </span>

                                    <button
                                        type="button"
                                        className="btn btn-outline btn-small"
                                        disabled={!canSave}
                                        onClick={() => void saveAnswer(question)}
                                    >
                                        {savingQuestionId === question.questionId
                                            ? "Saving..."
                                            : "Save Answer"}
                                    </button>
                                </div>
                            </article>
                        );
                    })}

                    <div className="attempt-submit-row">
                        <button
                            type="button"
                            className="btn btn-primary"
                            disabled={submitting || questionsLoading}
                            onClick={() => void finalizeSubmission(false)}
                        >
                            {submitting ? "Submitting..." : "Submit Assessment"}
                        </button>
                    </div>
                </section>
            ) : (
                !result && (
                    <section className="panel">
                        <div className="panel-heading">
                            <div>
                                <h2>Assigned to Me</h2>
                                <p>
                                    Only assessments assigned to your candidate account
                                    appear here.
                                </p>
                            </div>
                        </div>

                        {loading ? (
                            <p className="muted">Loading your assessments...</p>
                        ) : assignments.length === 0 ? (
                            <p className="empty">
                                No assessments have been assigned to you yet.
                            </p>
                        ) : (
                            <div className="assessment-grid">
                                {assignments.map((item) => {
                                    const duePassed =
                                        Boolean(item.dueAt) &&
                                        new Date(item.dueAt!).getTime() <= nowMs;

                                    const isSubmitted =
                                        item.attemptStatus === "SUBMITTED" ||
                                        item.status === "COMPLETED" ||
                                        item.status === "SUBMITTED";

                                    const isInProgress =
                                        item.attemptStatus === "IN_PROGRESS";

                                    const inProgressExpired =
                                        isInProgress &&
                                        typeof item.remainingSeconds === "number" &&
                                        item.remainingSeconds <= 0;

                                    const badgeStatus = isSubmitted
                                        ? "completed"
                                        : isInProgress
                                          ? "in_progress"
                                          : "published";

                                    return (
                                        <article
                                            className="assessment-card"
                                            key={item.assignmentId}
                                        >
                                            <div className="card-top">
                                                <span
                                                    className={`status ${badgeStatus}`}
                                                >
                                                    {isSubmitted
                                                        ? "COMPLETED"
                                                        : isInProgress
                                                          ? "IN PROGRESS"
                                                          : item.status}
                                                </span>

                                                <span className="muted">
                                                    Assignment #{item.assignmentId}
                                                </span>
                                            </div>

                                            <h3>{getAssignmentTitle(item)}</h3>

                                            <div className="card-meta">
                                                {item.assessmentType && (
                                                    <span>{item.assessmentType}</span>
                                                )}
                                                {item.durationMinutes && (
                                                    <span>
                                                        {item.durationMinutes} min
                                                    </span>
                                                )}
                                                {item.passingPercentage !==
                                                    undefined && (
                                                    <span>
                                                        Pass: {item.passingPercentage}%
                                                    </span>
                                                )}
                                            </div>

                                            <div className="card-meta">
                                                <span>
                                                    Application #{item.applicationId}
                                                </span>
                                                <span>
                                                    Due:{" "}
                                                    {item.dueAt
                                                        ? new Date(
                                                              item.dueAt
                                                          ).toLocaleString()
                                                        : "No deadline"}
                                                </span>
                                            </div>

                                            {isSubmitted && item.attemptResult && (
                                                <div className="card-meta">
                                                    <span
                                                        className={`status ${String(
                                                            item.attemptResult
                                                        ).toLowerCase()}`}
                                                    >
                                                        {item.attemptResult}
                                                    </span>
                                                    <span>
                                                        {item.attemptScore ?? 0} /{" "}
                                                        {item.attemptTotalMarks ?? 0} (
                                                        {item.attemptPercentage ?? 0}%)
                                                    </span>
                                                </div>
                                            )}

                                            {isSubmitted ? (
                                                <button
                                                    type="button"
                                                    className="btn btn-outline"
                                                    disabled={!item.attemptId}
                                                    onClick={() =>
                                                        void viewResult(item)
                                                    }
                                                >
                                                    View Result
                                                </button>
                                            ) : isInProgress ? (
                                                <button
                                                    type="button"
                                                    className="btn btn-primary"
                                                    disabled={submitting}
                                                    onClick={() =>
                                                        void resumeAssessment(item)
                                                    }
                                                >
                                                    {inProgressExpired
                                                        ? "Finalize Submission"
                                                        : "Resume Assessment"}
                                                </button>
                                            ) : (
                                                <button
                                                    type="button"
                                                    className="btn btn-primary"
                                                    disabled={duePassed}
                                                    onClick={() =>
                                                        void startAssessment(item)
                                                    }
                                                >
                                                    {duePassed
                                                        ? "Deadline Passed"
                                                        : "Start Assessment"}
                                                </button>
                                            )}
                                        </article>
                                    );
                                })}
                            </div>
                        )}
                    </section>
                )
            )}
        </main>
    );
}
