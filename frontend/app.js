/* =========================================================
   VIRTUAL TRAINER
   AI FITNESS ENGINE
   ========================================================= */


/* =========================================================
   DOM
   ========================================================= */

const video = document.getElementById("camera");
const canvas = document.getElementById("poseCanvas");
const ctx = canvas.getContext("2d");

const cameraBtn = document.getElementById("cameraBtn");
const startBtn = document.getElementById("startBtn");
const pauseBtn = document.getElementById("pauseBtn");
const finishBtn = document.getElementById("finishBtn");

const voiceBtn = document.getElementById("voiceBtn");
const voiceStatus = document.getElementById("voiceStatus");

const exerciseSelect =
    document.getElementById("exerciseSelect");

const durationSelect =
    document.getElementById("durationSelect");

const targetReps =
    document.getElementById("targetReps");

const targetSets =
    document.getElementById("targetSets");

const repCount =
    document.getElementById("repCount");

const repState =
    document.getElementById("repState");

const timerElement =
    document.getElementById("timer");

const timerProgress =
    document.getElementById("timerProgress");

const formValue =
    document.getElementById("formValue");

const angleValue =
    document.getElementById("angleValue");

const coachTitle =
    document.getElementById("coachTitle");

const coachMessage =
    document.getElementById("coachMessage");

const cameraStatus =
    document.getElementById("cameraStatus");

const exerciseTitle =
    document.getElementById("exerciseTitle");

const exerciseDescription =
    document.getElementById("exerciseDescription");

const exerciseDifficulty =
    document.getElementById("exerciseDifficulty");

const exerciseList =
    document.getElementById("exerciseList");

const summaryModal =
    document.getElementById("summaryModal");

const summaryExercise =
    document.getElementById("summaryExercise");

const summaryReps =
    document.getElementById("summaryReps");

const summaryTime =
    document.getElementById("summaryTime");

const closeSummary =
    document.getElementById("closeSummary");

const summaryDone =
    document.getElementById("summaryDone");


/* =========================================================
   EXERCISE DATABASE
   ========================================================= */

const exercises = {

    bicep_curl: {
        name: "Bicep Curls",
        difficulty: "Beginner",
        description:
            "Keep your elbows close to your body and curl your hands toward your shoulders.",
        timer: 45,
        calories: 7
    },

    crunches: {
        name: "Crunches",
        difficulty: "Beginner",
        description:
            "Lie down, engage your core and raise your upper body toward your knees.",
        timer: 45,
        calories: 6
    },

    lunges: {
        name: "Lunges",
        difficulty: "Beginner",
        description:
            "Step forward and lower your body while keeping your front knee controlled.",
        timer: 45,
        calories: 8
    },

    march_up: {
        name: "March Up",
        difficulty: "Beginner",
        description:
            "Stand tall and alternate raising your knees toward your waist.",
        timer: 45,
        calories: 5
    },

    pushups: {
        name: "Push-ups",
        difficulty: "Intermediate",
        description:
            "Keep your body straight and lower your chest toward the floor.",
        timer: 45,
        calories: 10
    },

    flutter_kicks: {
        name: "Flutter Kicks",
        difficulty: "Intermediate",
        description:
            "Keep your legs extended and alternate small controlled kicks.",
        timer: 45,
        calories: 8
    },

    elbow_plank: {
        name: "Elbow Plank",
        difficulty: "Intermediate",
        description:
            "Maintain a straight body line while supporting yourself on your elbows.",
        timer: 45,
        calories: 5
    },

    leg_raises: {
        name: "Leg Raises",
        difficulty: "Intermediate",
        description:
            "Keep your legs straight and raise them while engaging your core.",
        timer: 45,
        calories: 8
    },

    reverse_crunches: {
        name: "Reverse Crunches",
        difficulty: "Intermediate",
        description:
            "Lift your hips toward your chest while keeping the movement controlled.",
        timer: 45,
        calories: 7
    },

    high_crunches: {
        name: "High Crunches",
        difficulty: "Intermediate",
        description:
            "Raise your upper body higher while keeping your abdominal muscles engaged.",
        timer: 45,
        calories: 8
    }
};


/* =========================================================
   STATE
   ========================================================= */

let stream = null;

let pose = null;

let cameraEnabled = false;

let aiReady = false;

let workoutRunning = false;

let workoutPaused = false;

let timerInterval = null;

let remainingSeconds = 45;

let totalSeconds = 45;

let reps = 0;

let previousStage = "up";

// Independent state for left/right and for exercises that need bilateral tracking.
let sideStages = { left: "down", right: "down" };
let lastRepTimes = { left: 0, right: 0 };
let lastRepTime = 0;

let workoutStartedAt = null;

let processingFrame = false;

let currentLandmarks = null;



/* =========================================================
   DATABASE AUTHENTICATION
   ========================================================= */

const AUTH_TOKEN_KEY = "virtualTrainerToken";
let currentUser = null;

function getAuthToken() {
    return localStorage.getItem(AUTH_TOKEN_KEY);
}

function authHeaders() {
    const token = getAuthToken();
    return token
        ? { "Content-Type": "application/json", "Authorization": `Bearer ${token}` }
        : { "Content-Type": "application/json" };
}

async function apiRequest(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        headers: {
            ...authHeaders(),
            ...(options.headers || {})
        }
    });

    let data = {};
    try { data = await response.json(); } catch (_) {}

    if (!response.ok) {
        throw new Error(data.detail || "Request failed");
    }
    return data;
}

function updateAuthUI() {
    const username = document.getElementById("username");
    const logoutBtn = document.getElementById("logoutBtn");

    if (username) username.textContent = currentUser ? currentUser.username : "Guest";

    if (logoutBtn) {
        logoutBtn.textContent = currentUser ? "Logout" : "Login / Sign Up";
        logoutBtn.onclick = () => {
            if (currentUser) logout();
            else showAuthScreen();
        };
    }

    document.body.classList.toggle("authenticated", !!currentUser);
}

function showAuthScreen(mode = "login") {
    const screen = document.getElementById("authScreen");
    if (!screen) return;
    screen.classList.remove("hidden");
    setAuthMode(mode);
}

function hideAuthScreen() {
    const screen = document.getElementById("authScreen");
    if (screen) screen.classList.add("hidden");
}

