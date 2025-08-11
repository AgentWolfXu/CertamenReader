// Global variables
let currentSession = null;
let currentQuestionIndex = 0;
let practiceStartTime = null;
let questionTimer = null;
let settings = {};
let textReadingInterval = null;
let currentReadPosition = 0;
let fullQuestionText = '';
let isReading = false;
let readingSpeed = 200; // words per minute
let hasBuzzed = false;

// Initialize the application
document.addEventListener('DOMContentLoaded', async () => {
    // Always show welcome screen first, login is optional
    showScreen('welcome');
    
    await loadSettings();
    await loadStatistics();
    setupEventListeners();
    setupSliderListeners();
});



// Event Listeners
function setupEventListeners() {
    // Keyboard shortcuts
    document.addEventListener('keydown', handleKeydown);
    
    // File input change
    document.getElementById('csvFile').addEventListener('change', handleFileSelect);
    
    // Theme toggle
    const themeToggle = document.getElementById('themeToggle');
    if (themeToggle) {
        themeToggle.addEventListener('change', handleThemeToggle);
    }
}

// Setup slider listeners
function setupSliderListeners() {
    // Reading speed slider
    const readingSpeedSlider = document.getElementById('readingSpeed');
    if (readingSpeedSlider) {
        readingSpeedSlider.addEventListener('input', (e) => {
            const value = e.target.value;
            e.target.nextElementSibling.textContent = value;
                    // Auto-save setting
        settings.readingSpeed = value;
        window.webAPI.updateSetting('readingSpeed', value);
        });
    }
    
    // Strictness slider
    const strictnessSlider = document.getElementById('strictness');
    if (strictnessSlider) {
        strictnessSlider.addEventListener('input', (e) => {
            const value = e.target.value;
            e.target.nextElementSibling.textContent = value;
                    // Auto-save setting
        settings.strictness = value;
        window.webAPI.updateSetting('strictness', value);
        });
    }
    
    // Font size slider
    const fontSizeSlider = document.getElementById('fontSize');
    if (fontSizeSlider) {
        fontSizeSlider.addEventListener('input', (e) => {
            const value = e.target.value;
            const labels = ['Small', 'Medium', 'Large'];
            e.target.nextElementSibling.textContent = labels[value];
                    // Auto-save setting
        settings.fontSize = value;
        window.webAPI.updateSetting('fontSize', value);
        });
    }
    
    // Category select
    const categorySelect = document.getElementById('defaultCategory');
    if (categorySelect) {
        categorySelect.addEventListener('change', (e) => {
                    // Auto-save setting
        settings.defaultCategory = e.target.value;
        window.webAPI.updateSetting('defaultCategory', e.target.value);
        });
    }
    
    // Show timer toggle
    const showTimerToggle = document.getElementById('showTimer');
    if (showTimerToggle) {
        showTimerToggle.addEventListener('change', (e) => {
                    // Auto-save setting
        settings.showTimer = e.target.checked.toString();
        window.webAPI.updateSetting('showTimer', e.target.checked.toString());
        });
    }
    
    // Shortcuts toggle
    const shortcutsToggle = document.getElementById('enableShortcuts');
    if (shortcutsToggle) {
        shortcutsToggle.addEventListener('change', (e) => {
            // Auto-save setting
            settings.enableShortcuts = e.target.checked.toString();
            window.webAPI.updateSetting('enableShortcuts', e.target.checked.toString());
        });
    }
}

// Handle theme toggle
function handleThemeToggle() {
    const themeToggle = document.getElementById('themeToggle');
    if (themeToggle.checked) {
        document.body.classList.add('light-theme');
        settings.theme = 'light';
    } else {
        document.body.classList.remove('light-theme');
        settings.theme = 'dark';
    }
    
    // Save theme setting
            window.webAPI.updateSetting('theme', settings.theme);
}

// Keyboard shortcuts
function handleKeydown(event) {
    const currentScreen = getCurrentScreen();
    
    if (!settings.enableShortcuts || settings.enableShortcuts === 'true') {
        if (currentScreen === 'practice') {
            if (event.key === 'Enter' && !hasBuzzed) {
                event.preventDefault();
                buzzIn();
            } else if (event.key === 'Enter' && hasBuzzed) {
                event.preventDefault();
                submitAnswer();
            } else if (event.key === 'Escape') {
                event.preventDefault();
                endPractice();
            } else if (event.key === ' ' && !hasBuzzed) {
                event.preventDefault();
                buzzIn();
            } else if (event.key === 'n' && hasBuzzed) {
                event.preventDefault();
                nextQuestion();
            }
        }
    }
}

