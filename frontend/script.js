const API_URL = "http://127.0.0.1:8000";

let currentRole = "";
let editingStudentId = null;
let editingCompanyId = null;
let editingDriveId = null;


/* =========================================================
   BASIC HELPERS
   ========================================================= */

function $(id) {
    return document.getElementById(id);
}


function hideAllSections() {
    [
        "homeSection",
        "loginSection",
        "registerSection",
        "dashboardSection"
    ].forEach(id => {
        const element = $(id);

        if (element) {
            element.classList.add("hidden");
        }
    });
}


function showLogin(role) {
    currentRole = role;

    hideAllSections();

    $("loginSection").classList.remove("hidden");

    const roleNames = {
        student: "Student",
        company: "Company",
        admin: "Placement Officer"
    };

    $("loginTitle").textContent =
        `${roleNames[role] || "User"} Login`;

    $("loginMessage").textContent = "";

    // Remember only the email used for this specific role.
    const savedEmail =
        localStorage.getItem(`last_login_email_${role}`) || "";

    $("loginEmail").value = savedEmail;
    $("loginPassword").value = "";

    // Give each role a separate browser autofill identity.
    $("loginEmail").name = `login-email-${role}`;
    $("loginPassword").name = `login-password-${role}`;
}


function showRegister() {
    hideAllSections();

    $("registerSection").classList.remove("hidden");

    $("registerRole").value =
        currentRole || "student";

    $("registerMessage").textContent = "";
}


function goHome() {
    hideAllSections();

    $("homeSection").classList.remove("hidden");
}


function logout() {
    localStorage.removeItem("access_token");
    localStorage.removeItem("user_id");
    localStorage.removeItem("email");
    localStorage.removeItem("role");

    // Never keep the password visible when changing roles.
    if ($("loginPassword")) {
        $("loginPassword").value = "";
    }

    currentRole = "";

    goHome();
}


/* =========================================================
   API HELPER
   ========================================================= */

async function apiRequest(endpoint, options = {}) {

    const token =
        localStorage.getItem("access_token");

    const headers = {
        "Content-Type": "application/json",
        ...(options.headers || {})
    };

    if (token) {
        headers.Authorization =
            `Bearer ${token}`;
    }

    const response = await fetch(
        API_URL + endpoint,
        {
            ...options,
            headers
        }
    );

    let data = null;

    try {
        data = await response.json();
    } catch (error) {
        data = null;
    }

    if (!response.ok) {

        const detail =
            data?.detail ||
            data?.message ||
            `Request failed (${response.status})`;

        throw new Error(detail);
    }

    return data;
}


/* =========================================================
   REGISTER
   ========================================================= */

async function registerUser(event) {

    event.preventDefault();

    const email =
        $("registerEmail").value.trim();

    const password =
        $("registerPassword").value;

    const role =
        $("registerRole").value;

    const message =
        $("registerMessage");

    message.textContent =
        "Registering...";

    try {

        const data =
            await apiRequest(
                "/register",
                {
                    method: "POST",

                    body: JSON.stringify({
                        email: email,
                        password: password,
                        role: role
                    })
                }
            );

        if (
            data.message ===
            "User registered successfully"
        ) {

            message.textContent =
                "Registration successful!";

            $("registerEmail").value = "";
            $("registerPassword").value = "";

            setTimeout(
                () => showLogin(role),
                700
            );

        } else {

            message.textContent =
                data.message ||
                "Registration failed.";
        }

    } catch (error) {

        console.error(error);

        message.textContent =
            error.message ||
            "Unable to connect to the backend.";
    }
}


/* =========================================================
   LOGIN
   ========================================================= */

async function loginUser(event) {

    event.preventDefault();

    const email =
        $("loginEmail").value.trim();

    const password =
        $("loginPassword").value;

    const role = currentRole;

    const message =
        $("loginMessage");

    message.textContent =
        "Logging in...";

    try {

        const data =
            await apiRequest(
                "/login",
                {
                    method: "POST",

                    body: JSON.stringify({
                        email: email,
                        password: password
                    })
                }
            );

        if (
            data.message !==
            "Login successful"
        ) {

            message.textContent =
                data.message ||
                "Login failed.";

            return;
        }

        localStorage.setItem(
            "access_token",
            data.access_token
        );

        localStorage.setItem(
            "user_id",
            data.user_id
        );

        localStorage.setItem(
            "email",
            data.email
        );

        localStorage.setItem(
            "role",
            data.role
        );

        // Remember the email separately for Student, Company and Admin.
        localStorage.setItem(
            `last_login_email_${role}`,
            email
        );

        await showDashboard(data);

    } catch (error) {

        console.error(error);

        message.textContent =
            error.message ||
            "Unable to connect to the backend.";
    }
}


/* =========================================================
   DASHBOARD
   ========================================================= */

