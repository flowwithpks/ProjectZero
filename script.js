let playerName = "";
let playerScore = 0;
let currentLevel;
let currentChapter;
let currentChapterInfo;
let currentQuestionId = null;
let pendingNextQuestionId = null;
let gameData = [];


// LINEAR PROGRESS SYSTEM

function progressKey() {
    const levelId = currentLevel ? (currentLevel.levelId ?? currentLevel.id ?? 1) : 1;
    return `projectZero_${playerName}_${levelId}_linear_v2`;
}

function getUnlockedChapterCount() {
    const stored = localStorage.getItem(progressKey());

    if (!stored) return 1;

    try {
        const parsed = JSON.parse(stored);

        if (Array.isArray(parsed)) {
            const chapterKeys = currentLevel ? Object.keys(currentLevel.chapters) : [];
            const positions = parsed
                .map(id => chapterKeys.indexOf(String(id)))
                .filter(position => position >= 0);

            if (positions.length) {
                const highestPosition = Math.max(...positions);
                localStorage.setItem(progressKey(), String(highestPosition + 1));
                return highestPosition + 1;
            }

            return 1;
        }

        const storedCount = Number(parsed);
        return Number.isFinite(storedCount) && storedCount >= 1 ? storedCount : 1;
    } catch (_error) {
        const storedCount = Number(stored);
        return Number.isFinite(storedCount) && storedCount >= 1 ? storedCount : 1;
    }
}

function unlockNextChapter() {
    if (!currentLevel) return;

    const chapterCount = Object.keys(currentLevel.chapters).length;
    const unlockedCount = getUnlockedChapterCount();
    const nextCount = Math.min(unlockedCount + 1, chapterCount);

    localStorage.setItem(progressKey(), String(nextCount));
}

function unlockLinearChapter(chapterKey) {
    if (!currentLevel) return;

    const chapterKeys = Object.keys(currentLevel.chapters);
    const position = chapterKeys.indexOf(String(chapterKey));

    if (position >= 0) {
        const chapterCount = position + 1;
        const unlockedCount = getUnlockedChapterCount();

        if (chapterCount > unlockedCount) {
            localStorage.setItem(progressKey(), String(chapterCount));
        }
    }
}

function isChapterUnlocked(chapterId) {
    if (!currentLevel) return false;

    const position = Object.keys(currentLevel.chapters).indexOf(String(chapterId));
    if (position < 0) return false;

    return position + 1 <= getUnlockedChapterCount();
}


// GAME START

async function startGame() {

    const nameInput = document.getElementById("playerName");

    if (!nameInput) return;

    playerName = nameInput.value.trim();
    playerScore = 0;

    if (playerName === "") {
        alert("अपना नाम लिखें!");
        return;
    }

    await loadGameData();

    if (!gameData.length) return;

    showLevels();

}

async function loadGameData() {

    try {

        const response = await fetch("data/level-1/index.json");

        if (!response.ok) {
            throw new Error("level data नहीं मिला");
        }

        const levelData = await response.json();
        gameData = [levelData];

    } catch (error) {

        console.error("Loading Error:", error);
        gameData = [];

        alert("गेम की जानकारी लोड नहीं हो पाई!");

    }

}


// LEVEL SELECTION

function showLevels() {

    let html = `
        <h1>स्वागत है ${playerName}!</h1>
        <h2>मैं तुम्हें एक ऐसा रहस्य सौंपने वाला हूँ, जहाँ हर सुराग एक नई पहेली को जन्म देगा। ज़रा-सी चूक और तुम सच से बहुत दूर हो जाओगे!
😎 तो तैयार हो जाओ ${playerName}! आज तुम एक एडवेंचर के हीरो हो। कहानी में तुम्हारे फैसले ही तुम्हारी किस्मत तय करेंगे।
</h2>
    `;

    gameData.forEach(level => {

        html += `
            <button onclick="showChapters(${level.levelId})">
                ${level.title}
            </button>
            <br><br>
        `;

    });

    document.getElementById("game").innerHTML = html;

}


// CHAPTER SELECTION

function showChapters(levelId) {

    currentLevel = gameData.find(level =>
        String(level.levelId ?? level.id) === String(levelId)
    ) || gameData[0];

    if (!currentLevel) {
        alert("यह Level उपलब्ध नहीं है।");
        return;
    }

    let html = `
        <h1>${currentLevel.title}</h1>
        <h2>Chapter Selection</h2>
    `;

    Object.entries(currentLevel.chapters).forEach(([chapterId, file], index) => {

        if (!isChapterUnlocked(chapterId)) return;

        html += `
            <button onclick="startChapter('${chapterId}')">
                🔓 Chapter ${index + 1}
            </button>
            <br><br>
        `;

    });

    html += `
        <button onclick="showLevels()">
            ← वापस जाएँ
        </button>
    `;

    document.getElementById("game").innerHTML = html;

}


// START CHAPTER