// Screen Management
function showScreen(screenId) {
    // Hide all screens
    document.querySelectorAll('.screen').forEach(screen => {
        screen.classList.remove('active');
    });
    
    // Show the target screen
    const targetScreen = document.getElementById(screenId);
    if (targetScreen) {
        targetScreen.classList.add('active');
        
        // Update user display
        updateCurrentUserDisplay();
        
        // Load specific data for certain screens
        if (screenId === 'stats') {
            loadStatistics();
        } else if (screenId === 'settings') {
            loadSettings();
        } else if (screenId === 'library') {
            loadLibrary();
        } else if (screenId === 'welcome') {
            loadHomeStats();
        }
    }
}

function getCurrentScreen() {
    const activeScreen = document.querySelector('.screen.active');
    return activeScreen ? activeScreen.id : 'welcome';
}

// Start Practice Session
async function startPractice() {
    try {
        showLoading('Creating practice session...');
        
        const questionCount = 20; // Fixed default
        const filters = {
            category: settings.defaultCategory || '',
            difficulty: 2, // Fixed default
            type: 'tossup', // Certamen is primarily tossup-based
            limit: questionCount
        };
        
        const session = await window.webAPI.createSession({
            name: `Practice Session - ${new Date().toLocaleDateString()}`,
            filters: filters
        });
        
        hideLoading();
        
        if (session.success) {
            currentSession = session.session;
            currentQuestionIndex = 0;
            practiceStartTime = Date.now();
            hasBuzzed = false;
            
            showScreen('practice');
            loadQuestion();
            startPracticeTimer();
        } else {
            showError('Failed to create practice session: ' + session.error);
        }
    } catch (error) {
        hideLoading();
        showError('Error starting practice: ' + error.message);
    }
}

// Load Question
async function loadQuestion() {
    if (!currentSession || currentQuestionIndex >= currentSession.questions.length) {
        endPractice();
        return;
    }
    
    const question = currentSession.questions[currentQuestionIndex];
    fullQuestionText = question.text;
    currentReadPosition = 0;
    isReading = true;
    hasBuzzed = false;
    
    // Clear previous question display
    document.getElementById('questionText').textContent = '';
    
    // Update question counter
    document.getElementById('currentQuestion').textContent = currentQuestionIndex + 1;
    document.getElementById('totalQuestions').textContent = currentSession.questions.length;
    
    // Update question metadata
    const categoryElement = document.getElementById('questionCategory');
    if (categoryElement) categoryElement.textContent = question.category || 'General';
    
    // Apply current font size setting
    const fontSizeIndex = parseInt(settings.fontSize) || 1;
    const questionText = document.getElementById('questionText');
    if (questionText) {
        if (fontSizeIndex === 0) questionText.style.fontSize = '1rem';      // Small
        else if (fontSizeIndex === 1) questionText.style.fontSize = '1.5rem'; // Medium
        else if (fontSizeIndex === 2) questionText.style.fontSize = '2rem';   // Large
        
        // Reset question text styling for new question
        questionText.style.opacity = '1';
        questionText.style.maxHeight = 'none';
        questionText.style.overflow = 'visible';
    }
    
    // Reset UI state
    document.getElementById('buzzerBtn').disabled = false;
    document.getElementById('buzzerBtn').classList.remove('buzzed');
    document.getElementById('buzzerBtn').innerHTML = '<i class="fas fa-hand-paper"></i><span>BUZZ IN</span>';
    
    document.getElementById('answerSection').style.display = 'none';
    document.getElementById('answerInput').value = '';
    document.getElementById('answerInput').disabled = true;
    document.getElementById('submitBtn').disabled = true;
    document.getElementById('answerFeedback').style.display = 'none';
    document.getElementById('nextQuestionSection').style.display = 'none';
    
    // Update progress
    const progress = ((currentQuestionIndex + 1) / currentSession.questions.length) * 100;
    document.getElementById('progressFill').style.width = progress + '%';
    
    // Start reading the question
    startReadingQuestion();
}

// Start reading the question word by word
function startReadingQuestion() {
    if (textReadingInterval) {
        clearInterval(textReadingInterval);
    }
    
    const words = fullQuestionText.split(' ');
    // Convert 1-100 scale to words per second (1 = slow, 100 = fast)
    const wordsPerSecond = (readingSpeed / 100) * 3 + 0.5; // 0.5 to 3.5 words per second
    const intervalMs = 1000 / wordsPerSecond;
    
    textReadingInterval = setInterval(() => {
        if (currentReadPosition < words.length && !hasBuzzed) {
            currentReadPosition++;
            const currentText = words.slice(0, currentReadPosition).join(' ');
            document.getElementById('questionText').textContent = currentText;
        } else {
            // Reading complete or buzzed
            clearInterval(textReadingInterval);
            textReadingInterval = null;
            isReading = false;
            
            if (!hasBuzzed) {
                // Question finished without buzzing - show answer
                showQuestionComplete();
            }
        }
    }, intervalMs);
}