async function showDashboard(user = null) {

    const savedUser = {
        email:
            localStorage.getItem("email"),

        user_id:
            Number(
                localStorage.getItem("user_id")
            ),

        role:
            localStorage.getItem("role")
    };

    user = user || savedUser;

    if (
        !user.role ||
        !localStorage.getItem("access_token")
    ) {

        goHome();

        return;
    }

    hideAllSections();

    $("dashboardSection")
        .classList
        .remove("hidden");

    const roleNames = {
        student: "Student",
        company: "Company",
        admin: "Placement Officer"
    };

    $("welcomeMessage").textContent =
        `Welcome, ${user.email} (${roleNames[user.role] || user.role})`;

    const dashboard =
        $("dashboardContent");


    /* -----------------------------------------------------
       STUDENT DASHBOARD
       ----------------------------------------------------- */

    if (user.role === "student") {

        dashboard.innerHTML = `

            <div class="dashboard-card">

                <h3>Student Dashboard</h3>

                <p>
                    View available placement drives
                    and apply for jobs.
                </p>

            </div>


            <div class="dashboard-card">

                <h3>
                    Available Placement Drives
                </h3>

                <div id="drivesList">
                    Loading placement drives...
                </div>

            </div>


            <div class="dashboard-card">

                <h3>
                    My Applications
                </h3>

                <div id="myApplicationsList">
                    Loading applications...
                </div>

            </div>

        `;

        await loadPlacementDrives();

        await loadMyApplications();

        return;
    }


    /* -----------------------------------------------------
       COMPANY DASHBOARD
       ----------------------------------------------------- */

    if (user.role === "company") {

        dashboard.innerHTML = `

            <div class="dashboard-card">

                <h3>
                    Company Dashboard
                </h3>

                <p>
                    Manage and monitor your placement
                    opportunities and applications.
                </p>

            </div>


            <div class="dashboard-card">

                <h3>
                    Company Profile
                </h3>

                <div id="companyProfile">
                    Loading company profile...
                </div>

            </div>


            <div class="dashboard-card">

                <h3>
                    My Placement Drives
                </h3>

                <div id="companyDrivesList">
                    Loading placement drives...
                </div>

            </div>


            <div class="dashboard-card">

                <h3>
                    Applications Received
                </h3>

                <div id="companyApplicationsList">
                    Loading applications...
                </div>

            </div>

        `;

        await loadCompanyDashboard();

        return;
    }


    /* -----------------------------------------------------
       ADMIN DASHBOARD
       ----------------------------------------------------- */

    if (user.role === "admin") {

        dashboard.innerHTML = `

            <div class="dashboard-card">

                <h3>
                    Placement Officer Dashboard
                </h3>

                <p>
                    Manage students, companies,
                    placement drives and applications.
                </p>

            </div>


            <div class="dashboard-card">

                <h3>
                    Student Management
                </h3>

                <button
                    type="button"
                    onclick="showStudentForm()"
                >
                    Add Student
                </button>

                <div id="studentForm"></div>

                <div id="studentsList">
                    Loading students...
                </div>

            </div>


            <div class="dashboard-card">

                <h3>
                    Company Management
                </h3>

                <button
                    type="button"
                    onclick="showCompanyForm()"
                >
                    Add Company
                </button>

                <div id="companyForm"></div>

                <div id="companiesList">
                    Loading companies...
                </div>

            </div>


            <div class="dashboard-card">

                <h3>
                    Placement Drive Management
                </h3>

                <button
                    type="button"
                    onclick="showDriveForm()"
                >
                    Add Placement Drive
                </button>

                <div id="driveForm"></div>

                <div id="adminDrivesList">
                    Loading placement drives...
                </div>

            </div>


            <div class="dashboard-card">

                <h3>
                    Application Management
                </h3>

                <div id="adminApplicationsList">
                    Loading applications...
                </div>

            </div>

        `;


        await Promise.all([
            loadStudents(),
            loadCompanies(),
            loadAdminDrives(),
            loadAdminApplications()
        ]);
    }
}


/* =========================================================
   COMPANY - DASHBOARD
   ========================================================= */

async function loadCompanyDashboard() {
    try {
        const driveData = await apiRequest("/company/placement-drives");
        const applicationData = await apiRequest("/company/applications");
        const company = driveData.company;

        $("companyProfile").innerHTML = `
            <p><strong>Name:</strong> ${escapeHtml(company?.name || "-")}</p>
            <p><strong>Email:</strong> ${escapeHtml(company?.email || "-")}</p>
            <p><strong>Phone:</strong> ${escapeHtml(company?.phone || "-")}</p>
            <p><strong>Location:</strong> ${escapeHtml(company?.location || "-")}</p>
        `;

        $("companyDrivesList").innerHTML = `
            <button type="button" onclick="showCompanyDriveForm()">Create Placement Drive</button>
            <div id="companyDriveForm"></div>
            <div id="companyDriveCards"></div>
        `;

        renderCompanyDrives(driveData.drives || []);
        renderCompanyApplications(applicationData.applications || []);
    } catch (error) {
        const html = `<p class="error-message">${escapeHtml(error.message || "Unable to load company dashboard.")}</p>`;
        if ($("companyProfile")) $("companyProfile").innerHTML = html;
        if ($("companyDrivesList")) $("companyDrivesList").innerHTML = html;
        if ($("companyApplicationsList")) $("companyApplicationsList").innerHTML = html;
    }
}

