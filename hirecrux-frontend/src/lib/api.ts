
import axios from "axios";

const api = axios.create({
    baseURL: import.meta.env.VITE_API_BASE_URL || "http://localhost:8080",
    headers: {
        "Content-Type": "application/json",
    },
});

// Attach JWT to every request
api.interceptors.request.use((config) => {
    const token = localStorage.getItem("hirecrux_token");

    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }

    return config;
});

// Authentication
export const authApi = {
    login: (data: {
        email: string;
        password: string;
    }) => api.post("/api/users/login", data),

    register: (data: {
        fullName: string;
        email: string;
        password: string;
        phone: string;
    }) => api.post("/api/users/register", data),
};

// Jobs
export const jobApi = {
    getAll: () => api.get("/api/job/all"),
    getById: (jobId: number) => api.get(`/api/job/${jobId}`),
    create: (data: unknown) => api.post("/api/job/create", data),
    update: (jobId: number, data: unknown) =>
        api.put(`/api/job/update/${jobId}`, data),
    close: (jobId: number) => api.put(`/api/job/close/${jobId}`),
    search: (params: {
        title?: string;
        location?: string;
        experienceRequired?: string;
    }) => api.get("/api/job/searchJob", { params }),
};

// Candidate Profile
export const candidateApi = {
    create: (data: unknown) =>
        api.post("/api/candidate-profile/create", data),

    getMyProfile: () =>
        api.get("/api/candidate-profile/myProfile"),

    updateMyProfile: (data: unknown) =>
        api.put("/api/candidate-profile/updateProfile", data),
};

// Applications
export const applicationApi = {
    create: (data: { jobId: number }) =>
        api.post("/api/application/createApplication", data),

    getById: (id: number) =>
        api.get(`/api/application/${id}`),

    updateStatus: (id: number, data: unknown) =>
        api.put(`/api/application/update/${id}`, data),

    getByJob: (jobId: number) =>
        api.get(`/api/application/job/${jobId}`),

    getMyApplications: () =>
        api.get("/api/application/myApplications"),

    getAll: () =>
        api.get("/api/application/all"),
};

// Interviews
export const interviewApi = {
    schedule: (data: unknown) =>
        api.post("/api/interview/schedule-interview", data),

    getById: (id: number) =>
        api.get(`/api/interview/${id}`),

    getMine: () =>
        api.get("/api/interview/getMyInterviews"),

    accept: (id: number) =>
        api.put(`/api/interview/acceptInterview/${id}`),

    reject: (id: number) =>
        api.put(`/api/interview/rejectInterview/${id}`),

    complete: (id: number, data: unknown) =>
        api.put(`/api/interview/completeInterview/${id}`, data),

    cancel: (id: number) =>
        api.put(`/api/interview/cancelInterview/${id}`),

    getDashboard: () =>
        api.get("/api/interview/dashboard"),
};

// Notifications
export const notificationApi = {
    getMine: () =>
        api.get("/api/notification/myNotification"),

    markAsRead: (id: number) =>
        api.put(`/api/notification/markAsRead/${id}`),

    create: (data: unknown) =>
        api.post("/api/notification/create-notification", data),
};

// Assessments
export const assessmentApi = {
    create: (data: unknown) =>
        api.post("/api/assessment/create-assessment", data),

    update: (id: number, data: unknown) =>
        api.put(`/api/assessment/update-assessment/${id}`, data),

    publish: (id: number) =>
        api.put(`/api/assessment/publish-assessment/${id}`),

    close: (id: number) =>
        api.put(`/api/assessment/close-assessment/${id}`),

    // HR: assessments created by logged-in HR
    getMyAssessments: () =>
        api.get("/api/assessment/my-assessments"),

    // Candidate: assessments assigned to logged-in candidate
    getCandidateAssessments: () =>
        api.get("/api/assessment/candidate/my-assessment"),
};