// Buzz in to stop the question
function buzzIn() {
    if (hasBuzzed || !isReading) return;
    
    hasBuzzed = true;
    isReading = false;
    
    // Stop reading
    if (textReadingInterval) {
        clearInterval(textReadingInterval);
        textReadingInterval = null;
    }
    
    // Show buzzer effect
    const buzzerBtn = document.getElementById('buzzerBtn');
    buzzerBtn.classList.add('buzzed');
    buzzerBtn.innerHTML = '<i class="fas fa-hand-paper"></i><span>BUZZED!</span>';
    buzzerBtn.disabled = true;
    
    // Minimize the question text (like QBReader and Protobowl)
    const questionText = document.getElementById('questionText');
    questionText.style.fontSize = '0.9rem';
    questionText.style.opacity = '0.7';
    questionText.style.maxHeight = '100px';
    questionText.style.overflow = 'hidden';
    
    // Show answer section and ensure input is enabled
    const answerSection = document.getElementById('answerSection');
    const answerInput = document.getElementById('answerInput');
    const submitBtn = document.getElementById('submitBtn');
    
    answerSection.style.display = 'block';
    answerInput.disabled = false;
    submitBtn.disabled = false;
    answerInput.focus();
    
    // Start 5-second answer timer
    startAnswerTimer();
    
    // Play buzzer sound effect (optional)
    // playBuzzerSound();
    
    showInfo('Question stopped! Enter your answer.');
}

// Start 5-second answer timer
function startAnswerTimer() {
    let timeLeft = 5;
    const timerDisplay = document.getElementById('answerTimer');
    
    // Update timer display immediately
    timerDisplay.textContent = timeLeft;
    
    // Store timer reference globally so it can be stopped
    window.answerTimer = setInterval(() => {
        timeLeft--;
        timerDisplay.textContent = timeLeft;
        
        if (timeLeft <= 0) {
            clearInterval(window.answerTimer);
            window.answerTimer = null;
            // Auto-submit the answer when time runs out
            submitAnswer();
        }
    }, 1000);
}

// Show question complete when no one buzzes
function showQuestionComplete() {
    document.getElementById('buzzerBtn').disabled = true;
    document.getElementById('buzzerBtn').innerHTML = '<i class="fas fa-clock"></i><span>Time\'s Up</span>';
    
    // Show answer section with correct answer
    document.getElementById('answerSection').style.display = 'block';
    document.getElementById('answerInput').value = 'No answer given';
    document.getElementById('answerInput').disabled = true;
    document.getElementById('submitBtn').disabled = true;
    
    // Show correct answer
    const feedback = document.getElementById('answerFeedback');
    feedback.style.display = 'block';
    feedback.textContent = `Correct answer: ${currentSession.questions[currentQuestionIndex].answer}`;
    feedback.className = 'answer-feedback incorrect';
    
    // Show next question button
    document.getElementById('nextQuestionSection').style.display = 'block';
}

// Submit Answer
async function submitAnswer() {
    if (!currentSession || currentQuestionIndex >= currentSession.questions.length) return;
    
    const answerInput = document.getElementById('answerInput');
    const userAnswer = answerInput.value.trim();
    
    if (!userAnswer) return;
    
    // Stop the answer timer
    if (window.answerTimer) {
        clearInterval(window.answerTimer);
        window.answerTimer = null;
    }
    
    // Disable input and submit button
    answerInput.disabled = true;
    document.getElementById('submitBtn').disabled = true;
    
    const question = currentSession.questions[currentQuestionIndex];
    const strictness = parseInt(settings.strictness) || 7;
            const isCorrect = await window.webAPI.checkAnswer(question.id, userAnswer, strictness);
    
    // Show feedback
    const feedback = document.getElementById('answerFeedback');
    feedback.style.display = 'block';
    
    if (isCorrect) {
        feedback.textContent = 'Correct!';
        feedback.className = 'answer-feedback correct';
        currentSession.score += 10;
        
        // Bonus points for early buzzing
        if (hasBuzzed) {
            const wordsRead = currentReadPosition;
            const totalWords = fullQuestionText.split(' ').length;
            const earlyBonus = Math.max(0, Math.floor((totalWords - wordsRead) / 10));
            currentSession.score += earlyBonus;
        }
        
        // Record correct answer in database
        try {
            await window.webAPI.addAnswer(currentSession.id, question.id, userAnswer, true, 10, Date.now() - practiceStartTime);
        } catch (error) {
            console.error('Error recording answer:', error);
        }
    } else {
        feedback.textContent = `Incorrect. The answer was: ${question.answer}`;
        feedback.className = 'answer-feedback incorrect';
        
        // Record incorrect answer in database
        try {
            await window.webAPI.addAnswer(currentSession.id, question.id, userAnswer, false, 0, Date.now() - practiceStartTime);
        } catch (error) {
            console.error('Error recording answer:', error);
        }
    }
    
    // Show next question button
    document.getElementById('nextQuestionSection').style.display = 'block';
}