function setAuthMode(mode) {
    const loginForm = document.getElementById("loginForm");
    const signupForm = document.getElementById("signupForm");
    const title = document.getElementById("authTitle");
    const message = document.getElementById("authMessage");
    const loginTab = document.getElementById("loginTab");
    const signupTab = document.getElementById("signupTab");

    if (!loginForm || !signupForm) return;

    const isLogin = mode === "login";
    loginForm.classList.toggle("hidden", !isLogin);
    signupForm.classList.toggle("hidden", isLogin);
    if (title) title.textContent = isLogin ? "Welcome Back" : "Create Your Account";
    if (message) message.textContent = "";
    if (loginTab) loginTab.classList.toggle("active", isLogin);
    if (signupTab) signupTab.classList.toggle("active", !isLogin);
}

function showAuthMessage(message, error = true) {
    const el = document.getElementById("authMessage");
    if (!el) return;
    el.textContent = message;
    el.className = `auth-message ${error ? "error" : "success"}`;
}

async function loginUser(username, password) {
    const data = await apiRequest("/api/login", {
        method: "POST",
        body: JSON.stringify({ username, password })
    });

    localStorage.setItem(AUTH_TOKEN_KEY, data.access_token);
    currentUser = data.user;
    updateAuthUI();
    hideAuthScreen();
    await loadUserData();
    speak(`Welcome back ${currentUser.username}.`);
}

async function signupUser(username, password, confirmPassword) {
    if (password !== confirmPassword) {
        throw new Error("Passwords do not match.");
    }

    const data = await apiRequest("/api/signup", {
        method: "POST",
        body: JSON.stringify({ username, password })
    });

    localStorage.setItem(AUTH_TOKEN_KEY, data.access_token);
    currentUser = data.user;
    updateAuthUI();
    hideAuthScreen();
    await loadUserData();
    speak(`Account created. Welcome ${currentUser.username}.`);
}

function logout() {
    localStorage.removeItem(AUTH_TOKEN_KEY);
    currentUser = null;
    updateAuthUI();
    showAuthScreen("login");
    speak("You have been logged out.");
}

async function restoreSession() {
    const token = getAuthToken();

    if (!token) {
        currentUser = null;
        updateAuthUI();
        showAuthScreen("login");
        return false;
    }

    try {
        const data = await apiRequest("/api/me");
        currentUser = data.user;
        updateAuthUI();
        hideAuthScreen();
        await loadUserData();
        return true;
    } catch (error) {
        console.warn("Session restore failed:", error);
        localStorage.removeItem(AUTH_TOKEN_KEY);
        currentUser = null;
        updateAuthUI();
        showAuthScreen("login");
        return false;
    }
}

async function loadUserData() {
    if (!currentUser) return;

    try {
        const [analyticsData, goalData] = await Promise.all([
            apiRequest("/api/analytics"),
            apiRequest("/api/goals")
        ]);

        window.serverAnalytics = analyticsData;
        window.serverGoal = goalData;

        if (goalData) {
            if (targetReps) targetReps.value = Math.max(1, Number(goalData.target_reps || 10));
            if (targetSets && goalData.target_sets) targetSets.value = Math.max(1, Number(goalData.target_sets));
        }

        renderAnalytics();
        renderGoals();
    } catch (error) {
        console.error("Could not load user data:", error);
    }
}

function initializeAuth() {
    const loginTab = document.getElementById("loginTab");
    const signupTab = document.getElementById("signupTab");
    const loginForm = document.getElementById("loginForm");
    const signupForm = document.getElementById("signupForm");

    loginTab?.addEventListener("click", () => setAuthMode("login"));
    signupTab?.addEventListener("click", () => setAuthMode("signup"));

    loginForm?.addEventListener("submit", async event => {
        event.preventDefault();

        const username = document.getElementById("loginUsername").value.trim();
        const password = document.getElementById("loginPassword").value;

        if (!username || !password) {
            showAuthMessage("Enter your username and password.");
            return;
        }

        const button = loginForm.querySelector("button[type=submit]");
        button.disabled = true;

        try {
            await loginUser(username, password);
            loginForm.reset();
        } catch (error) {
            showAuthMessage(error.message);
        } finally {
            button.disabled = false;
        }
    });

    signupForm?.addEventListener("submit", async event => {
        event.preventDefault();

        const username = document.getElementById("signupUsername").value.trim();
        const password = document.getElementById("signupPassword").value;
        const confirm = document.getElementById("signupConfirmPassword").value;

        if (!username || !password || !confirm) {
            showAuthMessage("Fill in all fields.");
            return;
        }

        if (password.length < 6) {
            showAuthMessage("Password must contain at least 6 characters.");
            return;
        }

        const button = signupForm.querySelector("button[type=submit]");
        button.disabled = true;

        try {
            await signupUser(username, password, confirm);
            signupForm.reset();
        } catch (error) {
            showAuthMessage(error.message);
        } finally {
            button.disabled = false;
        }
    });

    updateAuthUI();
}

/* =========================================================
   INITIALIZE
   ========================================================= */

document.addEventListener(
    "DOMContentLoaded",
    async () => {

        initializeAuth();
        buildExerciseList();

        updateExercise();

        resetTimer();

        initializePose();
        initializeNavigation();
        initializeDashboardData();
        await restoreSession();

        if (currentUser) {
            speak(
                "Welcome back to Virtual Trainer. Choose an exercise and say enable camera to begin."
            );
        }
    }
);


/* =========================================================
   EXERCISE LIST
   ========================================================= */

function buildExerciseList() {

    exerciseList.innerHTML = "";

    Object.keys(exercises).forEach(key => {

        const item =
            document.createElement("div");

        item.className = "exercise-item";

        item.dataset.exercise = key;

        item.innerHTML = `
            <span>
                ${exercises[key].name}
            </span>

            <strong>
                ${exercises[key].difficulty}
            </strong>
        `;

        item.addEventListener(
            "click",
            () => {

                exerciseSelect.value = key;

                updateExercise();

                speak(
                    `${exercises[key].name} selected.`
                );
            }
        );

        exerciseList.appendChild(item);
    });
}


/* =========================================================
   CHANGE EXERCISE
   ========================================================= */

