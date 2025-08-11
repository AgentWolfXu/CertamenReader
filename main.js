// Web-compatible main entry point
// This replaces the Electron main process functionality

let database;
let questionManager;

// Initialize the application when the page loads
document.addEventListener('DOMContentLoaded', async () => {
    try {
        // Initialize database
        database = new Database();
        await database.init();
        
        // Add sample questions if database is empty
        const questions = await database.getAllQuestions();
        if (questions.length === 0) {
            await database.addSampleQuestions();
        }
        
        // Initialize question manager
        questionManager = new QuestionManager(database);
        
        console.log('Application initialized successfully');
    } catch (error) {
        console.error('Failed to initialize application:', error);
        showError('Failed to initialize application. Please refresh the page.');
    }
});

// Global API object to replace electronAPI
window.webAPI = {
    // File operations
    readFile: async (file) => {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = (e) => resolve({ success: true, content: e.target.result });
            reader.onerror = () => reject(new Error('Failed to read file'));
            reader.readAsText(file);
        });
    },
    
    processCSV: async (file) => {
        try {
            const content = await window.webAPI.readFile(file);
            if (content.success) {
                return await questionManager.parseCSVContent(content.content);
            }
            throw new Error('Failed to read file');
        } catch (error) {
            return { success: false, error: error.message };
        }
    },
    
    processCSVContent: async (csvContent) => {
        try {
            return await questionManager.parseCSVContent(csvContent);
        } catch (error) {
            return { success: false, error: error.message };
        }
    },
    
    // Quiz session management
    createSession: async (sessionData) => {
        try {
            const session = await questionManager.createSession(sessionData);
            return { success: true, session };
        } catch (error) {
            return { success: false, error: error.message };
        }
    },
    
    joinSession: async (sessionId) => {
        try {
            const session = await questionManager.getSession(sessionId);
            return { success: true, session };
        } catch (error) {
            return { success: false, error: error.message };
        }
    },
    
    getSessionResults: async (sessionId) => {
        try {
            const results = await questionManager.getSessionResults(sessionId);
            return { success: true, results };
        } catch (error) {
            return { success: false, error: error.message };
        }
    },
    
    // Question management
    addQuestion: async (question) => {
        try {
            const result = await database.addQuestion(question);
            return { success: true, id: result };
        } catch (error) {
            return { success: false, error: error.message };
        }
    },
    
    updateQuestion: async (id, question) => {
        try {
            await database.updateQuestion(id, question);
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    },
    
    deleteQuestion: async (id) => {
        try {
            await database.deleteQuestion(id);
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    },
    
    // Answer management
    addAnswer: async (sessionId, questionId, playerAnswer, isCorrect, pointsEarned, responseTime) => {
        try {
            const result = await database.addAnswer(sessionId, questionId, playerAnswer, isCorrect, pointsEarned, responseTime);
            return { success: true, id: result };
        } catch (error) {
            return { success: false, error: error.message };
        }
    },
    
    // Answer checking
    checkAnswer: async (questionId, userAnswer, strictness = 7) => {
        try {
            const question = await database.getQuestion(questionId);
            if (!question) {
                return false;
            }
            
            // Enhanced answer checking with strictness levels
            const correctAnswer = question.answer.toLowerCase().trim();
            const userAnswerLower = userAnswer.toLowerCase().trim();
            
            // Strategy 1: Exact match (always correct regardless of strictness)
            if (correctAnswer === userAnswerLower) {
                return true;
            }
            
            // Strategy 2: Check if user answer contains the correct answer or vice versa
            if (correctAnswer.includes(userAnswerLower) || userAnswerLower.includes(correctAnswer)) {
                // Higher strictness requires more precision
                if (strictness <= 5) return true;
                if (strictness <= 7 && userAnswerLower.length >= correctAnswer.length * 0.7) return true;
                if (strictness <= 9 && userAnswerLower.length >= correctAnswer.length * 0.8) return true;
                return false;
            }
            
            // Strategy 3: Handle common abbreviations and variations
            const variations = correctAnswer.split(/[,\s]+/);
            const userVariations = userAnswerLower.split(/[,\s]+/);
            
            // Remove common words that don't add meaning
            const commonWords = ['the', 'a', 'an', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with', 'by'];
            const filteredVariations = variations.filter(word => !commonWords.includes(word) && word.length > 1);
            const filteredUserVariations = userVariations.filter(word => !commonWords.includes(word) && word.length > 1);
            
            // Count matching words
            const matchCount = filteredUserVariations.filter(userVar => 
                filteredVariations.some(correctVar => 
                    correctVar.includes(userVar) || userVar.includes(correctVar) ||
                    // Handle common abbreviations (e.g., "US" vs "United States")
                    (userVar.length <= 3 && correctVar.startsWith(userVar)) ||
                    (correctVar.length <= 3 && userVar.startsWith(correctVar))
                )
            ).length;
            
            // Strictness-based matching threshold
            let requiredMatchRatio;
            if (strictness <= 3) requiredMatchRatio = 0.4;      // Very lenient
            else if (strictness <= 5) requiredMatchRatio = 0.5; // Lenient
            else if (strictness <= 7) requiredMatchRatio = 0.6; // Moderate
            else if (strictness <= 9) requiredMatchRatio = 0.7; // Strict
            else requiredMatchRatio = 0.8;                      // Very strict
            
            if (filteredUserVariations.length > 0 && matchCount / filteredUserVariations.length > requiredMatchRatio) {
                return true;
            }
            
            // Strategy 4: Handle common misspellings and typos
            const levenshteinDistance = (str1, str2) => {
                const matrix = [];
                for (let i = 0; i <= str2.length; i++) {
                    matrix[i] = [i];
                }
                for (let j = 0; j <= str1.length; j++) {
                    matrix[0][j] = j;
                }
                for (let i = 1; i <= str2.length; i++) {
                    for (let j = 1; j <= str1.length; j++) {
                        if (str2.charAt(i - 1) === str1.charAt(j - 1)) {
                            matrix[i][j] = matrix[i - 1][j - 1];
                        } else {
                            matrix[i][j] = Math.min(
                                matrix[i - 1][j - 1] + 1,
                                matrix[i][j - 1] + 1,
                                matrix[i - 1][j] + 1
                            );
                        }
                    }
                }
                return matrix[str2.length][str1.length];
            };
            
            // Strictness-based typo tolerance
            let maxTypoDistance;
            if (strictness <= 3) maxTypoDistance = 4;      // Very lenient
            else if (strictness <= 5) maxTypoDistance = 3; // Lenient
            else if (strictness <= 7) maxTypoDistance = 2; // Moderate
            else if (strictness <= 9) maxTypoDistance = 1; // Strict
            else maxTypoDistance = 0;                      // Very strict (no typos allowed)
            
            // Check if the answer is close enough
            if (correctAnswer.length <= 15) {
                const distance = levenshteinDistance(correctAnswer, userAnswerLower);
                if (distance <= maxTypoDistance) {
                    return true;
                }
            }
            
            return false;
        } catch (error) {
            console.error('Error checking answer:', error);
            return false;
        }
    },
    
    // Statistics and settings
    getStatistics: async () => {
        try {
            const stats = await database.getStatistics();
            return stats;
        } catch (error) {
            return { success: false, error: error.message };
        }
    },
    
    getQuestionSets: async () => {
        try {
            const sets = await database.getQuestionSets();
            return sets;
        } catch (error) {
            console.error('Error getting question sets:', error);
            return [];
        }
    },
    
    getCategories: async () => {
        try {
            const categories = await database.getCategories();
            return categories;
        } catch (error) {
            console.error('Error getting categories:', error);
            return [];
        }
    },
    
    getQuestionsByCategory: async (category) => {
        try {
            const questions = await database.getQuestionsByCategory(category);
            return questions;
        } catch (error) {
            console.error('Error getting questions by category:', error);
            return [];
        }
    },
    
    removeSampleQuestions: async () => {
        try {
            const result = await database.removeSampleQuestions();
            return result;
        } catch (error) {
            console.error('Error removing sample questions:', error);
            return { success: false, error: error.message };
        }
    },
    
    getSettings: async () => {
        try {
            const settings = await database.getSettings();
            return settings;
        } catch (error) {
            return { success: false, error: error.message };
        }
    },
    
    updateSetting: async (key, value) => {
        try {
            await database.updateSetting(key, value);
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    },
    
    // Legacy methods for backward compatibility
    loadQuestions: async () => {
        try {
            const questions = await database.getAllQuestions();
            return { success: true, questions };
        } catch (error) {
            return { success: false, error: error.message };
        }
    },
    
    getQuestions: async () => {
        try {
            const questions = await database.getAllQuestions();
            return { success: true, questions };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }
};

// Helper function to show errors
function showError(message) {
    const errorDiv = document.createElement('div');
    errorDiv.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: #ff4444;
        color: white;
        padding: 15px;
        border-radius: 5px;
        z-index: 10000;
        font-family: Arial, sans-serif;
    `;
    errorDiv.textContent = message;
    document.body.appendChild(errorDiv);
    
    setTimeout(() => {
        errorDiv.remove();
    }, 5000);
}