function renderCompanyDrives(drives) {
    const container = $("companyDriveCards");
    if (!container) return;
    if (!drives.length) {
        container.innerHTML = `<p>No placement drives found. Create your first job above.</p>`;
        return;
    }
    container.innerHTML = drives.map(drive => `
        <div class="dashboard-card">
            <h4>${escapeHtml(drive.job_role)}</h4>
            <p><strong>Package:</strong> ${escapeHtml(drive.package || "Not specified")}</p>
            <p><strong>Location:</strong> ${escapeHtml(drive.location || "Not specified")}</p>
            <p><strong>Branch:</strong> ${escapeHtml(drive.required_branch || "Any")}</p>
            <p><strong>Required Skills:</strong> ${escapeHtml(drive.required_skills || "Any")}</p>
            <p><strong>Minimum Skill Progress:</strong> ${escapeHtml(drive.min_skill_progress || "Any")}</p>
            <p><strong>Minimum CGPA:</strong> ${escapeHtml(drive.min_cgpa || "Any")}</p>
            <p><strong>Maximum Backlogs:</strong> ${drive.max_backlogs ?? "Any"}</p>
            <button type="button" onclick="findMatchingStudents(${drive.id})">Find Matching Students</button>
            <div id="matches-${drive.id}"></div>
        </div>
    `).join("");
}

function showCompanyDriveForm() {
    const box = $("companyDriveForm");
    box.innerHTML = `
        <div class="dashboard-card">
            <h4>Create Placement Drive</h4>
            <form onsubmit="createCompanyDrive(event)">
                <input id="companyJobRole" placeholder="Job Role (e.g. Python Developer)" required>
                <input id="companyPackage" placeholder="Package (e.g. 6 LPA)">
                <input id="companyLocation" placeholder="Location">
                <input id="companyBranch" placeholder="Required Branch / Course (e.g. CSE)">
                <input id="companySkills" placeholder="Required Skills (e.g. Python, SQL)">
                <input id="companySkillProgress" type="number" min="0" max="100" placeholder="Minimum Skill Progress % (e.g. 70)">
                <input id="companyMinCgpa" type="number" min="0" step="0.01" placeholder="Minimum CGPA (e.g. 7.0)">
                <input id="companyMaxBacklogs" type="number" min="0" placeholder="Maximum Backlogs (e.g. 2)">
                <input id="companyEligibility" placeholder="Additional Eligibility (optional)">
                <button type="submit">Save Placement Drive</button>
                <button type="button" class="secondary" onclick="$("companyDriveForm").innerHTML=''">Cancel</button>
                <p id="companyDriveMessage"></p>
            </form>
            <p><small>For student skills, students should enter values like: Python:85, SQL:70.</small></p>
        </div>
    `;
}

async function createCompanyDrive(event) {
    event.preventDefault();
    const message = $("companyDriveMessage");
    message.textContent = "Saving placement drive...";
    const payload = {
        job_role: $("companyJobRole").value.trim(),
        package: $("companyPackage").value.trim() || null,
        location: $("companyLocation").value.trim() || null,
        required_branch: $("companyBranch").value.trim() || null,
        required_skills: $("companySkills").value.trim() || null,
        min_skill_progress: $("companySkillProgress").value.trim() || null,
        min_cgpa: $("companyMinCgpa").value.trim() || null,
        max_backlogs: $("companyMaxBacklogs").value === "" ? null : Number($("companyMaxBacklogs").value),
        eligibility: $("companyEligibility").value.trim() || null
    };
    try {
        const data = await apiRequest("/company/placement-drives", { method: "POST", body: JSON.stringify(payload) });
        message.textContent = data.message || "Placement drive created successfully.";
        $("companyDriveForm").innerHTML = "";
        await loadCompanyDashboard();
    } catch (error) {
        message.textContent = error.message || "Unable to create placement drive.";
    }
}

async function findMatchingStudents(driveId) {
    const container = $(`matches-${driveId}`);
    container.innerHTML = "Finding matching students...";
    try {
        const data = await apiRequest(`/company/placement-drives/${driveId}/matching-students`);
        if (!data.students.length) {
            container.innerHTML = `<p>No students currently match these requirements.</p>`;
            return;
        }
        container.innerHTML = `<h5>Matching Students (${data.students.length})</h5>` + data.students.map(student => `
            <div class="dashboard-card">
                <h4>${escapeHtml(student.name)}</h4>
                <p><strong>Course:</strong> ${escapeHtml(student.course || "-")}</p>
                <p><strong>CGPA:</strong> ${escapeHtml(student.cgpa || "-")}</p>
                <p><strong>Backlogs:</strong> ${student.backlogs ?? 0}</p>
                <p><strong>Skills:</strong> ${escapeHtml(student.technical_skills || "-")}</p>
                <p><strong>Application:</strong> ${student.applied ? escapeHtml(student.application_status || "Applied") : "Not applied yet"}</p>
                <details>
                    <summary>View Student Details & Contact</summary>
                    <p><strong>Email:</strong> ${escapeHtml(student.email || "-")}</p>
                    <p><strong>Phone:</strong> ${escapeHtml(student.phone || "-")}</p>
                    <p><strong>Roll Number:</strong> ${escapeHtml(student.roll_no || "-")}</p>
                    <p><strong>10th:</strong> ${escapeHtml(student.tenth_gpa || "-")}</p>
                    <p><strong>Intermediate:</strong> ${escapeHtml(student.intermediate_percentage || "-")}</p>
                </details>
            </div>
        `).join("");
    } catch (error) {
        container.innerHTML = `<p class="error-message">${escapeHtml(error.message)}</p>`;
    }
}