// Next Question
function nextQuestion() {
    currentQuestionIndex++;
    if (currentQuestionIndex < currentSession.questions.length) {
        loadQuestion();
    } else {
        endPractice();
    }
}

// End Practice
function endPractice() {
    if (questionTimer) {
        clearInterval(questionTimer);
        questionTimer = null;
    }
    
    if (textReadingInterval) {
        clearInterval(textReadingInterval);
        textReadingInterval = null;
    }
    
    if (currentSession) {
        // Calculate final results
        const totalTime = Math.floor((Date.now() - practiceStartTime) / 1000);
        const correctAnswers = Math.floor(currentSession.score / 10);
        const questionsCompleted = currentQuestionIndex;
        const accuracy = questionsCompleted > 0 ? Math.round((correctAnswers / questionsCompleted) * 100) : 0;
        
        // Update results display
        document.getElementById('finalScore').textContent = currentSession.score;
        document.getElementById('questionsCompleted').textContent = questionsCompleted;
        document.getElementById('correctAnswers').textContent = correctAnswers;
        document.getElementById('accuracy').textContent = accuracy + '%';
        document.getElementById('totalTime').textContent = formatTime(totalTime);
        
        // Save session results
        saveSessionResults();
        
        showScreen('results');
    } else {
        showScreen('welcome');
    }
    
    // Reset practice state
    currentSession = null;
    currentQuestionIndex = 0;
    practiceStartTime = null;
    hasBuzzed = false;
}

// Start Practice Timer
function startPracticeTimer() {
    if (questionTimer) {
        clearInterval(questionTimer);
    }
    
    let elapsedTime = 0;
    updateTimerDisplay(elapsedTime);
    
    questionTimer = setInterval(() => {
        elapsedTime++;
        updateTimerDisplay(elapsedTime);
    }, 1000);
}

// Update Timer Display
function updateTimerDisplay(seconds) {
    const minutes = Math.floor(seconds / 60);
    const remainingSeconds = seconds % 60;
    const display = `${minutes.toString().padStart(2, '0')}:${remainingSeconds.toString().padStart(2, '0')}`;
    document.getElementById('practiceTimer').textContent = display;
}

// Save Session Results
function saveSessionResults() {
    if (currentSession) {
        // This would typically save to the database
        // For now, just update local storage
        const results = {
            sessionId: currentSession.id,
            score: currentSession.score,
            totalQuestions: currentSession.questions.length,
            timestamp: new Date().toISOString()
        };
        
        const savedResults = JSON.parse(localStorage.getItem('practiceResults') || '[]');
        savedResults.push(results);
        localStorage.setItem('practiceResults', JSON.stringify(savedResults));
    }
}

// Format Time
function formatTime(seconds) {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const remainingSeconds = seconds % 60;
    
    if (hours > 0) {
        return `${hours}h ${minutes}m ${remainingSeconds}s`;
    } else if (minutes > 0) {
        return `${minutes}m ${remainingSeconds}s`;
    } else {
        return `${remainingSeconds}s`;
    }
}

// Settings Management
async function loadSettings() {
    try {
        const loadedSettings = await window.webAPI.getSettings();
        settings = { ...getDefaultSettings(), ...loadedSettings };
        applySettings();
    } catch (error) {
        console.error('Error loading settings:', error);
        settings = getDefaultSettings();
    }
}

function getDefaultSettings() {
    return {
        defaultQuestionCount: '20',
        defaultDifficulty: '2',
        defaultCategory: '',
        readingSpeed: '50',
        strictness: '7',
        showTimer: 'true',
        theme: 'dark',
        fontSize: '1',
        enableShortcuts: 'true'
    };
}