exerciseSelect.addEventListener(
    "change",
    () => {

        updateExercise();

        speak(
            `${exercises[exerciseSelect.value].name} selected.`
        );
    }
);


function updateExercise() {

    const key =
        exerciseSelect.value;

    const exercise =
        exercises[key];

    exerciseTitle.textContent =
        exercise.name;

    exerciseDescription.textContent =
        exercise.description;

    exerciseDifficulty.textContent =
        exercise.difficulty;

    document
        .querySelectorAll(".exercise-item")
        .forEach(item => {

            item.classList.toggle(
                "selected",
                item.dataset.exercise === key
            );
        });

    resetWorkoutStats();

    totalSeconds =
        Number(durationSelect.value);

    remainingSeconds =
        totalSeconds;

    updateTimerUI();
}


/* =========================================================
   CAMERA
   ========================================================= */

cameraBtn.addEventListener(
    "click",
    enableCamera
);


async function enableCamera() {

    if (cameraEnabled) {

        speak("Camera is already enabled.");

        return;
    }

    try {

        cameraStatus.textContent =
            "Requesting camera...";

        stream =
            await navigator.mediaDevices.getUserMedia({
                video: {
                    width: 1280,
                    height: 720,
                    facingMode: "user"
                },
                audio: false
            });

        video.srcObject = stream;

        await video.play();

        cameraEnabled = true;

        cameraStatus.textContent =
            "Camera On • AI Loading";

        cameraBtn.textContent =
            "Camera Enabled";

        cameraBtn.disabled = true;

        await waitForVideo();

        aiReady = true;

        cameraStatus.textContent =
            "Camera On • AI Ready";

        coachTitle.textContent =
            "AI is ready";

        coachMessage.textContent =
            "Say start workout or press Start Workout.";

        speak(
            "Camera enabled. AI pose detection is ready."
        );

        processPose();

    } catch (error) {

        console.error(error);

        cameraStatus.textContent =
            "Camera Error";

        coachTitle.textContent =
            "Camera unavailable";

        coachMessage.textContent =
            "Allow camera permission and try again.";

        speak(
            "I could not access the camera. Please allow camera permission."
        );
    }
}


/* =========================================================
   VIDEO READY
   ========================================================= */

function waitForVideo() {

    return new Promise(resolve => {

        if (video.readyState >= 2) {

            resolve();

            return;
        }

        video.onloadeddata = () => resolve();

    });
}


/* =========================================================
   MEDIAPIPE POSE
   ========================================================= */

function initializePose() {

    if (typeof Pose === "undefined") {

        console.error(
            "MediaPipe Pose failed to load."
        );

        coachTitle.textContent =
            "AI library unavailable";

        coachMessage.textContent =
            "Check your internet connection and reload.";

        return;
    }

    pose =
        new Pose({
            locateFile: file => {

                return `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`;

            }
        });

    pose.setOptions({

        modelComplexity: 1,

        smoothLandmarks: true,

        enableSegmentation: false,

        smoothSegmentation: false,

        minDetectionConfidence: 0.5,

        minTrackingConfidence: 0.5

    });

    pose.onResults(
        handlePoseResults
    );
}


/* =========================================================
   POSE PROCESSING
   ========================================================= */

async function processPose() {

    if (!cameraEnabled || !pose) {

        return;
    }

    if (
        video.readyState >= 2 &&
        !processingFrame
    ) {

        processingFrame = true;

        try {

            await pose.send({
                image: video
            });

        } catch (error) {

            console.error(
                "Pose frame error:",
                error
            );

        } finally {

            processingFrame = false;
        }
    }

    requestAnimationFrame(
        processPose
    );
}


/* =========================================================
   DRAW POSE
   ========================================================= */

function handlePoseResults(results) {

    canvas.width =
        video.videoWidth || 1280;

    canvas.height =
        video.videoHeight || 720;

    ctx.clearRect(
        0,
        0,
        canvas.width,
        canvas.height
    );

    if (
        !results.poseLandmarks
    ) {

        return;
    }

    currentLandmarks =
        results.poseLandmarks;


    /*
       DRAW SKELETON
    */

    if (
        typeof drawConnectors !== "undefined" &&
        typeof POSE_CONNECTIONS !== "undefined"
    ) {

        drawConnectors(
            ctx,
            results.poseLandmarks,
            POSE_CONNECTIONS,
            {
                color: "#70ed91",
                lineWidth: 4
            }
        );
    }


    /*
       DRAW BODY DOTS
    */

    if (
        typeof drawLandmarks !== "undefined"
    ) {

        drawLandmarks(
            ctx,
            results.poseLandmarks,
            {
                color: "#ffffff",
                fillColor: "#70ed91",
                lineWidth: 2,
                radius: 6
            }
        );
    }


    /*
       EXERCISE AI
    */

    analyzeExercise(
        results.poseLandmarks
    );
}


/* =========================================================
   GEOMETRY
   ========================================================= */

function angle(
    a,
    b,
    c
) {

    const radians =
        Math.atan2(
            c.y - b.y,
            c.x - b.x
        ) -
        Math.atan2(
            a.y - b.y,
            a.x - b.x
        );

    let degrees =
        Math.abs(
            radians * 180 / Math.PI
        );

    if (degrees > 180) {

        degrees =
            360 - degrees;
    }

    return Math.round(degrees);
}


function distance(a, b) {

    return Math.sqrt(
        Math.pow(a.x - b.x, 2) +
        Math.pow(a.y - b.y, 2)
    );
}


/* =========================================================
   LANDMARKS
   ========================================================= */

function getLandmarks(lm) {

    return {

        nose: lm[0],

        leftShoulder: lm[11],
        rightShoulder: lm[12],

        leftElbow: lm[13],
        rightElbow: lm[14],

        leftWrist: lm[15],
        rightWrist: lm[16],

        leftHip: lm[23],
        rightHip: lm[24],

        leftKnee: lm[25],
        rightKnee: lm[26],

        leftAnkle: lm[27],
        rightAnkle: lm[28],

        leftHeel: lm[29],
        rightHeel: lm[30],

        leftFoot: lm[31],
        rightFoot: lm[32]
    };
}


/* =========================================================
   VISIBILITY
   ========================================================= */