function renderCompanyApplications(applications) {
    const container = $("companyApplicationsList");
    if (!applications.length) {
        container.innerHTML = "No applications received yet.";
        return;
    }
    container.innerHTML = applications.map(application => `
        <div class="dashboard-card">
            <h4>${escapeHtml(application.full_name || "Student")}</h4>
            <p><strong>Job Role:</strong> ${escapeHtml(application.job_role || "-")}</p>
            <p><strong>Email:</strong> ${escapeHtml(application.email || "-")}</p>
            <p><strong>Phone:</strong> ${escapeHtml(application.phone || "-")}</p>
            <p><strong>Status:</strong> ${escapeHtml(application.status || "Applied")}</p>
            <select id="company-status-${application.id}">${statusOptions(application.status)}</select>
            <button type="button" onclick="updateCompanyApplicationStatus(${application.id})">Update Status</button>
        </div>
    `).join("");
}

async function updateCompanyApplicationStatus(applicationId) {
    const select = $(`company-status-${applicationId}`);
    try {
        const data = await apiRequest(`/company/applications/${applicationId}/status`, { method: "PATCH", body: JSON.stringify({status: select.value}) });
        alert(data.message || "Application status updated successfully.");
        await loadCompanyDashboard();
    } catch (error) {
        alert(error.message || "Unable to update application status.");
    }
}


/* =========================================================
   STUDENT - PLACEMENT DRIVES
   ========================================================= */

async function loadPlacementDrives() {

    const container =
        $("drivesList");

    try {

        const drives =
            await apiRequest(
                "/placement-drives"
            );

        if (!drives.length) {

            container.innerHTML =
                "No placement drives available.";

            return;
        }

        container.innerHTML =
            drives.map(drive => `

                <div class="dashboard-card">

                    <h4>
                        ${escapeHtml(
                            drive.company_name
                        )}
                    </h4>

                    <p>
                        <strong>Role:</strong>
                        ${escapeHtml(
                            drive.job_role
                        )}
                    </p>

                    <p>
                        <strong>Package:</strong>
                        ${escapeHtml(
                            drive.package ||
                            "Not specified"
                        )}
                    </p>

                    <p>
                        <strong>Location:</strong>
                        ${escapeHtml(
                            drive.location ||
                            "Not specified"
                        )}
                    </p>

                    <p>
                        <strong>Eligibility:</strong>
                        ${escapeHtml(
                            drive.eligibility ||
                            "Not specified"
                        )}
                    </p>

                    <button
                        type="button"
                        onclick="applyForDrive(${drive.id})"
                    >
                        Apply
                    </button>

                </div>

            `).join("");

    } catch (error) {

        console.error(error);

        container.innerHTML =
            `<p class="error-message">
                ${escapeHtml(error.message)}
            </p>`;
    }
}


/* =========================================================
   STUDENT - MY APPLICATIONS
   ========================================================= */

async function loadMyApplications() {

    const container =
        $("myApplicationsList");

    try {

        const applications =
            await apiRequest(
                "/students/me/applications"
            );

        if (!applications.length) {

            container.innerHTML =
                "You have not applied for any placement drive yet.";

            return;
        }

        container.innerHTML =
            applications.map(
                application => `

                <div class="dashboard-card">

                    <h4>
                        ${escapeHtml(application.company_name || "Company")}
                    </h4>

                    <p>
                        <strong>Role:</strong>
                        ${escapeHtml(application.job_role || "-")}
                    </p>

                    <p>
                        <strong>Package:</strong>
                        ${escapeHtml(application.package || "Not specified")}
                    </p>

                    <p>
                        <strong>Location:</strong>
                        ${escapeHtml(application.location || "Not specified")}
                    </p>

                    <p>
                        <strong>Status:</strong>
                        ${escapeHtml(application.status || "Applied")}
                    </p>

                </div>

            `
            ).join("");

    } catch (error) {

        console.error(error);

        container.innerHTML =
            `<p class="error-message">
                ${escapeHtml(error.message)}
            </p>`;
    }
}


/* =========================================================
   STUDENT - APPLY
   ========================================================= */

async function applyForDrive(driveId) {

    try {

        const drive =
            await apiRequest(
                `/placement-drives/${driveId}`
            );

        let student = null;

        try {
            student =
                await apiRequest("/students/me");
        } catch (profileError) {
            // A newly registered student may not have a profile yet.
            // In that case the application form starts blank and creates it on submit.
            if (!String(profileError.message).toLowerCase().includes("student profile not found")) {
                throw profileError;
            }
        }

        showApplicationForm(drive, student);

    } catch (error) {

        console.error(error);

        showMessageBox(
            error.message ||
            "Unable to open the application form."
        );
    }
}


