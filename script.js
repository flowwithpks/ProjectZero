let playerName = "";
let currentLevel;
let currentChapter;
let currentChapterInfo;
let currentQuestionId = null;
let pendingNextQuestionId = null;
let gameData = [];


// PROGRESS SYSTEM

function progressKey() {
    return `projectZero_${playerName}_${currentLevel.id}`;
}

function getUnlockedChapter() {
    return Number(localStorage.getItem(progressKey()) || 1);
}

function unlockChapter(chapterId) {

    const currentUnlocked = getUnlockedChapter();

    if (chapterId > currentUnlocked) {
        localStorage.setItem(progressKey(), String(chapterId));
    }

}


// GAME START

async function startGame() {

    playerName = document.getElementById("playerName").value.trim();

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
            throw new Error("gameData.json नहीं मिली");
        }

        gameData = await response.json();
        gameData = [gameData];

        console.log("Game Data Loaded:", gameData);

    } catch (error) {

        console.error("Loading Error:", error);

        alert("गेम की जानकारी लोड नहीं हो पाई!");

    }

}


// LEVEL SELECTION

function showLevels(levelId) {

    let html = `
        <h1>स्वागत है ${playerName}!</h1>
        <h2>मैं तुम्हें एक रहस्य दूँगा, तुम्हें जासूस बनकर सुलझाना है।
😎 तो तैयार हो जाओ ${playerName}! आज तुम एक एडवेंचर के हीरो हो। कहानी में तुम्हारे फैसले ही तुम्हारी किस्मत तय करेंगे।
</h2>
    
    `;

    gameData.forEach(level => {

        html += `
            <button onclick=showChapters(${level.levelId})>
                ${level.title}
            </button>
            <br><br>
        `;

    });

    document.getElementById("game").innerHTML = html;

}


// CHAPTER SELECTION

function showChapters(levelId) {

    currentLevel = gameData[0];

    if (!currentLevel) {
        alert("यह Level उपलब्ध नहीं है।");
        return;
    }

    const unlockedChapter = getUnlockedChapter();

    let html = `
        <h1>${currentLevel.title}</h1>
        <p>${currentLevel.description}</p>
        <h2>Chapter Selection</h2>
    `;

    Object.entries(currentLevel.chapters).forEach(([chapterId, file]) => {

    html += `
        <button onclick="startChapter('${chapterId}')">
            🔓 Chapter ${chapterId}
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
    question => question.id === currentQuestionId
);

    if (!q) {

        console.error("Question ID नहीं मिली:", currentQuestionId);

        alert("कहानी का अगला सवाल नहीं मिला। JSON में Question ID जाँचें।");

        return;

    }

    let html = `

        <h2>${currentChapter.title}</h2>

        <p>खिलाड़ी: ${playerName}</p>

        <hr>

        <p style="white-space: pre-line;">
            ${q.story.replaceAll("{{playerName}}", playerName)}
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

        <button onclick="showChapters(currentLevel.id)">
            ← Chapters पर वापस जाएँ
        </button>

    `;

    document.getElementById("game").innerHTML = html;

}


// PLAYER SELECTS ANSWER

function selectAnswer(optionIndex) {

    const q = currentChapter.questions.find(
        question => question.id === currentQuestionId
    );

    const selected = q.options[optionIndex];

    if (!selected) return;

    // अगला Question ID
    pendingNextQuestionId = selected.nextQuestionId;

    // सभी Options हटाएँ
    document.getElementById("options").innerHTML = "";

    // Reaction और Result दिखाएँ
    document.getElementById("result").innerHTML = `

        <hr>

        <h3>${(selected.reaction || "").replaceAll("{{playerName}}", playerName)}</h3>

        <p style="white-space: pre-line;">
            ${(selected.result || "").replaceAll("{{playerName}}", playerName)}
        </p>

    `;

    // Next Button दिखाएँ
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

    const nextId = pendingNextQuestionId;

    pendingNextQuestionId = null;

    await startChapter(nextId);

}


// CHAPTER COMPLETE

function chapterComplete() {

    const nextChapter = currentLevel.chapters.find(
        chapter => chapter.id === currentChapterInfo.id + 1
    );

    if (nextChapter) {

        unlockChapter(nextChapter.id);

    } else {

        unlockChapter(currentChapterInfo.id);

    }

    document.getElementById("game").innerHTML = `

        <h1>Chapter Complete!</h1>

        <h2>${currentChapter.title}</h2>

        <p>बहुत अच्छा ${playerName}!</p>

        <p>इस अध्याय की कहानी पूरी हो गई है।</p>

        ${nextChapter
            ? `<p>🔓 ${nextChapter.title} अब Unlock हो गया है!</p>`
            : `<p>यह Level पूरा हो गया है!</p>`}

        <button onclick="showChapters(currentLevel.id)">
            वापस Chapters पर जाएँ
        </button>

    `;

}