function visible(...points) {

    return points.every(
        point =>
            point &&
            (
                point.visibility === undefined ||
                point.visibility > 0.35
            )
    );
}


/* =========================================================
   AI EXERCISE ENGINE
   ========================================================= */

function analyzeExercise(lm) {

    const p =
        getLandmarks(lm);

    switch (exerciseSelect.value) {

        case "bicep_curl":
            analyzeBicepCurl(p);
            break;

        case "pushups":
            analyzePushups(p);
            break;

        case "lunges":
            analyzeLunges(p);
            break;

        case "march_up":
            analyzeMarch(p);
            break;

        case "crunches":
            analyzeCrunches(p);
            break;

        case "high_crunches":
            analyzeHighCrunches(p);
            break;

        case "leg_raises":
            analyzeLegRaises(p);
            break;

        case "reverse_crunches":
            analyzeReverseCrunches(p);
            break;

        case "flutter_kicks":
            analyzeFlutterKicks(p);
            break;

        case "elbow_plank":
            analyzePlank(p);
            break;
    }
}


/* =========================================================
   BICEP CURL
   ========================================================= */

function analyzeBicepCurl(p) {

    const arms = [];

    if (visible(p.leftShoulder, p.leftElbow, p.leftWrist)) {
        arms.push({
            side: "left",
            angle: angle(p.leftShoulder, p.leftElbow, p.leftWrist)
        });
    }

    if (visible(p.rightShoulder, p.rightElbow, p.rightWrist)) {
        arms.push({
            side: "right",
            angle: angle(p.rightShoulder, p.rightElbow, p.rightWrist)
        });
    }

    if (!arms.length) {
        angleValue.textContent = "—";
        return;
    }

    // Use the visible arm for the displayed angle. Both arms are analysed independently.
    const best = arms.reduce((a, b) =>
        Math.abs(a.angle - 90) < Math.abs(b.angle - 90) ? a : b
    );

    angleValue.textContent = `${best.angle}°`;

    const good = best.angle >= 35 && best.angle <= 175;
    updateForm(good ? 95 : 55);

    let countedThisFrame = false;

    for (const arm of arms) {
        const stage = sideStages[arm.side];

        if (arm.angle > 150) {
            sideStages[arm.side] = "down";
        } else if (arm.angle < 65 && stage === "down") {
            // If both arms complete the same curl in the same frame, count one rep.
            const now = Date.now();
            if (!countedThisFrame && now - lastRepTimes[arm.side] >= 600) {
                lastRepTimes[arm.side] = now;
                registerRep();
                countedThisFrame = true;
            }
            sideStages[arm.side] = "up";
        }
    }

    coach(
        good,
        "Good curl",
        "Keep your elbow close to your body and control the movement."
    );
}

/* =========================================================
   PUSHUPS
   ========================================================= */

function analyzePushups(p) {

    if (
        !visible(
            p.leftShoulder,
            p.leftElbow,
            p.leftWrist,
            p.leftHip,
            p.leftKnee
        )
    ) {

        return;
    }

    const left =
        angle(
            p.leftShoulder,
            p.leftElbow,
            p.leftWrist
        );

    const right =
        angle(
            p.rightShoulder,
            p.rightElbow,
            p.rightWrist
        );

    const current =
        Math.min(left, right);

    angleValue.textContent =
        `${current}°`;

    const good =
        current > 65 &&
        current < 175;

    updateForm(
        good ? 90 : 60
    );

    if (current > 150) {

        previousStage = "up";
    }

    if (
        current < 90 &&
        previousStage === "up"
    ) {

        registerRep();

        previousStage = "down";
    }

    coach(
        good,
        "Strong position",
        "Keep your body straight and control the movement."
    );
}


/* =========================================================
   LUNGES
   ========================================================= */

function analyzeLunges(p) {

    if (
        !visible(
            p.leftHip,
            p.leftKnee,
            p.leftAnkle
        )
    ) return;

    const left =
        angle(
            p.leftHip,
            p.leftKnee,
            p.leftAnkle
        );

    const right =
        angle(
            p.rightHip,
            p.rightKnee,
            p.rightAnkle
        );

    const current =
        Math.min(left, right);

    angleValue.textContent =
        `${current}°`;

    const good =
        current >= 75 &&
        current <= 175;

    updateForm(
        good ? 90 : 60
    );

    if (current > 155) {

        previousStage = "up";
    }

    if (
        current < 105 &&
        previousStage === "up"
    ) {

        registerRep();

        previousStage = "down";
    }

    coach(
        good,
        "Good lunge",
        "Keep your front knee controlled."
    );
}


/* =========================================================
   MARCH UP
   ========================================================= */

function analyzeMarch(p) {

    if (
        !visible(
            p.leftHip,
            p.leftKnee,
            p.rightHip,
            p.rightKnee
        )
    ) return;

    const leftDistance =
        p.leftHip.y -
        p.leftKnee.y;

    const rightDistance =
        p.rightHip.y -
        p.rightKnee.y;

    const raised =
        Math.min(
            leftDistance,
            rightDistance
        );

    angleValue.textContent =
        `${Math.round(
            Math.abs(raised) * 100
        )}%`;

    if (
        p.leftKnee.y <
        p.leftHip.y - 0.12 ||
        p.rightKnee.y <
        p.rightHip.y - 0.12
    ) {

        if (
            previousStage === "down"
        ) {

            registerRep();

            previousStage = "up";
        }

    } else {

        previousStage = "down";
    }

    updateForm(90);

    coach(
        true,
        "Keep marching",
        "Lift your knees higher and keep your chest upright."
    );
}


/* =========================================================
   CRUNCHES
   ========================================================= */

function analyzeCrunches(p) {

    if (
        !visible(
            p.leftShoulder,
            p.leftHip,
            p.leftKnee
        )
    ) return;

    const torso =
        angle(
            p.leftShoulder,
            p.leftHip,
            p.leftKnee
        );

    angleValue.textContent =
        `${torso}°`;

    if (torso > 125) {

        previousStage = "down";
    }

    if (
        torso < 90 &&
        previousStage === "down"
    ) {

        registerRep();

        previousStage = "up";
    }

    updateForm(
        torso < 140 ? 90 : 65
    );

    coach(
        true,
        "Core engaged",
        "Lift your shoulders using your abdominal muscles."
    );
}