function showApplicationForm(drive, student = null) {

    const existing = $("applicationFormContainer");

    if (existing) {
        existing.remove();
    }

    const container = document.createElement("div");
    container.id = "applicationFormContainer";
    container.className = "dashboard-card";

    const yearValue = student?.year ? String(student.year) : "";

    container.innerHTML = `

        <h3>Apply for ${escapeHtml(drive.company_name)}</h3>

        <p>
            <strong>Role:</strong> ${escapeHtml(drive.job_role)}
        </p>

        <p>
            <strong>Package:</strong> ${escapeHtml(drive.package || "Not specified")}
        </p>

        <p>
            <strong>Location:</strong> ${escapeHtml(drive.location || "Not specified")}
        </p>

        <p>
            <strong>Eligibility:</strong> ${escapeHtml(drive.eligibility || "Not specified")}
        </p>

        <h4>Student Details</h4>

        <form id="placementApplicationForm" onsubmit="submitApplication(event, ${drive.id})">

            <label>Full Name</label>
            <input type="text" id="applicationFullName" value="${escapeAttribute(student?.name || "")}" required>

            <label>Email</label>
            <input type="email" id="applicationEmail" value="${escapeAttribute(student?.email || localStorage.getItem("email") || "")}" required>

            <label>Phone Number</label>
            <input type="tel" id="applicationPhone" value="${escapeAttribute(student?.phone || "")}" required>

            <label>College Roll Number</label>
            <input type="text" id="applicationRollNo" value="${escapeAttribute(student?.roll_no || "")}" required>

            <label>Course / Branch</label>
            <input type="text" id="applicationCourse" value="${escapeAttribute(student?.course || "")}" placeholder="B.Tech - CSE" required>

            <label>Current Year</label>
            <select id="applicationCurrentYear" required>
                <option value="">Select current year</option>
                <option value="1" ${yearValue === "1" ? "selected" : ""}>1st Year</option>
                <option value="2" ${yearValue === "2" ? "selected" : ""}>2nd Year</option>
                <option value="3" ${yearValue === "3" ? "selected" : ""}>3rd Year</option>
                <option value="4" ${yearValue === "4" ? "selected" : ""}>4th Year</option>
            </select>

            <label>CGPA / Percentage</label>
            <input type="text" id="applicationCgpa" placeholder="8.29" required>

            <label>10th Percentage / GPA</label>
            <input type="text" id="applicationTenthGpa" placeholder="8.05 GPA" required>

            <label>Intermediate Percentage</label>
            <input type="text" id="applicationIntermediate" placeholder="88.8%" required>

            <label>Backlogs</label>
            <input type="number" id="applicationBacklogs" min="0" value="0" required>

            <label>Technical Skills</label>
            <input type="text" id="applicationSkills" placeholder="Python, SQL, PostgreSQL" required>

            <label>Skill Progress</label>
            <input type="text" id="applicationSkillProgress" placeholder="Python:85, SQL:70" required>

            <button type="submit">Submit Application</button>
            <button type="button" class="secondary" onclick="closeApplicationForm()">Cancel</button>

            <p id="applicationFormMessage"></p>

        </form>
    `;

    $("dashboardContent").prepend(container);
    container.scrollIntoView({ behavior: "smooth", block: "start" });
}


function closeApplicationForm() {
    const form = $("applicationFormContainer");
    if (form) {
        form.remove();
    }
}


async function submitApplication(event, driveId) {

    event.preventDefault();

    const message = $("applicationFormMessage");
    message.textContent = "Submitting application...";

    const payload = {
        drive_id: driveId,
        full_name: $("applicationFullName").value.trim(),
        email: $("applicationEmail").value.trim(),
        phone: $("applicationPhone").value.trim(),
        roll_no: $("applicationRollNo").value.trim(),
        course: $("applicationCourse").value.trim(),
        current_year: $("applicationCurrentYear").value,
        cgpa: $("applicationCgpa").value.trim(),
        tenth_gpa: $("applicationTenthGpa").value.trim(),
        intermediate_percentage: $("applicationIntermediate").value.trim(),
        backlogs: Number($("applicationBacklogs").value),
        technical_skills: $("applicationSkills").value.trim(),
        skill_progress: $("applicationSkillProgress").value.trim()
    };

    try {

        const data =
            await apiRequest(
                "/applications",
                {
                    method: "POST",
                    body: JSON.stringify(payload)
                }
            );

        message.textContent =
            data.message || "Application submitted successfully.";

        await loadMyApplications();

        setTimeout(closeApplicationForm, 900);

    } catch (error) {

        console.error(error);

        message.textContent =
            error.message ||
            "Unable to submit the application.";
    }
}


function showMessageBox(message) {
    alert(message);
}


function escapeAttribute(value) {
    return escapeHtml(String(value ?? ""))
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");
}


/* =========================================================
   ADMIN - STUDENTS
   ========================================================= */

async function loadStudents() {

    const container =
        $("studentsList");

    try {

        const students =
            await apiRequest(
                "/students"
            );

        if (!students.length) {

            container.innerHTML =
                "No students found.";

            return;
        }

        container.innerHTML =
            students.map(
                student => `

                <div class="dashboard-card">

                    <h4>
                        ${escapeHtml(
                            student.name
                        )}
                    </h4>

                    <p>
                        <strong>Email:</strong>
                        ${escapeHtml(
                            student.email
                        )}
                    </p>

                    <p>
                        <strong>Phone:</strong>
                        ${escapeHtml(
                            student.phone || "-"
                        )}
                    </p>

                    <p>
                        <strong>Roll No:</strong>
                        ${escapeHtml(
                            student.roll_no
                        )}
                    </p>

                    <p>
                        <strong>Course:</strong>
                        ${escapeHtml(
                            student.course || "-"
                        )}
                    </p>

                    <p>
                        <strong>Year:</strong>
                        ${student.year ?? "-"}
                    </p>

                    <button
                        type="button"
                        onclick='editStudent(${JSON.stringify(student)})'
                    >
                        Edit
                    </button>

                    <button
                        type="button"
                        class="secondary"
                        onclick="deleteStudent(${student.id})"
                    >
                        Delete
                    </button>

                </div>

            `
            ).join("");

    } catch (error) {

        console.error(error);

        container.innerHTML =
            `<p class="error-message">
                ${escapeHtml(error.message)}
            </p>`;
    }
}


