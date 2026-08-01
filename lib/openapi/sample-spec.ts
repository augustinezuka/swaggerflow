// A realistic sample OpenAPI spec: TaskFlow, a project management SaaS API.
// Used for the "Try sample" flow on the homepage.

export const SAMPLE_SPEC_NAME = "TaskFlow API (Sample)"

export const SAMPLE_SPEC = JSON.stringify(
  {
    openapi: "3.0.3",
    info: {
      title: "TaskFlow API",
      version: "2.4.0",
      description:
        "TaskFlow is a collaborative project management platform. Teams create organizations, manage projects, assign tasks, comment, upload attachments, and pay for subscriptions.",
    },
    servers: [
      { url: "https://api.taskflow.dev/v2", description: "Production" },
      { url: "https://staging-api.taskflow.dev/v2", description: "Staging" },
    ],
    tags: [
      { name: "Auth", description: "Authentication and session management" },
      { name: "Users", description: "User profiles" },
      { name: "Organizations", description: "Organization management" },
      { name: "Projects", description: "Project management" },
      { name: "Tasks", description: "Task lifecycle" },
      { name: "Comments", description: "Task comments" },
      { name: "Files", description: "Attachments and uploads" },
      { name: "Billing", description: "Subscriptions and invoices" },
      { name: "Notifications", description: "User notifications" },
      { name: "Reports", description: "Analytics and reporting" },
      { name: "Webhooks", description: "Outbound webhooks" },
    ],
    security: [{ bearerAuth: [] }],
    paths: {
      "/auth/register": {
        post: {
          tags: ["Auth"], summary: "Register a new user account", operationId: "register", security: [],
          requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/RegisterRequest" } } } },
          responses: {
            "201": { description: "Account created", content: { "application/json": { schema: { $ref: "#/components/schemas/AuthTokens" } } } },
            "409": { description: "Email already exists", content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } } },
          },
        },
      },
      "/auth/login": {
        post: {
          tags: ["Auth"], summary: "Log in and receive JWT tokens", operationId: "login", security: [],
          requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/LoginRequest" } } } },
          responses: {
            "200": { description: "Authenticated", content: { "application/json": { schema: { $ref: "#/components/schemas/AuthTokens" } } } },
            "401": { description: "Invalid credentials", content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } } },
          },
        },
      },
      "/auth/refresh": {
        post: {
          tags: ["Auth"], summary: "Refresh an access token", operationId: "refreshToken", security: [],
          requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/RefreshRequest" } } } },
          responses: { "200": { description: "New tokens", content: { "application/json": { schema: { $ref: "#/components/schemas/AuthTokens" } } } } },
        },
      },
      "/users/me": {
        get: {
          tags: ["Users"], summary: "Get the current authenticated user", operationId: "getCurrentUser",
          responses: { "200": { description: "Current user", content: { "application/json": { schema: { $ref: "#/components/schemas/User" } } } } },
        },
        patch: {
          tags: ["Users"], summary: "Update the current user profile", operationId: "updateCurrentUser",
          requestBody: { content: { "application/json": { schema: { $ref: "#/components/schemas/UpdateUserRequest" } } } },
          responses: { "200": { description: "Updated user", content: { "application/json": { schema: { $ref: "#/components/schemas/User" } } } } },
        },
      },
      "/organizations": {
        get: {
          tags: ["Organizations"], summary: "List organizations for the current user", operationId: "listOrganizations",
          parameters: [
            { name: "page", in: "query", schema: { type: "integer" } },
            { name: "limit", in: "query", schema: { type: "integer" } },
          ],
          responses: { "200": { description: "Organizations", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Organization" } } } } } },
        },
        post: {
          tags: ["Organizations"], summary: "Create an organization", operationId: "createOrganization",
          requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CreateOrganizationRequest" } } } },
          responses: { "201": { description: "Created", content: { "application/json": { schema: { $ref: "#/components/schemas/Organization" } } } } },
        },
      },
      "/organizations/{orgId}": {
        get: {
          tags: ["Organizations"], summary: "Get an organization", operationId: "getOrganization",
          parameters: [{ name: "orgId", in: "path", required: true, schema: { type: "string", format: "uuid" } }],
          responses: {
            "200": { description: "Organization", content: { "application/json": { schema: { $ref: "#/components/schemas/Organization" } } } },
            "404": { description: "Not found", content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } } },
          },
        },
      },
      "/organizations/{orgId}/projects": {
        get: {
          tags: ["Projects"], summary: "List projects in an organization", operationId: "listProjects",
          parameters: [
            { name: "orgId", in: "path", required: true, schema: { type: "string" } },
            { name: "page", in: "query", schema: { type: "integer" } },
            { name: "limit", in: "query", schema: { type: "integer" } },
            { name: "status", in: "query", schema: { type: "string", enum: ["active", "archived"] } },
          ],
          responses: { "200": { description: "Projects", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Project" } } } } } },
        },
        post: {
          tags: ["Projects"], summary: "Create a project", operationId: "createProject",
          parameters: [{ name: "orgId", in: "path", required: true, schema: { type: "string" } }],
          requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CreateProjectRequest" } } } },
          responses: { "201": { description: "Created", content: { "application/json": { schema: { $ref: "#/components/schemas/Project" } } } } },
        },
      },
      "/projects/{projectId}": {
        get: {
          tags: ["Projects"], summary: "Get a project", operationId: "getProject",
          parameters: [{ name: "projectId", in: "path", required: true, schema: { type: "string" } }],
          responses: { "200": { description: "Project", content: { "application/json": { schema: { $ref: "#/components/schemas/Project" } } } } },
        },
        patch: {
          tags: ["Projects"], summary: "Update a project", operationId: "updateProject",
          parameters: [{ name: "projectId", in: "path", required: true, schema: { type: "string" } }],
          requestBody: { content: { "application/json": { schema: { $ref: "#/components/schemas/CreateProjectRequest" } } } },
          responses: { "200": { description: "Updated", content: { "application/json": { schema: { $ref: "#/components/schemas/Project" } } } } },
        },
        delete: {
          tags: ["Projects"], summary: "Archive a project", operationId: "deleteProject",
          parameters: [{ name: "projectId", in: "path", required: true, schema: { type: "string" } }],
          responses: { "204": { description: "Archived" } },
        },
      },
      "/projects/{projectId}/tasks": {
        get: {
          tags: ["Tasks"], summary: "List tasks in a project", operationId: "listTasks",
          parameters: [
            { name: "projectId", in: "path", required: true, schema: { type: "string" } },
            { name: "cursor", in: "query", schema: { type: "string" } },
            { name: "limit", in: "query", schema: { type: "integer" } },
            { name: "status", in: "query", schema: { type: "string", enum: ["todo", "in_progress", "done"] } },
            { name: "assigneeId", in: "query", schema: { type: "string" } },
          ],
          responses: { "200": { description: "Tasks", content: { "application/json": { schema: { $ref: "#/components/schemas/TaskList" } } } } },
        },
        post: {
          tags: ["Tasks"], summary: "Create a task", operationId: "createTask",
          parameters: [{ name: "projectId", in: "path", required: true, schema: { type: "string" } }],
          requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CreateTaskRequest" } } } },
          responses: {
            "201": { description: "Created", content: { "application/json": { schema: { $ref: "#/components/schemas/Task" } } } },
            "422": { description: "Validation failed", content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } } },
          },
        },
      },
      "/tasks/{taskId}": {
        get: {
          tags: ["Tasks"], summary: "Get a task", operationId: "getTask",
          parameters: [{ name: "taskId", in: "path", required: true, schema: { type: "string" } }],
          responses: { "200": { description: "Task", content: { "application/json": { schema: { $ref: "#/components/schemas/Task" } } } } },
        },
        patch: {
          tags: ["Tasks"], summary: "Update a task", operationId: "updateTask",
          parameters: [{ name: "taskId", in: "path", required: true, schema: { type: "string" } }],
          requestBody: { content: { "application/json": { schema: { $ref: "#/components/schemas/CreateTaskRequest" } } } },
          responses: { "200": { description: "Updated", content: { "application/json": { schema: { $ref: "#/components/schemas/Task" } } } } },
        },
        delete: {
          tags: ["Tasks"], summary: "Delete a task", operationId: "deleteTask",
          parameters: [{ name: "taskId", in: "path", required: true, schema: { type: "string" } }],
          responses: { "204": { description: "Deleted" } },
        },
      },
      "/tasks/{taskId}/comments": {
        get: {
          tags: ["Comments"], summary: "List comments on a task", operationId: "listComments",
          parameters: [{ name: "taskId", in: "path", required: true, schema: { type: "string" } }],
          responses: { "200": { description: "Comments", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Comment" } } } } } },
        },
        post: {
          tags: ["Comments"], summary: "Add a comment to a task", operationId: "createComment",
          parameters: [{ name: "taskId", in: "path", required: true, schema: { type: "string" } }],
          requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CreateCommentRequest" } } } },
          responses: { "201": { description: "Created", content: { "application/json": { schema: { $ref: "#/components/schemas/Comment" } } } } },
        },
      },
      "/files/upload": {
        post: {
          tags: ["Files"], summary: "Upload a file attachment to object storage", operationId: "uploadFile",
          requestBody: { required: true, content: { "multipart/form-data": { schema: { type: "object", properties: { file: { type: "string", format: "binary" }, taskId: { type: "string" } } } } } },
          responses: { "201": { description: "Uploaded", content: { "application/json": { schema: { $ref: "#/components/schemas/FileAttachment" } } } } },
        },
      },
      "/billing/subscription": {
        get: {
          tags: ["Billing"], summary: "Get the current subscription", operationId: "getSubscription",
          responses: { "200": { description: "Subscription", content: { "application/json": { schema: { $ref: "#/components/schemas/Subscription" } } } } },
        },
        post: {
          tags: ["Billing"], summary: "Create or upgrade a subscription via payment provider", operationId: "createSubscription",
          requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CreateSubscriptionRequest" } } } },
          responses: {
            "201": { description: "Created", content: { "application/json": { schema: { $ref: "#/components/schemas/Subscription" } } } },
            "402": { description: "Payment failed", content: { "application/json": { schema: { $ref: "#/components/schemas/ApiError" } } } },
          },
        },
      },
      "/billing/invoices": {
        get: {
          tags: ["Billing"], summary: "List invoices", operationId: "listInvoices",
          parameters: [{ name: "page", in: "query", schema: { type: "integer" } }],
          responses: { "200": { description: "Invoices", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Invoice" } } } } } },
        },
      },
      "/notifications": {
        get: {
          tags: ["Notifications"], summary: "List notifications (cached, real-time push available)", operationId: "listNotifications",
          parameters: [{ name: "cursor", in: "query", schema: { type: "string" } }],
          responses: { "200": { description: "Notifications", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Notification" } } } } } },
        },
      },
      "/notifications/{id}/read": {
        post: {
          tags: ["Notifications"], summary: "Mark a notification as read", operationId: "markNotificationRead",
          parameters: [{ name: "id", in: "path", required: true, schema: { type: "string" } }],
          responses: { "204": { description: "Marked read" } },
        },
      },
      "/reports/project-summary": {
        get: {
          tags: ["Reports"], summary: "Project analytics summary (queued export job)", operationId: "getProjectSummaryReport",
          parameters: [
            { name: "projectId", in: "query", required: true, schema: { type: "string" } },
            { name: "from", in: "query", schema: { type: "string", format: "date" } },
            { name: "to", in: "query", schema: { type: "string", format: "date" } },
          ],
          responses: { "200": { description: "Report", content: { "application/json": { schema: { $ref: "#/components/schemas/ProjectReport" } } } } },
        },
      },
      "/webhooks": {
        get: {
          tags: ["Webhooks"], summary: "List configured webhooks", operationId: "listWebhooks",
          responses: { "200": { description: "Webhooks", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Webhook" } } } } } },
        },
        post: {
          tags: ["Webhooks"], summary: "Register a webhook endpoint", operationId: "createWebhook",
          requestBody: { required: true, content: { "application/json": { schema: { $ref: "#/components/schemas/CreateWebhookRequest" } } } },
          responses: { "201": { description: "Created", content: { "application/json": { schema: { $ref: "#/components/schemas/Webhook" } } } } },
        },
      },
      "/search": {
        get: {
          tags: ["Reports"], summary: "Full-text search across tasks and projects (search index)", operationId: "search", deprecated: false,
          parameters: [
            { name: "q", in: "query", required: true, schema: { type: "string" } },
            { name: "limit", in: "query", schema: { type: "integer" } },
          ],
          responses: { "200": { description: "Results", content: { "application/json": { schema: { $ref: "#/components/schemas/SearchResults" } } } } },
        },
      },
      "/legacy/getTasks": {
        get: {
          tags: ["Tasks"], summary: "Legacy task listing", operationId: "legacyGetTasks", deprecated: true,
          responses: { "200": { description: "Tasks", content: { "application/json": { schema: { type: "array", items: { $ref: "#/components/schemas/Task" } } } } } },
        },
      },
    },
    components: {
      securitySchemes: {
        bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT", description: "JWT access token issued by /auth/login" },
        apiKey: { type: "apiKey", in: "header", name: "X-API-Key", description: "Server-to-server API key" },
      },
      schemas: {
        RegisterRequest: {
          type: "object", required: ["email", "password", "name"],
          properties: {
            email: { type: "string", format: "email" },
            password: { type: "string", format: "password" },
            name: { type: "string" },
          },
        },
        LoginRequest: {
          type: "object", required: ["email", "password"],
          properties: { email: { type: "string", format: "email" }, password: { type: "string", format: "password" } },
        },
        RefreshRequest: { type: "object", required: ["refreshToken"], properties: { refreshToken: { type: "string" } } },
        AuthTokens: {
          type: "object", required: ["accessToken", "refreshToken"],
          properties: {
            accessToken: { type: "string", description: "JWT access token" },
            refreshToken: { type: "string" },
            expiresIn: { type: "integer" },
            user: { $ref: "#/components/schemas/User" },
          },
        },
        User: {
          type: "object", required: ["id", "email", "name"],
          properties: {
            id: { type: "string", format: "uuid" },
            email: { type: "string", format: "email" },
            name: { type: "string" },
            avatarUrl: { type: "string", nullable: true },
            role: { type: "string", enum: ["owner", "admin", "member"] },
            organizationId: { type: "string", format: "uuid", nullable: true },
            createdAt: { type: "string", format: "date-time" },
          },
        },
        UpdateUserRequest: {
          type: "object",
          properties: { name: { type: "string" }, avatarUrl: { type: "string" } },
        },
        Organization: {
          type: "object", required: ["id", "name"],
          properties: {
            id: { type: "string", format: "uuid" },
            name: { type: "string" },
            slug: { type: "string" },
            plan: { type: "string", enum: ["free", "pro", "enterprise"] },
            ownerId: { type: "string", format: "uuid" },
            createdAt: { type: "string", format: "date-time" },
          },
        },
        CreateOrganizationRequest: { type: "object", required: ["name"], properties: { name: { type: "string" }, slug: { type: "string" } } },
        Project: {
          type: "object", required: ["id", "name", "organizationId"],
          properties: {
            id: { type: "string", format: "uuid" },
            name: { type: "string" },
            description: { type: "string", nullable: true },
            status: { type: "string", enum: ["active", "archived"] },
            organizationId: { type: "string", format: "uuid" },
            leadId: { type: "string", format: "uuid", nullable: true },
            taskCount: { type: "integer" },
            createdAt: { type: "string", format: "date-time" },
          },
        },
        CreateProjectRequest: {
          type: "object", required: ["name"],
          properties: { name: { type: "string" }, description: { type: "string" }, leadId: { type: "string" } },
        },
        Task: {
          type: "object", required: ["id", "title", "projectId", "status"],
          properties: {
            id: { type: "string", format: "uuid" },
            title: { type: "string" },
            description: { type: "string", nullable: true },
            status: { type: "string", enum: ["todo", "in_progress", "done"] },
            priority: { type: "string", enum: ["low", "medium", "high", "urgent"] },
            projectId: { type: "string", format: "uuid" },
            assignee: { $ref: "#/components/schemas/User" },
            attachments: { type: "array", items: { $ref: "#/components/schemas/FileAttachment" } },
            dueDate: { type: "string", format: "date", nullable: true },
            createdAt: { type: "string", format: "date-time" },
          },
        },
        TaskList: {
          type: "object", required: ["items"],
          properties: {
            items: { type: "array", items: { $ref: "#/components/schemas/Task" } },
            nextCursor: { type: "string", nullable: true },
            total: { type: "integer" },
          },
        },
        CreateTaskRequest: {
          type: "object", required: ["title"],
          properties: {
            title: { type: "string" },
            description: { type: "string" },
            priority: { type: "string", enum: ["low", "medium", "high", "urgent"] },
            assigneeId: { type: "string" },
            dueDate: { type: "string", format: "date" },
          },
        },
        Comment: {
          type: "object", required: ["id", "body", "taskId"],
          properties: {
            id: { type: "string", format: "uuid" },
            body: { type: "string" },
            taskId: { type: "string", format: "uuid" },
            author: { $ref: "#/components/schemas/User" },
            parentCommentId: { type: "string", format: "uuid", nullable: true },
            createdAt: { type: "string", format: "date-time" },
          },
        },
        CreateCommentRequest: { type: "object", required: ["body"], properties: { body: { type: "string" }, parentCommentId: { type: "string" } } },
        FileAttachment: {
          type: "object", required: ["id", "url"],
          properties: {
            id: { type: "string", format: "uuid" },
            url: { type: "string", description: "S3 bucket URL" },
            filename: { type: "string" },
            sizeBytes: { type: "integer" },
            contentType: { type: "string" },
            uploadedBy: { type: "string", format: "uuid" },
          },
        },
        Subscription: {
          type: "object", required: ["id", "plan", "status"],
          properties: {
            id: { type: "string" },
            plan: { type: "string", enum: ["free", "pro", "enterprise"] },
            status: { type: "string", enum: ["active", "past_due", "canceled"] },
            stripeCustomerId: { type: "string" },
            currentPeriodEnd: { type: "string", format: "date-time" },
          },
        },
        CreateSubscriptionRequest: {
          type: "object", required: ["plan", "paymentMethodId"],
          properties: { plan: { type: "string", enum: ["pro", "enterprise"] }, paymentMethodId: { type: "string" } },
        },
        Invoice: {
          type: "object", required: ["id", "amountCents", "status"],
          properties: {
            id: { type: "string" },
            amountCents: { type: "integer" },
            currency: { type: "string" },
            status: { type: "string", enum: ["paid", "open", "void"] },
            pdfUrl: { type: "string", nullable: true },
            issuedAt: { type: "string", format: "date-time" },
          },
        },
        Notification: {
          type: "object", required: ["id", "type"],
          properties: {
            id: { type: "string" },
            type: { type: "string", enum: ["task_assigned", "comment_added", "mention", "invoice_paid"] },
            read: { type: "boolean" },
            payload: { type: "object" },
            createdAt: { type: "string", format: "date-time" },
          },
        },
        ProjectReport: {
          type: "object",
          properties: {
            projectId: { type: "string" },
            completedTasks: { type: "integer" },
            openTasks: { type: "integer" },
            velocity: { type: "number" },
            burndown: { type: "array", items: { type: "object" } },
          },
        },
        Webhook: {
          type: "object", required: ["id", "url", "events"],
          properties: {
            id: { type: "string" },
            url: { type: "string" },
            events: { type: "array", items: { type: "string" } },
            secret: { type: "string" },
            active: { type: "boolean" },
          },
        },
        CreateWebhookRequest: {
          type: "object", required: ["url", "events"],
          properties: { url: { type: "string" }, events: { type: "array", items: { type: "string" } } },
        },
        SearchResults: {
          type: "object",
          properties: {
            tasks: { type: "array", items: { $ref: "#/components/schemas/Task" } },
            projects: { type: "array", items: { $ref: "#/components/schemas/Project" } },
          },
        },
        ApiError: {
          type: "object", required: ["code", "message"],
          properties: {
            code: { type: "string" },
            message: { type: "string" },
            details: { type: "array", items: { type: "object" } },
          },
        },
        UnusedLegacyModel: {
          type: "object",
          properties: { legacyField: { type: "string" } },
        },
      },
    },
  },
  null,
  2,
)