/* =========================================================
   HIGH CRUNCHES
   ========================================================= */

function analyzeHighCrunches(p) {

    if (
        !visible(
            p.leftShoulder,
            p.leftHip,
            p.leftKnee
        )
    ) return;

    const torso =
        angle(
            p.leftShoulder,
            p.leftHip,
            p.leftKnee
        );

    angleValue.textContent =
        `${torso}°`;

    if (torso > 130) {

        previousStage = "down";
    }

    if (
        torso < 70 &&
        previousStage === "down"
    ) {

        registerRep();

        previousStage = "up";
    }

    updateForm(90);

    coach(
        true,
        "Excellent",
        "Reach higher while keeping your core tight."
    );
}


/* =========================================================
   LEG RAISES
   ========================================================= */

function analyzeLegRaises(p) {

    if (
        !visible(
            p.leftHip,
            p.leftKnee,
            p.leftAnkle
        )
    ) return;

    const hipAngle =
        angle(
            p.leftShoulder,
            p.leftHip,
            p.leftAnkle
        );

    angleValue.textContent =
        `${hipAngle}°`;

    if (hipAngle < 55) {

        previousStage = "up";
    }

    if (
        hipAngle > 125 &&
        previousStage === "up"
    ) {

        registerRep();

        previousStage = "down";
    }

    updateForm(90);

    coach(
        true,
        "Controlled movement",
        "Keep your legs straight and avoid swinging."
    );
}


/* =========================================================
   REVERSE CRUNCH
   ========================================================= */

function analyzeReverseCrunches(p) {

    if (
        !visible(
            p.leftShoulder,
            p.leftHip,
            p.leftKnee
        )
    ) return;

    const hipAngle =
        angle(
            p.leftShoulder,
            p.leftHip,
            p.leftKnee
        );

    angleValue.textContent =
        `${hipAngle}°`;

    if (hipAngle > 130) {

        previousStage = "down";
    }

    if (
        hipAngle < 80 &&
        previousStage === "down"
    ) {

        registerRep();

        previousStage = "up";
    }

    updateForm(90);

    coach(
        true,
        "Core active",
        "Lift your hips toward your chest."
    );
}


/* =========================================================
   FLUTTER KICKS
   ========================================================= */

function analyzeFlutterKicks(p) {

    if (
        !visible(
            p.leftHip,
            p.leftAnkle,
            p.rightHip,
            p.rightAnkle
        )
    ) return;

    const left =
        Math.abs(
            p.leftAnkle.y -
            p.leftHip.y
        );

    const right =
        Math.abs(
            p.rightAnkle.y -
            p.rightHip.y
        );

    angleValue.textContent =
        `${Math.round(
            (left + right) * 50
        )}%`;

    if (
        Math.abs(left - right) >
        0.08
    ) {

        if (
            previousStage === "up"
        ) {

            registerRep();

            previousStage = "down";

        } else {

            previousStage = "up";
        }
    }

    updateForm(90);

    coach(
        true,
        "Keep kicking",
        "Use small controlled movements."
    );
}


/* =========================================================
   PLANK
   ========================================================= */

function analyzePlank(p) {

    if (
        !visible(
            p.leftShoulder,
            p.leftHip,
            p.leftAnkle
        )
    ) return;

    const torso =
        angle(
            p.leftShoulder,
            p.leftHip,
            p.leftAnkle
        );

    angleValue.textContent =
        `${torso}°`;

    const good =
        torso >= 155;

    updateForm(
        good ? 100 : 50
    );

    coach(
        good,
        "Perfect plank",
        "Keep your hips in line with your shoulders."
    );
}


/* =========================================================
   REPETITION
   ========================================================= */

function registerRep() {

    if (!workoutRunning ||
        workoutPaused
    ) {

        return;
    }

    const now =
        Date.now();

    /*
       Prevent duplicate reps.
       Minimum 600ms between reps.
    */

    if (
        now - lastRepTime <
        600
    ) {

        return;
    }

    lastRepTime = now;

    reps++;

    repCount.textContent =
        reps;

    repState.textContent =
        "REP COMPLETE";

    speakRep();

    const target =
        Number(
            targetReps.value
        );

    if (
        reps >= target
    ) {

        coachTitle.textContent =
            "Target reached! 🎉";

        coachMessage.textContent =
            `You completed ${target} repetitions.`;

        speak(
            "Excellent. Target repetitions reached."
        );
    }
}


/* =========================================================
   FORM
   ========================================================= */

function updateForm(value) {

    formValue.textContent =
        `${Math.round(value)}%`;
}


function coach(
    good,
    title,
    message
) {

    if (!workoutRunning) {

        return;
    }

    if (good) {

        coachTitle.textContent =
            title;

        coachMessage.textContent =
            message;

    } else {

        coachTitle.textContent =
            "Improve your form";

        coachMessage.textContent =
            message;
    }
}


/* =========================================================
   START
   ========================================================= */

startBtn.addEventListener(
    "click",
    startWorkout
);


function startWorkout() {

    if (!cameraEnabled) {

        speak(
            "Please enable the camera first."
        );

        coachTitle.textContent =
            "Enable camera first";

        return;
    }

    if (!aiReady) {

        speak(
            "The AI engine is still loading."
        );

        return;
    }

    if (workoutRunning &&
        workoutPaused
    ) {

        resumeWorkout();

        return;
    }

    workoutRunning = true;

    workoutPaused = false;

    reps = 0;

    previousStage = "up";
    sideStages = { left: "down", right: "down" };
    lastRepTimes = { left: 0, right: 0 };
    lastRepTime = 0;

    repCount.textContent =
        "0";

    repState.textContent =
        "ACTIVE";

    workoutStartedAt =
        Date.now();

    totalSeconds =
        Number(
            durationSelect.value
        );

    remainingSeconds =
        totalSeconds;

    updateTimerUI();

    clearInterval(timerInterval);

    timerInterval =
        setInterval(
            timerTick,
            1000
        );

    startBtn.textContent =
        "Workout Running";

    pauseBtn.textContent =
        "Pause";

    coachTitle.textContent =
        "Let's go! 💪";

    coachMessage.textContent =
        `Start your ${exercises[exerciseSelect.value].name}.`;

    speak(
        `Workout started. ${exercises[exerciseSelect.value].name}. Let's go.`
    );
}