// Assessment Questions
export const assessmentQuestionApi = {
    add: (assessmentId: number, data: unknown) =>
        api.post(
            `/api/assessmentQuestion/add-questions/${assessmentId}`,
            data
        ),

    getByAssessment: (assessmentId: number) =>
        api.get(`/api/assessmentQuestion/${assessmentId}/questions`),

    update: (
        assessmentId: number,
        questionId: number,
        data: unknown
    ) =>
        api.put(
            `/api/assessmentQuestion/updateQuestion/${assessmentId}/${questionId}`,
            data
        ),

    delete: (assessmentId: number, questionId: number) =>
        api.delete(
            `/api/assessmentQuestion/${assessmentId}/questions/${questionId}`
        ),
};

// Assign Assessments
export const assignAssessmentApi = {
    assign: (data: unknown) =>
        api.post("/api/assign-assessment/assign", data),
};

// Assessment Attempts
export const assessmentAttemptApi = {
    start: (data: { assignmentId: number }) =>
        api.post("/api/assessment-attempt/start-assessment", data),

    submit: (data: { attemptId: number }) =>
        api.post("/api/assessment-attempt/submit-assessment", data),

    submitAnswer: (data: {
        attemptId: number;
        questionId: number;
        selectedAnswer: string;
    }) =>
        api.post("/api/assessment-answers/submit-answer", data),

    getMyResult: (attemptId: number) =>
        api.get(`/api/assessment-attempt/my-result/${attemptId}`),

    getSavedAnswers: (attemptId: number) =>
        api.get(`/api/assessment-attempt/${attemptId}/saved-answers`),
};

// Assessment Results - HR
export const assessmentResultsApi = {
    getByAssessment: (assessmentId: number) =>
        api.get(`/api/assessment-results/${assessmentId}`),

    getAttemptAnswers: (attemptId: number) =>
        api.get(`/api/assessment-results/attempts/${attemptId}/answers`),

    evaluateAttempt: (
        attemptId: number,
        data: {
            evaluations?: { questionId: number; marksObtained: number }[];
            resultOverride?: string | null;
        }
    ) => api.put(`/api/assessment-results/attempts/${attemptId}/evaluate`, data),
};

// Common API error handling
export function getApiErrorMessage(error: unknown): {
    message: string;
    status?: number;
} {
    if (axios.isAxiosError(error)) {
        const status = error.response?.status;
        const data = error.response?.data as
            | {
            message?: string;
            error?: string;
            errors?: unknown;
        }
            | string
            | undefined;

        let message = "";

        if (typeof data === "string") {
            message = data;
        } else if (data && typeof data === "object") {
            if (typeof data.message === "string" && data.message.trim()) {
                message = data.message;
            } else if (
                typeof data.error === "string" &&
                data.error.trim()
            ) {
                message = data.error;
            } else if (data.errors) {
                message =
                    typeof data.errors === "string"
                        ? data.errors
                        : JSON.stringify(data.errors);
            }
        }

        if (!message && status === 404) {
            message = "The requested resource was not found.";
        } else if (!message && status === 401) {
            message = "Your session is invalid or has expired. Please sign in again.";
        } else if (!message && status === 403) {
            message = "You don't have permission to perform this action.";
        } else if (!message && status === 400) {
            message = "The request contains invalid data. Please check your inputs.";
        } else if (!message && status === 500) {
            message = "A server error occurred. Please try again later.";
        } else if (!message && error.request) {
            message = "Unable to reach the server. Check your connection and try again.";
        } else if (!message) {
            message = error.message || "An unexpected error occurred.";
        }

        return { message, status };
    }

    return {
        message:
            error instanceof Error
                ? error.message
                : "An unexpected error occurred.",
    };
}

// Global API error event
api.interceptors.response.use(
    (response) => response,
    (error: unknown) => {
        const detail = getApiErrorMessage(error);

        window.dispatchEvent(
            new CustomEvent("hirecrux:api-error", { detail })
        );

        return Promise.reject(error);
    }
);

export default api;