function showStudentForm(student = null) {

    editingStudentId =
        student
            ? student.id
            : null;

    $("studentForm").innerHTML = `

        <form onsubmit="saveStudent(event)">

            <h4>
                ${student
                    ? "Edit Student"
                    : "Add Student"}
            </h4>

            <input
                id="studentName"
                placeholder="Name"
                value="${escapeAttribute(
                    student?.name || ""
                )}"
                required
            >

            <input
                id="studentEmail"
                type="email"
                placeholder="Email"
                value="${escapeAttribute(
                    student?.email || ""
                )}"
                required
            >

            <input
                id="studentPhone"
                placeholder="Phone"
                value="${escapeAttribute(
                    student?.phone || ""
                )}"
            >

            <input
                id="studentRollNo"
                placeholder="Roll Number"
                value="${escapeAttribute(
                    student?.roll_no || ""
                )}"
                required
            >

            <input
                id="studentCourse"
                placeholder="Course"
                value="${escapeAttribute(
                    student?.course || ""
                )}"
            >

            <input
                id="studentYear"
                type="number"
                placeholder="Year"
                value="${student?.year ?? ""}"
            >

            <button type="submit">
                ${student
                    ? "Update"
                    : "Save"}
            </button>

            <button
                type="button"
                class="secondary"
                onclick="cancelStudentForm()"
            >
                Cancel
            </button>

        </form>

    `;
}


function editStudent(student) {
    showStudentForm(student);
}


function cancelStudentForm() {

    editingStudentId = null;

    $("studentForm").innerHTML = "";
}


async function saveStudent(event) {

    event.preventDefault();

    const student = {

        name:
            $("studentName")
                .value
                .trim(),

        email:
            $("studentEmail")
                .value
                .trim(),

        phone:
            $("studentPhone")
                .value
                .trim() || null,

        roll_no:
            $("studentRollNo")
                .value
                .trim(),

        course:
            $("studentCourse")
                .value
                .trim() || null,

        year:
            $("studentYear")
                .value
                ? Number(
                    $("studentYear").value
                )
                : null
    };

    try {

        const endpoint =
            editingStudentId
                ? `/students/${editingStudentId}`
                : "/students";

        const method =
            editingStudentId
                ? "PUT"
                : "POST";

        const data =
            await apiRequest(
                endpoint,
                {
                    method: method,

                    body:
                        JSON.stringify(student)
                }
            );

        alert(
            data.message ||
            "Student saved successfully."
        );

        cancelStudentForm();

        await loadStudents();

    } catch (error) {

        console.error(error);

        alert(
            error.message ||
            "Unable to save student."
        );
    }
}


async function deleteStudent(studentId) {

    if (
        !confirm(
            "Are you sure you want to delete this student?"
        )
    ) {
        return;
    }

    try {

        const data =
            await apiRequest(
                `/students/${studentId}`,
                {
                    method: "DELETE"
                }
            );

        alert(
            data.message ||
            "Student deleted successfully."
        );

        await loadStudents();

    } catch (error) {

        console.error(error);

        alert(
            error.message ||
            "Unable to delete student."
        );
    }
}


/* =========================================================
   ADMIN - COMPANIES
   ========================================================= */

async function loadCompanies() {

    const container =
        $("companiesList");

    try {

        const companies =
            await apiRequest(
                "/companies"
            );

        if (!companies.length) {

            container.innerHTML =
                "No companies found.";

            return;
        }

        container.innerHTML =
            companies.map(
                company => `

                <div class="dashboard-card">

                    <h4>
                        ${escapeHtml(
                            company.name
                        )}
                    </h4>

                    <p>
                        <strong>Email:</strong>
                        ${escapeHtml(
                            company.email
                        )}
                    </p>

                    <p>
                        <strong>Phone:</strong>
                        ${escapeHtml(
                            company.phone || "-"
                        )}
                    </p>

                    <p>
                        <strong>Location:</strong>
                        ${escapeHtml(
                            company.location || "-"
                        )}
                    </p>

                    <button
                        type="button"
                        onclick='editCompany(${JSON.stringify(company)})'
                    >
                        Edit
                    </button>

                    <button
                        type="button"
                        class="secondary"
                        onclick="deleteCompany(${company.id})"
                    >
                        Delete
                    </button>

                </div>

            `
            ).join("");

    } catch (error) {

        console.error(error);

        container.innerHTML =
            `<p class="error-message">
                ${escapeHtml(error.message)}
            </p>`;
    }
}


function showCompanyForm(company = null) {

    editingCompanyId =
        company
            ? company.id
            : null;

    $("companyForm").innerHTML = `

        <form onsubmit="saveCompany(event)">

            <h4>
                ${company
                    ? "Edit Company"
                    : "Add Company"}
            </h4>

            <input
                id="companyName"
                placeholder="Company Name"
                value="${escapeAttribute(
                    company?.name || ""
                )}"
                required
            >

            <input
                id="companyEmail"
                type="email"
                placeholder="Email"
                value="${escapeAttribute(
                    company?.email || ""
                )}"
                required
            >

            <input
                id="companyPhone"
                placeholder="Phone"
                value="${escapeAttribute(
                    company?.phone || ""
                )}"
            >

            <input
                id="companyLocation"
                placeholder="Location"
                value="${escapeAttribute(
                    company?.location || ""
                )}"
            >

            <button type="submit">
                ${company
                    ? "Update"
                    : "Save"}
            </button>

            <button
                type="button"
                class="secondary"
                onclick="cancelCompanyForm()"
            >
                Cancel
            </button>

        </form>

    `;
}