/* =========================================================
   PAUSE
   ========================================================= */

pauseBtn.addEventListener(
    "click",
    () => {

        if (!workoutRunning) {

            return;
        }

        if (workoutPaused) {

            resumeWorkout();

        } else {

            pauseWorkout();
        }

    }
);


function pauseWorkout() {

    workoutPaused = true;

    clearInterval(timerInterval);

    pauseBtn.textContent =
        "Resume";

    repState.textContent =
        "PAUSED";

    coachTitle.textContent =
        "Workout paused";

    coachMessage.textContent =
        "Say resume when you are ready.";

    speak(
        "Workout paused."
    );
}


function resumeWorkout() {

    workoutPaused = false;

    pauseBtn.textContent =
        "Pause";

    repState.textContent =
        "ACTIVE";

    coachTitle.textContent =
        "Keep going!";

    coachMessage.textContent =
        "Workout resumed.";

    speak(
        "Workout resumed."
    );

    clearInterval(timerInterval);

    timerInterval =
        setInterval(
            timerTick,
            1000
        );
}


/* =========================================================
   TIMER
   ========================================================= */

function timerTick() {

    if (
        !workoutRunning ||
        workoutPaused
    ) {

        return;
    }

    remainingSeconds--;

    updateTimerUI();

    if (
        remainingSeconds <= 5 &&
        remainingSeconds > 0
    ) {

        speak(
            String(remainingSeconds)
        );
    }

    if (
        remainingSeconds <= 0
    ) {

        clearInterval(
            timerInterval
        );

        exerciseTimerFinished();
    }
}


function exerciseTimerFinished() {

    repState.textContent =
        "TIME COMPLETE";

    coachTitle.textContent =
        "Exercise complete! 🎉";

    coachMessage.textContent =
        `You completed ${reps} repetitions.`;

    speak(
        `Time complete. You completed ${reps} repetitions.`
    );

    workoutRunning = false;

    pauseBtn.textContent =
        "Pause";

    startBtn.textContent =
        "Start Workout";

    showSummary();
}


function updateTimerUI() {

    const minutes =
        Math.floor(
            remainingSeconds / 60
        );

    const seconds =
        remainingSeconds % 60;

    timerElement.textContent =
        `${String(minutes).padStart(2, "0")}:${String(seconds).padStart(2, "0")}`;

    const percent =
        (
            (
                totalSeconds -
                remainingSeconds
            ) /
            totalSeconds
        ) * 100;

    timerProgress.style.width =
        `${Math.max(0, Math.min(100, percent))}%`;
}


function resetTimer() {

    totalSeconds =
        Number(
            durationSelect.value
        );

    remainingSeconds =
        totalSeconds;

    updateTimerUI();
}


durationSelect.addEventListener(
    "change",
    () => {

        if (!workoutRunning) {

            resetTimer();
        }
    }
);


/* =========================================================
   FINISH
   ========================================================= */

finishBtn.addEventListener(
    "click",
    finishWorkout
);


function finishWorkout() {

    if (!workoutRunning &&
        reps === 0
    ) {

        speak(
            "There is no active workout."
        );

        return;
    }

    clearInterval(
        timerInterval
    );

    workoutRunning = false;

    workoutPaused = false;

    repState.textContent =
        "FINISHED";

    coachTitle.textContent =
        "Workout finished";

    coachMessage.textContent =
        `Great job. You completed ${reps} repetitions.`;

    speak(
        `Workout finished. You completed ${reps} repetitions.`
    );

    showSummary();
}


/* =========================================================
   SUMMARY
   ========================================================= */

function showSummary() {

    summaryExercise.textContent =
        exercises[
            exerciseSelect.value
        ].name;

    summaryReps.textContent =
        reps;

    const elapsed =
        totalSeconds -
        remainingSeconds;

    summaryTime.textContent =
        `${Math.max(0, elapsed)} sec`;

    summaryModal.classList.remove(
        "hidden"
    );

    saveWorkout();
}


function closeSummaryModal() {

    summaryModal.classList.add(
        "hidden"
    );
}

closeSummary.addEventListener(
    "click",
    closeSummaryModal
);

summaryDone.addEventListener(
    "click",
    closeSummaryModal
);


/* =========================================================
   RESET
   ========================================================= */

function resetWorkoutStats() {

    clearInterval(
        timerInterval
    );

    workoutRunning = false;

    workoutPaused = false;

    reps = 0;

    previousStage = "up";
    sideStages = { left: "down", right: "down" };
    lastRepTimes = { left: 0, right: 0 };
    lastRepTime = 0;

    remainingSeconds =
        Number(
            durationSelect.value
        );

    totalSeconds =
        remainingSeconds;

    repCount.textContent =
        "0";

    repState.textContent =
        "READY";

    formValue.textContent =
        "—";

    angleValue.textContent =
        "—";

    updateTimerUI();

    startBtn.textContent =
        "Start Workout";

    pauseBtn.textContent =
        "Pause";
}


/* =========================================================
   TEXT TO SPEECH
   ========================================================= */

function speak(text) {

    if (
        !("speechSynthesis" in window)
    ) {

        return;
    }

    window.speechSynthesis.cancel();

    const utterance =
        new SpeechSynthesisUtterance(
            text
        );

    utterance.rate = 0.95;

    utterance.pitch = 1;

    utterance.volume = 1;

    utterance.lang = "en-US";

    window.speechSynthesis.speak(
        utterance
    );
}


function speakRep() {

    /*
       Do not speak every single rep.
       This would become annoying.
    */

    if (
        reps === 1 ||
        reps % 5 === 0
    ) {

        speak(
            `${reps} repetitions`
        );
    }
}


/* =========================================================
   VOICE RECOGNITION
   ========================================================= */

const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

let recognition = null;

let listening = false;