function applySettings() {
    // Apply theme
    if (settings.theme === 'light') {
        document.body.classList.add('light-theme');
        const themeToggle = document.getElementById('themeToggle');
        if (themeToggle) themeToggle.checked = true;
    } else {
        document.body.classList.remove('light-theme');
        const themeToggle = document.getElementById('themeToggle');
        if (themeToggle) themeToggle.checked = false;
    }
    
    // Apply font size
    const fontSizeLabels = ['small', 'medium', 'large'];
    const fontSizeIndex = parseInt(settings.fontSize) || 1;
    document.body.className = `font-size-${fontSizeLabels[fontSizeIndex]}`;
    
    // Also apply font size to specific elements
    const questionText = document.querySelector('.question-text');
    if (questionText) {
        if (fontSizeIndex === 0) questionText.style.fontSize = '1rem';      // Small
        else if (fontSizeIndex === 1) questionText.style.fontSize = '1.5rem'; // Medium
        else if (fontSizeIndex === 2) questionText.style.fontSize = '2rem';   // Large
    }
    
    // Apply reading speed (1-100 scale, 100 = very fast)
    const readingSpeed = parseInt(settings.readingSpeed) || 50;
    // Convert 1-100 scale to milliseconds between words (1 = slow, 100 = fast)
    const msPerWord = Math.max(50, Math.min(500, 500 - (readingSpeed * 4.5)));
    window.readingSpeedMs = msPerWord;
    
    // Update form values
    Object.keys(settings).forEach(key => {
        const element = document.getElementById(key);
        if (element && element.tagName === 'SELECT') {
            element.value = settings[key];
        } else if (element && element.tagName === 'INPUT' && element.type === 'range') {
            element.value = settings[key];
            // Update the display value
            const valueDisplay = element.nextElementSibling;
            if (valueDisplay && valueDisplay.classList.contains('slider-value')) {
                if (key === 'readingSpeed') {
                    valueDisplay.textContent = settings[key];
                } else if (key === 'fontSize') {
                    const labels = ['Small', 'Medium', 'Large'];
                    valueDisplay.textContent = labels[parseInt(settings[key])];
                } else if (key === 'strictness') {
                    valueDisplay.textContent = settings[key];
                } else {
                    valueDisplay.textContent = settings[key];
                }
            }
        } else if (element && element.tagName === 'INPUT' && element.type === 'checkbox') {
            element.checked = settings[key] === 'true' || settings[key] === true;
        }
    });
}

async function saveSettings() {
    try {
        const newSettings = {};
        const settingElements = document.querySelectorAll('[id^="default"], [id="readingSpeed"], [id="strictness"], [id="showTimer"], [id="fontSize"], [id="enableShortcuts"]');
        
        settingElements.forEach(element => {
            if (element.tagName === 'SELECT') {
                newSettings[element.id] = element.value;
            } else if (element.tagName === 'INPUT') {
                if (element.type === 'range') {
                    newSettings[element.id] = element.value;
                } else if (element.type === 'checkbox') {
                    newSettings[element.id] = element.checked.toString();
                }
            }
        });
        
        // Save each setting
        for (const [key, value] of Object.entries(newSettings)) {
            await window.webAPI.updateSetting(key, value);
        }
        
        // Update local settings
        settings = { ...settings, ...newSettings };
        applySettings();
        
        showSuccess('Settings saved successfully!');
    } catch (error) {
        showError('Error saving settings: ' + error.message);
    }
}

// Library
async function loadLibrary() {
    try {
        // Load library statistics
        const stats = await window.webAPI.getStatistics();
        updateLibraryDisplay(stats);
        
        // Load question sets and categories
        await loadQuestionSets();
        await loadCategories();
    } catch (error) {
        console.error('Error loading library:', error);
        showError('Error loading library data');
    }
}

function updateLibraryDisplay(stats) {
    document.getElementById('totalQuestions').textContent = stats.totalQuestions || 0;
    document.getElementById('totalCategories').textContent = stats.totalCategories || 0;
    document.getElementById('totalFiles').textContent = stats.totalFiles || 0;
}

async function loadQuestionSets() {
    try {
        const questionSets = await window.webAPI.getQuestionSets();
        displayQuestionSets(questionSets);
    } catch (error) {
        console.error('Error loading question sets:', error);
    }
}