async function startChapter(chapterId) {

    if (!isChapterUnlocked(chapterId)) {
        alert("यह Chapter अभी लॉक है। पहले वाला Chapter पूरा करें।");
        return;
    }

    const chapterFile = currentLevel.chapters[chapterId];

    if (!chapterFile) {
        alert("यह Chapter उपलब्ध नहीं है: " + chapterId);
        return;
    }

    currentChapterInfo = {
        id: chapterId,
        file: `data/level-1/${chapterFile}`
    };

    try {

        const response = await fetch(currentChapterInfo.file);

        if (!response.ok) {
            throw new Error("JSON file नहीं मिली: " + currentChapterInfo.file);
        }

        currentChapter = await response.json();

        currentQuestionId = currentChapter.startQuestionId;

        pendingNextQuestionId = null;

        showQuestion();

    } catch (error) {

        console.error("Chapter Loading Error:", error);

        alert("Chapter लोड नहीं हो पाया। Console देखें।");

    }

}


// SHOW QUESTION

function showQuestion() {

    const q = currentChapter.questions.find(
        question => String(question.id) === String(currentQuestionId)
    );

    if (!q) {

        console.error("Question ID नहीं मिली:", currentQuestionId);

        alert("कहानी का अगला सवाल नहीं मिला। JSON में Question ID जाँचें।");

        return;

    }

    let html = `

        <h2>${currentChapter.title}</h2>

        <p>खिलाड़ी: ${playerName}</p>
        <p>Project 2 अंक: <strong id="playerScore">${playerScore}</strong></p>

        <hr>

        <p style="white-space: pre-line;">
            ${(q.story || "").replaceAll("{{playerName}}", playerName)}
        </p>

        <h3>${q.question}</h3>

        <p class="warning-message">
            ${q.warning || ""}
        </p>

        <div id="options">

    `;

    q.options.forEach((option, index) => {

        html += `
            <button onclick="selectAnswer(${index})">
                ${option.text}
            </button>
            <br><br>
        `;

    });

    html += `

        </div>

        <div id="result"></div>

        <button id="nextBtn"
            style="display:none"
            onclick="nextQuestion()">

            आगे बढ़ें →

        </button>

        <button onclick="showChapters(currentLevel.levelId)">
            ← Chapters पर वापस जाएँ
        </button>

    `;

    document.getElementById("game").innerHTML = html;

}


// PLAYER SELECTS ANSWER

function selectAnswer(optionIndex) {

    const q = currentChapter.questions.find(
        question => String(question.id) === String(currentQuestionId)
    );

    const selected = q.options[optionIndex];

    if (!selected) return;

    pendingNextQuestionId = selected.nextQuestionId;
    playerScore += Number(selected.score || 0);

    const scoreDisplay = document.getElementById("playerScore");
    if (scoreDisplay) {
        scoreDisplay.textContent = String(playerScore);
    }

    document.getElementById("options").innerHTML = "";

    document.getElementById("result").innerHTML = `

        <hr>

        <h3>${(selected.reaction || "").replaceAll("{{playerName}}", playerName)}</h3>

        <p style="white-space: pre-line;">
            ${(selected.result || "").replaceAll("{{playerName}}", playerName)}
        </p>

        <p><strong>+${selected.score || 0} अंक</strong></p>

    `;

    document.getElementById("nextBtn").style.display = "inline-block";

}


// NEXT QUESTION

async function nextQuestion() {

    if (
        pendingNextQuestionId === null ||
        pendingNextQuestionId === undefined
    ) {
        chapterComplete();
        return;
    }

    const nextId = String(pendingNextQuestionId);

    pendingNextQuestionId = null;

    if (currentChapter.questions.some(question => String(question.id) === nextId)) {
        currentQuestionId = nextId;
        showQuestion();
        return;
    }

    if (currentLevel.chapters[nextId]) {
        const chapterKeys = Object.keys(currentLevel.chapters);
        const currentPosition = chapterKeys.indexOf(String(currentChapterInfo.id));

        if (currentPosition >= 0 && currentPosition + 1 < chapterKeys.length) {
            const nextChapterKey = chapterKeys[currentPosition + 1];
            unlockLinearChapter(nextChapterKey);
            await startChapter(nextChapterKey);
            return;
        }

        unlockLinearChapter(nextId);
    }

    await startChapter(nextId);

}


// CHAPTER COMPLETE

function chapterComplete() {

    unlockNextChapter();

    document.getElementById("game").innerHTML = `

        <h1>Chapter Complete!</h1>

        <h2>${currentChapter.title}</h2>

        <p>बहुत अच्छा ${playerName}!</p>

        <p>इस अध्याय की कहानी पूरी हो गई है।</p>
        <p>कुल अंक: <strong>${playerScore}</strong></p>

        <button onclick="showChapters(currentLevel.levelId)">
            वापस Chapters पर जाएँ
        </button>

    `;

}