if (SpeechRecognition) {

    recognition =
        new SpeechRecognition();

    recognition.continuous = true;

    recognition.interimResults = false;

    recognition.lang = "en-US";

    recognition.onstart =
        () => {

            listening = true;

            voiceStatus.textContent =
                "Listening... say a command";

            voiceBtn.textContent =
                "🎙 Voice Control ON";
        };


    recognition.onend =
        () => {

            if (listening) {

                try {

                    recognition.start();

                } catch (e) { }

            } else {

                voiceStatus.textContent =
                    "Voice control disabled";

                voiceBtn.textContent =
                    "🎙 Enable Voice Control";
            }
        };


    recognition.onerror =
        event => {

            console.log(
                "Voice error:",
                event.error
            );
        };


    recognition.onresult =
        event => {

            const result =
                event.results[
                event.results.length - 1
                ];

            const transcript =
                result[0]
                    .transcript
                    .toLowerCase()
                    .trim();

            console.log(
                "Voice command:",
                transcript
            );

            handleVoiceCommand(
                transcript
            );
        };

} else {

    voiceBtn.disabled = true;

    voiceStatus.textContent =
        "Voice recognition not supported in this browser";
}


/* =========================================================
   VOICE BUTTON
   ========================================================= */

voiceBtn.addEventListener(
    "click",
    toggleVoice
);


function toggleVoice() {

    if (!recognition) {

        speak(
            "Voice recognition is not supported in this browser."
        );

        return;
    }

    if (listening) {

        listening = false;

        recognition.stop();

        voiceStatus.textContent =
            "Voice control disabled";

        voiceBtn.textContent =
            "🎙 Enable Voice Control";

        return;
    }

    listening = true;

    try {

        recognition.start();

    } catch (error) {

        console.error(error);
    }
}


/* =========================================================
   VOICE COMMAND ENGINE
   ========================================================= */

function handleVoiceCommand(command) {

    /*
       CAMERA
    */

    if (
        command.includes("enable camera") ||
        command.includes("start camera") ||
        command.includes("camera on") ||
        command.includes("turn on camera")
    ) {

        enableCamera();

        return;
    }


    /*
       START
    */

    if (
        command === "start" ||
        command.includes("start workout") ||
        command.includes("begin workout") ||
        command.includes("start exercise")
    ) {

        startWorkout();

        return;
    }


    /*
       PAUSE
    */

    if (
        command.includes("pause")
    ) {

        pauseWorkout();

        return;
    }


    /*
       RESUME
    */

    if (
        command.includes("resume") ||
        command.includes("continue")
    ) {

        resumeWorkout();

        return;
    }


    /*
       FINISH
    */

    if (
        command.includes("finish") ||
        command.includes("finish workout") ||
        command.includes("stop workout") ||
        command.includes("end workout")
    ) {

        finishWorkout();

        return;
    }


    /*
       NEXT
    */

    if (
        command.includes("next exercise") ||
        command.includes("next workout")
    ) {

        nextExercise();

        return;
    }


    /*
       RESET
    */

    if (
        command.includes("reset")
    ) {

        resetWorkoutStats();

        speak(
            "Workout reset."
        );

        return;
    }


    /*
       SHOW EXERCISE
    */

    detectExerciseCommand(
        command
    );
}


/* =========================================================
   VOICE EXERCISE SELECTION
   ========================================================= */

function detectExerciseCommand(command) {

    const aliases = {

        "bicep curl": "bicep_curl",
        "bicep curls": "bicep_curl",
        "curls": "bicep_curl",

        "crunch": "crunches",
        "crunches": "crunches",

        "lunge": "lunges",
        "lunges": "lunges",

        "march": "march_up",
        "march up": "march_up",
        "marchup": "march_up",

        "pushup": "pushups",
        "pushups": "pushups",
        "push ups": "pushups",
        "push up": "pushups",

        "flutter kick": "flutter_kicks",
        "flutter kicks": "flutter_kicks",

        "plank": "elbow_plank",
        "elbow plank": "elbow_plank",

        "leg raise": "leg_raises",
        "leg raises": "leg_raises",

        "reverse crunch": "reverse_crunches",
        "reverse crunches": "reverse_crunches",

        "high crunch": "high_crunches",
        "high crunches": "high_crunches"
    };


    for (
        const alias in aliases
    ) {

        if (
            command.includes(alias)
        ) {

            const key =
                aliases[alias];

            exerciseSelect.value =
                key;

            updateExercise();

            speak(
                `${exercises[key].name} selected.`
            );

            return;
        }
    }
}


/* =========================================================
   NEXT EXERCISE
   ========================================================= */

function nextExercise() {

    const keys =
        Object.keys(exercises);

    const currentIndex =
        keys.indexOf(
            exerciseSelect.value
        );

    const nextIndex =
        (
            currentIndex + 1
        ) % keys.length;

    exerciseSelect.value =
        keys[nextIndex];

    updateExercise();

    speak(
        `Next exercise: ${exercises[keys[nextIndex]].name}`
    );
}


/* =========================================================
   LOCAL WORKOUT HISTORY
   ========================================================= */

async function saveWorkout() {
    if (!currentUser) {
        showAuthScreen("login");
        showAuthMessage("Please log in before saving a workout.");
        return;
    }

    const elapsed = Math.max(0, totalSeconds - remainingSeconds);
    const exercise = exercises[exerciseSelect.value];

    try {
        await apiRequest("/api/workouts", {
            method: "POST",
            body: JSON.stringify({
                exercise: exercise.name,
                reps: reps,
                sets: Number(targetSets?.value || 1),
                duration: elapsed,
                form_score: Number(formValue?.textContent) || 0,
                calories: Number((reps * (exercise.calories || 0)).toFixed(1))
            })
        });

        await loadUserData();
        renderAnalytics();
    } catch (error) {
        console.error("Workout save failed:", error);
        coachMessage.textContent = `Workout finished, but could not save it: ${error.message}`;
    }
}


/* =========================================================
   APP NAVIGATION / DASHBOARD / ANALYTICS / CALIBRATION / GOALS
   ========================================================= */

function initializeNavigation() {
    const navItems = document.querySelectorAll(".nav-item");
    const views = document.querySelectorAll("[data-app-view]");

    navItems.forEach(item => {
        item.addEventListener("click", () => switchView(item.dataset.view));
    });

    switchView("dashboard");
}