function editCompany(company) {
    showCompanyForm(company);
}


function cancelCompanyForm() {

    editingCompanyId = null;

    $("companyForm").innerHTML = "";
}


async function saveCompany(event) {

    event.preventDefault();

    const company = {

        name:
            $("companyName")
                .value
                .trim(),

        email:
            $("companyEmail")
                .value
                .trim(),

        phone:
            $("companyPhone")
                .value
                .trim() || null,

        location:
            $("companyLocation")
                .value
                .trim() || null
    };

    try {

        const endpoint =
            editingCompanyId
                ? `/companies/${editingCompanyId}`
                : "/companies";

        const method =
            editingCompanyId
                ? "PUT"
                : "POST";

        const data =
            await apiRequest(
                endpoint,
                {
                    method: method,

                    body:
                        JSON.stringify(company)
                }
            );

        alert(
            data.message ||
            "Company saved successfully."
        );

        cancelCompanyForm();

        await loadCompanies();

    } catch (error) {

        console.error(error);

        alert(
            error.message ||
            "Unable to save company."
        );
    }
}


async function deleteCompany(companyId) {

    if (
        !confirm(
            "Are you sure you want to delete this company?"
        )
    ) {
        return;
    }

    try {

        const data =
            await apiRequest(
                `/companies/${companyId}`,
                {
                    method: "DELETE"
                }
            );

        alert(
            data.message ||
            "Company deleted successfully."
        );

        await loadCompanies();

    } catch (error) {

        console.error(error);

        alert(
            error.message ||
            "Unable to delete company."
        );
    }
}


/* =========================================================
   ADMIN - PLACEMENT DRIVES
   ========================================================= */

async function loadAdminDrives() {

    const container =
        $("adminDrivesList");

    try {

        const drives =
            await apiRequest(
                "/placement-drives"
            );

        if (!drives.length) {

            container.innerHTML =
                "No placement drives found.";

            return;
        }

        container.innerHTML =
            drives.map(
                drive => `

                <div class="dashboard-card">

                    <h4>
                        ${escapeHtml(
                            drive.company_name
                        )}
                        -
                        ${escapeHtml(
                            drive.job_role
                        )}
                    </h4>

                    <p>
                        <strong>Package:</strong>
                        ${escapeHtml(
                            drive.package || "-"
                        )}
                    </p>

                    <p>
                        <strong>Location:</strong>
                        ${escapeHtml(
                            drive.location || "-"
                        )}
                    </p>

                    <p>
                        <strong>Eligibility:</strong>
                        ${escapeHtml(
                            drive.eligibility || "-"
                        )}
                    </p>

                    <button
                        type="button"
                        onclick='editDrive(${JSON.stringify(drive)})'
                    >
                        Edit
                    </button>

                    <button
                        type="button"
                        class="secondary"
                        onclick="deleteDrive(${drive.id})"
                    >
                        Delete
                    </button>

                </div>

            `
            ).join("");

    } catch (error) {

        console.error(error);

        container.innerHTML =
            `<p class="error-message">
                ${escapeHtml(error.message)}
            </p>`;
    }
}


function showDriveForm(drive = null) {

    editingDriveId =
        drive
            ? drive.id
            : null;

    $("driveForm").innerHTML = `

        <form onsubmit="saveDrive(event)">

            <h4>
                ${drive
                    ? "Edit Placement Drive"
                    : "Add Placement Drive"}
            </h4>

            <input
                id="driveCompanyName"
                placeholder="Company Name"
                value="${escapeAttribute(
                    drive?.company_name || ""
                )}"
                required
            >

            <input
                id="driveJobRole"
                placeholder="Job Role"
                value="${escapeAttribute(
                    drive?.job_role || ""
                )}"
                required
            >

            <input
                id="drivePackage"
                placeholder="Package"
                value="${escapeAttribute(
                    drive?.package || ""
                )}"
            >

            <input
                id="driveLocation"
                placeholder="Location"
                value="${escapeAttribute(
                    drive?.location || ""
                )}"
            >

            <input
                id="driveEligibility"
                placeholder="Eligibility"
                value="${escapeAttribute(
                    drive?.eligibility || ""
                )}"
            >

            <button type="submit">
                ${drive
                    ? "Update"
                    : "Save"}
            </button>

            <button
                type="button"
                class="secondary"
                onclick="cancelDriveForm()"
            >
                Cancel
            </button>

        </form>

    `;
}


function editDrive(drive) {
    showDriveForm(drive);
}


function cancelDriveForm() {

    editingDriveId = null;

    $("driveForm").innerHTML = "";
}


async function saveDrive(event) {

    event.preventDefault();

    const drive = {

        company_name:
            $("driveCompanyName")
                .value
                .trim(),

        job_role:
            $("driveJobRole")
                .value
                .trim(),

        package:
            $("drivePackage")
                .value
                .trim() || null,

        location:
            $("driveLocation")
                .value
                .trim() || null,

        eligibility:
            $("driveEligibility")
                .value
                .trim() || null
    };

    try {

        const endpoint =
            editingDriveId
                ? `/placement-drives/${editingDriveId}`
                : "/placement-drives";

        const method =
            editingDriveId
                ? "PUT"
                : "POST";

        const data =
            await apiRequest(
                endpoint,
                {
                    method: method,

                    body:
                        JSON.stringify(drive)
                }
            );

        alert(
            data.message ||
            "Placement drive saved successfully."
        );

        cancelDriveForm();

        await loadAdminDrives();

    } catch (error) {

        console.error(error);

        alert(
            error.message ||
            "Unable to save placement drive."
        );
    }
}