function displayQuestionSets(questionSets) {
    const container = document.getElementById('questionSets');
    const actionsContainer = document.getElementById('libraryActions');
    
    if (!questionSets || questionSets.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-inbox"></i>
                <p>No question sets imported yet</p>
                <button class="btn btn-primary" onclick="showUploadModal()">
                    <i class="fas fa-upload"></i>
                    <span>Import Your First Set</span>
                </button>
            </div>
        `;
        actionsContainer.style.display = 'none';
        return;
    }
    
    const setsHTML = questionSets.map(set => `
        <div class="question-set-item">
            <div class="set-info">
                <h4>${set.name}</h4>
                <p>${set.questionCount} questions • ${set.category}</p>
            </div>
            <div class="set-actions">
                <button class="btn btn-primary btn-small" onclick="startPracticeWithSet('${set.id}')">
                    <i class="fas fa-play"></i>
                    <span>Practice</span>
                </button>
            </div>
        </div>
    `).join('');
    
    container.innerHTML = setsHTML;
    
    // Show remove sample questions button if sample questions exist
    const hasSampleQuestions = questionSets.some(set => set.name === 'sample_questions.csv');
    if (hasSampleQuestions) {
        actionsContainer.style.display = 'block';
    } else {
        actionsContainer.style.display = 'none';
    }
}

async function loadCategories() {
    try {
        const categories = await window.webAPI.getCategories();
        displayCategories(categories);
    } catch (error) {
        console.error('Error loading categories:', error);
    }
}

function displayCategories(categories) {
    const container = document.getElementById('categoryGrid');
    
    if (!categories || categories.length === 0) {
        container.innerHTML = `
            <div class="empty-state">
                <i class="fas fa-tags"></i>
                <p>No categories available</p>
            </div>
        `;
        return;
    }
    
    // Filter to only show the 5 Certamen categories
    const certamenCategories = ['History', 'Mythology', 'Language', 'Literature', 'Culture'];
    const filteredCategories = categories.filter(cat => certamenCategories.includes(cat.name));
    
    const categoriesHTML = filteredCategories.map(cat => `
        <div class="category-item" onclick="showCategoryQuestions('${cat.name}')">
            <div class="category-icon">${getCategoryIcon(cat.name)}</div>
            <div class="category-info">
                <h4>${cat.name}</h4>
                <p>${cat.questionCount} questions</p>
            </div>
        </div>
    `).join('');
    
    container.innerHTML = categoriesHTML;
}

async function showCategoryQuestions(categoryName) {
    try {
        // Show category details section
        document.getElementById('categoryDetails').style.display = 'block';
        document.getElementById('categoryName').textContent = categoryName;
        
        // Load questions for this category
        const questions = await window.webAPI.getQuestionsByCategory(categoryName);
        
        // Separate tossups and bonuses
        const tossups = questions.filter(q => q.type === 'tossup' || !q.type);
        const bonuses = questions.filter(q => q.type === 'bonus');
        
        // Display tossups
        const tossupsList = document.getElementById('tossupsList');
        if (tossups.length > 0) {
            tossupsList.innerHTML = tossups.map(q => `
                <div class="question-item">
                    <div class="question-text">${q.text.substring(0, 100)}${q.text.length > 100 ? '...' : ''}</div>
                    <div class="question-answer">Answer: ${q.answer}</div>
                </div>
            `).join('');
        } else {
            tossupsList.innerHTML = '<p class="empty-state">No tossups available</p>';
        }
        
        // Display bonuses
        const bonusesList = document.getElementById('bonusesList');
        if (bonuses.length > 0) {
            bonusesList.innerHTML = bonuses.map(q => `
                <div class="question-item">
                    <div class="question-text">${q.text.substring(0, 100)}${q.text.length > 100 ? '...' : ''}</div>
                    <div class="question-answer">Answer: ${q.answer}</div>
                </div>
            `).join('');
        } else {
            bonusesList.innerHTML = '<p class="empty-state">No bonuses available</p>';
        }
        
        // Navigate to category page
        showScreen('category');
        
        // Update category title
        document.getElementById('categoryTitle').textContent = categoryName;
        
        // Update category stats
        document.getElementById('categoryQuestionCount').textContent = questions.length;
        document.getElementById('categoryTossupCount').textContent = tossups.length;
        document.getElementById('categoryBonusCount').textContent = bonuses.length;
        
        // Display tossups in grid
        const tossupsGrid = document.getElementById('tossupsGrid');
        if (tossups.length > 0) {
            tossupsGrid.innerHTML = tossups.map(q => `
                <div class="question-card">
                    <div class="question-text">${q.text}</div>
                    <div class="question-answer">Answer: ${q.answer}</div>
                </div>
            `).join('');
        } else {
            tossupsGrid.innerHTML = '<div class="empty-state"><p>No tossups available</p></div>';
        }
        
        // Display bonuses in grid
        const bonusesGrid = document.getElementById('bonusesGrid');
        if (bonuses.length > 0) {
            bonusesGrid.innerHTML = bonuses.map(q => `
                <div class="question-card">
                    <div class="question-text">${q.text}</div>
                    <div class="question-answer">Answer: ${q.answer}</div>
                </div>
            `).join('');
        } else {
            bonusesGrid.innerHTML = '<div class="empty-state"><p>No bonuses available</p></div>';
        }
        
    } catch (error) {
        console.error('Error loading category questions:', error);
        showError('Error loading category questions');
    }
}

function getCategoryIcon(categoryName) {
    const icons = {
        'History': '🏛️',
        'Mythology': '⚡',
        'Language': '📝',
        'Literature': '📚',
        'Culture': '🎭'
    };
    return icons[categoryName] || '📋';
}

async function startPracticeWithSet(setId) {
    try {
        // Start practice with specific question set
        await startPractice(setId);
        showScreen('practice');
    } catch (error) {
        console.error('Error starting practice with set:', error);
        showError('Error starting practice session');
    }
}

async function startPracticeWithCategory(questionType) {
    try {
        const currentCategory = document.getElementById('categoryTitle').textContent;
        
        // Start practice with specific category and question type
        await startPractice(null, currentCategory, questionType);
        showScreen('practice');
    } catch (error) {
        console.error('Error starting practice with category:', error);
        showError('Error starting practice session');
    }
}

async function removeSampleQuestions() {
    try {
        const confirmed = confirm('Are you sure you want to remove all sample questions? This action cannot be undone.');
        if (!confirmed) return;
        
        showLoading('Removing sample questions...');
        const result = await window.webAPI.removeSampleQuestions();
        hideLoading();
        
        if (result.success) {
            showSuccess('Sample questions removed successfully!');
            // Refresh the library display
            await loadLibrary();
        } else {
            showError('Failed to remove sample questions: ' + result.error);
        }
    } catch (error) {
        hideLoading();
        console.error('Error removing sample questions:', error);
        showError('Error removing sample questions');
    }
}

async function loadHomeStats() {
    try {
        const stats = await window.webAPI.getStatistics();
        document.getElementById('homeTotalQuestions').textContent = stats.total_questions || 0;
        document.getElementById('homeTotalCategories').textContent = Object.keys(stats.category_stats || {}).length || 0;
        document.getElementById('homeBestScore').textContent = stats.best_score || 0;
        document.getElementById('homeTotalSessions').textContent = stats.total_sessions || 0;
    } catch (error) {
        console.error('Error loading home stats:', error);
    }
}

// Statistics
async function loadStatistics() {
    try {
        const stats = await window.webAPI.getStatistics();
        updateStatisticsDisplay(stats);
    } catch (error) {
        console.error('Error loading statistics:', error);
        // Load from local storage as fallback
        loadLocalStatistics();
    }
}

function updateStatisticsDisplay(stats) {
    document.getElementById('totalSessions').textContent = stats.totalSessions || 0;
    document.getElementById('totalQuestions').textContent = stats.totalQuestions || 0;
    document.getElementById('avgScore').textContent = Math.round(stats.averageScore || 0);
    document.getElementById('bestScore').textContent = stats.bestScore || 0;
    document.getElementById('totalTime').textContent = Math.round((stats.totalTime || 0) / 60);
    document.getElementById('streak').textContent = stats.currentStreak || 0;
}

function loadLocalStatistics() {
    const results = JSON.parse(localStorage.getItem('practiceResults') || '[]');
    
    if (results.length > 0) {
        const totalSessions = results.length;
        const totalQuestions = results.reduce((sum, r) => sum + r.totalQuestions, 0);
        const totalScore = results.reduce((sum, r) => sum + r.score, 0);
        const bestScore = Math.max(...results.map(r => r.score));
        const avgScore = totalScore / totalSessions;
        
        const stats = {
            totalSessions: totalSessions,
            totalQuestions: totalQuestions,
            averageScore: avgScore,
            bestScore: bestScore,
            totalTime: 0,
            currentStreak: 0
        };
        
        updateStatisticsDisplay(stats);
    }
}

// CSV Upload
function handleFileSelect(event) {
    const file = event.target.files[0];
    if (file) {
        document.getElementById('fileName').textContent = file.name;
        document.getElementById('uploadBtn').disabled = false;
    }
}

function showUploadModal() {
    document.getElementById('uploadModal').classList.add('active');
}

function hideUploadModal() {
    document.getElementById('uploadModal').classList.remove('active');
    // Reset file input
    document.getElementById('csvFile').value = '';
    document.getElementById('fileName').textContent = 'No file selected';
    document.getElementById('uploadBtn').disabled = true;
}

async function processCSVFile() {
    const fileInput = document.getElementById('csvFile');
    const file = fileInput.files[0];
    const yearInput = document.getElementById('uploadYear');
    const roundSelect = document.getElementById('uploadRound');
    
    if (!file) {
        showError('Please select a file first.');
        return;
    }
    
    if (!yearInput.value) {
        showError('Please enter a year.');
        return;
    }
    
    if (!roundSelect.value) {
        showError('Please select a round column.');
        return;
    }
    
    try {
        document.getElementById('uploadBtn').disabled = true;
        document.getElementById('uploadBtn').innerHTML = '<i class="fas fa-spinner fa-spin"></i><span>Processing...</span>';
        
        // Read file content and send to main process with year and round info
        const fileContent = await readFileAsText(file);
        const result = await window.webAPI.processCSVContent(fileContent);
        
        if (result.success) {
            showSuccess(`Successfully imported ${result.count} questions for ${yearInput.value}!`);
            hideUploadModal();
            // Refresh statistics
            await loadStatistics();
            await loadHomeStats();
        } else {
            showError('Error processing CSV: ' + result.error);
        }
    } catch (error) {
        showError('Error uploading file: ' + error.message);
    } finally {
        document.getElementById('uploadBtn').disabled = false;
        document.getElementById('uploadBtn').innerHTML = '<i class="fas fa-upload"></i><span>Upload & Process</span>';
    }
}

function readFileAsText(file) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => resolve(e.target.result);
        reader.onerror = (e) => reject(e);
        reader.readAsText(file);
    });
}

// Notifications
function showSuccess(message) {
    showNotification(message, 'success');
}

function showError(message) {
    showNotification(message, 'error');
}

function showInfo(message) {
    showNotification(message, 'info');
}

function showLoading(message = 'Loading...') {
    showNotification(message, 'loading');
}

function hideLoading() {
    const loadingNotifications = document.querySelectorAll('.notification-loading');
    loadingNotifications.forEach(notification => notification.remove());
}

function showNotification(message, type = 'info') {
    // Remove existing notifications of the same type
    const existingNotifications = document.querySelectorAll(`.notification-${type}`);
    existingNotifications.forEach(notification => notification.remove());
    
    // Create new notification
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    
    let icon = '';
    switch (type) {
        case 'success':
            icon = '<i class="fas fa-check-circle"></i>';
            break;
        case 'error':
            icon = '<i class="fas fa-exclamation-circle"></i>';
            break;
        case 'info':
            icon = '<i class="fas fa-info-circle"></i>';
            break;
        case 'loading':
            icon = '<i class="fas fa-spinner fa-spin"></i>';
            break;
    }
    
    notification.innerHTML = `
        ${icon}
        <span class="notification-message">${message}</span>
        ${type !== 'loading' ? '<button class="notification-close" onclick="this.parentElement.remove()">&times;</button>' : ''}
    `;
    
    const container = document.getElementById('notificationContainer');
    if (container) {
        container.appendChild(notification);
    } else {
        document.body.appendChild(notification);
    }
    
    // Show notification
    setTimeout(() => {
        notification.classList.add('show');
    }, 100);
    
    // Auto-hide after appropriate time (except loading notifications)
    if (type !== 'loading') {
        setTimeout(() => {
            notification.classList.remove('show');
            setTimeout(() => {
                if (notification.parentElement) {
                    notification.remove();
                }
            }, 300);
        }, type === 'error' ? 7000 : 5000);
    }
}

// Login and Register Functions
function showLogin() {
    showScreen('login');
}

function showRegister() {
    showScreen('register');
}

// Handle login form submission
document.addEventListener('DOMContentLoaded', () => {
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }
    
    if (registerForm) {
        registerForm.addEventListener('submit', handleRegister);
    }
});

async function handleLogin(event) {
    event.preventDefault();
    
    const username = document.getElementById('username').value;
    const password = document.getElementById('password').value;
    
    // Simple authentication (in a real app, you'd use proper backend)
    const users = JSON.parse(localStorage.getItem('users') || '{}');
    
    if (users[username] && users[username].password === password) {
        localStorage.setItem('currentUser', username);
        showSuccess('Login successful!');
        showScreen('welcome');
    } else {
        showError('Invalid username or password');
    }
}

async function handleRegister(event) {
    event.preventDefault();
    
    const username = document.getElementById('regUsername').value;
    const password = document.getElementById('regPassword').value;
    const confirmPassword = document.getElementById('confirmPassword').value;
    
    if (password !== confirmPassword) {
        showError('Passwords do not match');
        return;
    }
    
    if (password.length < 6) {
        showError('Password must be at least 6 characters');
        return;
    }
    
    // Store user (in a real app, you'd use proper backend)
    const users = JSON.parse(localStorage.getItem('users') || '{}');
    
    if (users[username]) {
        showError('Username already exists');
        return;
    }
    
    users[username] = {
        username,
        password,
        createdAt: new Date().toISOString(),
        questions: [],
        stats: {
            totalQuestions: 0,
            correctAnswers: 0,
            totalTime: 0,
            bestScore: 0
        }
    };
    
    localStorage.setItem('users', JSON.stringify(users));
    localStorage.setItem('currentUser', username);
    
    showSuccess('Account created successfully!');
    showScreen('welcome');
}

// Play Options Functions
function showPlayOptions() {
    const modal = document.getElementById('playOptionsModal');
    if (modal) {
        modal.style.display = 'flex';
        modal.classList.add('active');
    }
}

function hidePlayOptionsModal() {
    const modal = document.getElementById('playOptionsModal');
    if (modal) {
        modal.style.display = 'none';
        modal.classList.remove('active');
    }
}

async function startPracticeWithOptions() {
    const year = document.getElementById('practiceYear').value;
    const round = document.getElementById('practiceRound').value;
    const type = document.getElementById('practiceType').value;
    
    hidePlayOptionsModal();
    
    // Start practice with options
    await startPractice(null, null, type, year, round);
    showScreen('practice');
}

// Logout function
function logout() {
    localStorage.removeItem('currentUser');
    showInfo('Logged out successfully');
    showScreen('login');
}

// Update current user display
function updateCurrentUserDisplay() {
    const currentUser = localStorage.getItem('currentUser');
    const userDisplay = document.getElementById('currentUser');
    
    if (userDisplay) {
        if (currentUser) {
            userDisplay.textContent = currentUser;
        } else {
            userDisplay.textContent = 'Guest';
        }
    }
}