function switchView(view) {
    document.querySelectorAll(".nav-item").forEach(item => {
        item.classList.toggle("active", item.dataset.view === view);
    });

    document.querySelectorAll("[data-app-view]").forEach(section => {
        let visible = section.dataset.appView === view;
        // Live Workout reuses the actual camera/workout screen from the dashboard.
        if (view === "live" && (section.dataset.appView === "dashboard")) visible = true;
        section.classList.toggle("view-hidden", !visible);
    });

    const titles = {
        dashboard: "Dashboard",
        live: "Live Workout",
        analytics: "Analytics",
        calibration: "Calibration",
        goals: "Goals"
    };

    const title = document.querySelector(".topbar h1");
    if (title) title.textContent = titles[view] || "AI Workout";

    if (view === "analytics") renderAnalytics();
    if (view === "calibration") renderCalibration();
    if (view === "goals") renderGoals();

    window.scrollTo({ top: 0, behavior: "smooth" });
}

function initializeDashboardData() {
    renderAnalytics();
    renderCalibration();
    renderGoals();
}

async function getHistory() {
    if (!currentUser) return [];

    try {
        const data = await apiRequest("/api/workouts");
        return data.workouts || [];
    } catch (error) {
        console.error("Could not load workout history:", error);
        return [];
    }
}

async function renderAnalytics() {
    const target = document.getElementById("analyticsContent");
    if (!target) return;

    if (!currentUser) {
        target.innerHTML = `<div class="card panel-intro"><h2>Login required</h2><p>Log in or create an account to view your personal workout analytics.</p><button class="primary-btn" onclick="showAuthScreen('login')">Login / Sign Up</button></div>`;
        return;
    }

    target.innerHTML = `<div class="card panel-intro"><h2>Loading analytics...</h2><p>Fetching your workout history from the database.</p></div>`;

    try {
        const [stats, history] = await Promise.all([
            apiRequest("/api/analytics"),
            getHistory()
        ]);

        target.innerHTML = `
          <div class="analytics-grid">
            <div class="card mini-card"><span>WORKOUTS</span><strong>${stats.sessions}</strong></div>
            <div class="card mini-card"><span>TOTAL REPS</span><strong>${stats.total_reps}</strong></div>
            <div class="card mini-card"><span>TOTAL TIME</span><strong>${stats.duration}s</strong></div>
            <div class="card mini-card"><span>CALORIES</span><strong>${stats.calories}</strong></div>
          </div>
          <div class="card history-card">
            <h2>Recent Workouts</h2>
            ${history.length ? `<div class="history-list">${history.slice(0,10).map(x => `
              <div class="history-row">
                <span>${x.exercise}</span>
                <strong>${x.reps} reps</strong>
                <small>${Number(x.duration || 0)} sec</small>
              </div>
            `).join("")}</div>` : `<p class="empty-state">Complete a workout and your results will appear here.</p>`}
          </div>`;
    } catch (error) {
        target.innerHTML = `<div class="card panel-intro"><h2>Analytics unavailable</h2><p>${error.message}</p></div>`;
    }
}

function renderCalibration() {
    const target = document.getElementById("calibrationContent");
    if (!target) return;
    const visibleCount = currentLandmarks ? currentLandmarks.filter(p => !p.visibility || p.visibility > 0.35).length : 0;
    target.innerHTML = `
      <div class="card calibration-card">
        <span class="stat-label">POSE CALIBRATION</span>
        <h2>${cameraEnabled ? "Camera connected" : "Camera not enabled"}</h2>
        <p>${cameraEnabled ? "Stand 2–3 metres from the camera and keep your full body visible." : "Enable the camera from Live Workout to start calibration."}</p>
        <div class="calibration-status"><strong>${visibleCount}/33</strong><span>visible pose landmarks</span></div>
        <button class="primary-btn" onclick="switchView('live'); enableCamera();">Enable Camera</button>
      </div>`;
}

async function renderGoals() {
    const target = document.getElementById("goalsContent");
    if (!target) return;

    if (!currentUser) {
        target.innerHTML = `<div class="card panel-intro"><h2>Login required</h2><p>Log in or create an account to save personal goals.</p><button class="primary-btn" onclick="showAuthScreen('login')">Login / Sign Up</button></div>`;
        return;
    }

    let saved = window.serverGoal || { target_reps: Number(targetReps?.value || 10), completed_reps: 0 };

    target.innerHTML = `
      <div class="card goals-card">
        <span class="stat-label">YOUR FITNESS GOALS</span>
        <h2>Set your workout targets</h2>
        <div class="input-row"><label>Target Reps</label><input id="goalReps" type="number" min="1" max="100000" value="${Number(saved.target_reps || 10)}"></div>
        <div class="input-row"><label>Target Sets</label><input id="goalSets" type="number" min="1" max="50" value="${Number(targetSets?.value || 3)}"></div>
        <button class="success-btn" id="saveGoalsBtn">Save Goals</button>
        <p id="goalMessage" class="empty-state">Your goals are saved in the database for ${currentUser.username}.</p>
      </div>`;

    document.getElementById("saveGoalsBtn").addEventListener("click", async () => {
        const repsGoal = Number(document.getElementById("goalReps").value);
        const setsGoal = Number(document.getElementById("goalSets").value);

        if (!repsGoal || repsGoal < 1 || !setsGoal || setsGoal < 1) {
            document.getElementById("goalMessage").textContent = "Enter valid goal values.";
            return;
        }

        try {
            await apiRequest("/api/goals", {
                method: "POST",
                body: JSON.stringify({ target_reps: repsGoal, target_sets: setsGoal })
            });

            targetReps.value = repsGoal;
            targetSets.value = setsGoal;
            window.serverGoal = { ...(window.serverGoal || {}), target_reps: repsGoal, target_sets: setsGoal };

            document.getElementById("goalMessage").textContent = "Goals saved successfully to the database.";
            speak("Your fitness goals have been saved.");
        } catch (error) {
            document.getElementById("goalMessage").textContent = `Could not save goals: ${error.message}`;
        }
    });
}

/* =========================================================
   KEYBOARD SHORTCUTS
   ========================================================= */

document.addEventListener(
    "keydown",
    event => {

        if (
            event.code === "Space"
        ) {

            event.preventDefault();

            if (workoutRunning) {

                pauseWorkout();

            } else {

                startWorkout();
            }
        }

        if (
            event.key.toLowerCase() === "c"
        ) {

            enableCamera();
        }

        if (
            event.key.toLowerCase() === "f"
        ) {

            finishWorkout();
        }

    }
);