async function deleteDrive(driveId) {

    if (
        !confirm(
            "Are you sure you want to delete this placement drive?"
        )
    ) {
        return;
    }

    try {

        const data =
            await apiRequest(
                `/placement-drives/${driveId}`,
                {
                    method: "DELETE"
                }
            );

        alert(
            data.message ||
            "Placement drive deleted successfully."
        );

        await loadAdminDrives();

    } catch (error) {

        console.error(error);

        alert(
            error.message ||
            "Unable to delete placement drive."
        );
    }
}
/* =========================================================
   ADMIN - APPLICATIONS
   ========================================================= */

async function loadAdminApplications() {

    const container =
        $("adminApplicationsList");

    try {

        const applications =
            await apiRequest(
                "/applications"
            );

        if (!applications.length) {

            container.innerHTML =
                "No applications found.";

            return;
        }

        container.innerHTML =
            applications.map(
                application => `

                <div class="dashboard-card">

                    <h4>
                        ${escapeHtml(application.full_name || "Student")}
                    </h4>

                    <p>
                        <strong>Email:</strong>
                        ${escapeHtml(application.email || "-")}
                    </p>

                    <p>
                        <strong>Phone:</strong>
                        ${escapeHtml(application.phone || "-")}
                    </p>

                    <p>
                        <strong>Roll No:</strong>
                        ${escapeHtml(application.roll_no || "-")}
                    </p>

                    <p>
                        <strong>Course:</strong>
                        ${escapeHtml(application.course || "-")}
                    </p>

                    <p>
                        <strong>Year:</strong>
                        ${escapeHtml(application.current_year || "-")}
                    </p>

                    <p>
                        <strong>CGPA / Percentage:</strong>
                        ${escapeHtml(application.cgpa || "-")}
                    </p>

                    <p>
                        <strong>Backlogs:</strong>
                        ${application.backlogs ?? 0}
                    </p>

                    <p>
                        <strong>Technical Skills:</strong>
                        ${escapeHtml(application.technical_skills || "-")}
                    </p>

                    <hr>

                    <p>
                        <strong>Company:</strong>
                        ${escapeHtml(application.company_name || "-")}
                    </p>

                    <p>
                        <strong>Job Role:</strong>
                        ${escapeHtml(application.job_role || "-")}
                    </p>

                    <p>
                        <strong>Package:</strong>
                        ${escapeHtml(application.package || "Not specified")}
                    </p>

                    <p>
                        <strong>Location:</strong>
                        ${escapeHtml(application.location || "Not specified")}
                    </p>

                    <p>
                        <strong>Current Status:</strong>
                        ${escapeHtml(application.status)}
                    </p>

                    <select
                        id="status-${application.id}"
                    >
                        ${statusOptions(application.status)}
                    </select>

                    <button
                        type="button"
                        onclick="updateApplicationStatus(${application.id})"
                    >
                        Update Status
                    </button>

                </div>

            `
            ).join("");

    } catch (error) {

        console.error(error);

        container.innerHTML =
            `<p class="error-message">
                ${escapeHtml(error.message)}
            </p>`;
    }
}


function statusOptions(currentStatus) {

    const statuses = [
        "Applied",
        "Shortlisted",
        "Selected",
        "Rejected"
    ];

    return statuses
        .map(
            status => `
                <option
                    value="${escapeAttribute(status)}"
                    ${
                        status === currentStatus
                            ? "selected"
                            : ""
                    }
                >
                    ${status}
                </option>
            `
        )
        .join("");
}


async function updateApplicationStatus(
    applicationId
) {

    const select =
        $(`status-${applicationId}`);

    if (!select) {
        return;
    }

    try {

        const data =
            await apiRequest(
                `/applications/${applicationId}/status`,
                {
                    method: "PATCH",

                    body: JSON.stringify({
                        status: select.value
                    })
                }
            );

        alert(
            data.message ||
            "Application status updated successfully."
        );

        await loadAdminApplications();

    } catch (error) {

        console.error(error);

        alert(
            error.message ||
            "Unable to update application status."
        );
    }
}


/* =========================================================
   SECURITY / HTML ESCAPING
   ========================================================= */

function escapeHtml(value) {

    return String(value ?? "")
        .replaceAll(
            "&",
            "&amp;"
        )
        .replaceAll(
            "<",
            "&lt;"
        )
        .replaceAll(
            ">",
            "&gt;"
        )
        .replaceAll(
            '"',
            "&quot;"
        )
        .replaceAll(
            "'",
            "&#039;"
        );
}


function escapeAttribute(value) {

    return escapeHtml(value);
}


/* =========================================================
   PAGE LOAD
   ========================================================= */

window.addEventListener(
    "DOMContentLoaded",
    async () => {

        const token =
            localStorage.getItem(
                "access_token"
            );

        const role =
            localStorage.getItem(
                "role"
            );

        if (token && role) {

            try {

                await showDashboard();

            } catch (error) {

                console.error(error);

                logout();
            }

        } else {

            goHome();
        }
    }
);