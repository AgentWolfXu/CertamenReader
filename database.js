class Database {
  constructor() {
    this.dbName = 'CertamenDB';
    this.dbVersion = 1;
    this.db = null;
  }

  async init() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.dbVersion);
      
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
      };
      
      request.onupgradeneeded = (event) => {
        const db = event.target.result;
        
        // Create questions table
        if (!db.objectStoreNames.contains('questions')) {
          const questionsStore = db.createObjectStore('questions', { keyPath: 'id', autoIncrement: true });
          questionsStore.createIndex('category', 'category', { unique: false });
          questionsStore.createIndex('type', 'type', { unique: false });
        }
        
        // Create sessions table
        if (!db.objectStoreNames.contains('sessions')) {
          const sessionsStore = db.createObjectStore('sessions', { keyPath: 'id', autoIncrement: true });
          sessionsStore.createIndex('status', 'status', { unique: false });
        }
        
        // Create answers table
        if (!db.objectStoreNames.contains('answers')) {
          const answersStore = db.createObjectStore('answers', { keyPath: 'id', autoIncrement: true });
          answersStore.createIndex('sessionId', 'sessionId', { unique: false });
          answersStore.createIndex('questionId', 'questionId', { unique: false });
        }
        
        // Create settings table
        if (!db.objectStoreNames.contains('settings')) {
          const settingsStore = db.createObjectStore('settings', { keyPath: 'key' });
        }
      };
    });
  }

  async createTables() {
    // Tables are created in init() via onupgradeneeded
    return Promise.resolve();
  }

  async addSampleQuestions() {
    const sampleQuestions = [
      {
        text: "What is the capital of France?",
        answer: "Paris",
        category: "Geography",
        difficulty: 1,
        type: "tossup",
        points: 10
      },
      {
        text: "Who wrote 'Romeo and Juliet'?",
        answer: "William Shakespeare",
        category: "Literature",
        difficulty: 1,
        type: "tossup",
        points: 10
      },
      {
        text: "What is the chemical symbol for gold?",
        answer: "Au",
        category: "Science",
        difficulty: 1,
        type: "tossup",
        points: 10
      }
    ];

    for (const question of sampleQuestions) {
      await this.addQuestion(question);
    }
  }

  async addQuestion(question) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['questions'], 'readwrite');
      const store = transaction.objectStore('questions');
      
      const questionData = {
        ...question,
        created_at: new Date().toISOString()
      };
      
      const request = store.add(questionData);
      
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async getAllQuestions() {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['questions'], 'readonly');
      const store = transaction.objectStore('questions');
      const request = store.getAll();
      
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async getQuestion(id) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['questions'], 'readonly');
      const store = transaction.objectStore('questions');
      const request = store.get(id);
      
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async getQuestionsByIds(ids) {
    const questions = [];
    for (const id of ids) {
      const question = await this.getQuestion(id);
      if (question) questions.push(question);
    }
    return questions;
  }

  async getQuestionsByCategory(category) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['questions'], 'readonly');
      const store = transaction.objectStore('questions');
      const index = store.index('category');
      const request = index.getAll(category);
      
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async getQuestionsByFilters(filters = {}) {
    let questions = await this.getAllQuestions();
    
    if (filters.category) {
      questions = questions.filter(q => q.category === filters.category);
    }
    
    if (filters.type) {
      questions = questions.filter(q => q.type === filters.type);
    }
    
    if (filters.difficulty) {
      questions = questions.filter(q => q.difficulty === filters.difficulty);
    }
    
    if (filters.search) {
      const searchTerm = filters.search.toLowerCase();
      questions = questions.filter(q => 
        q.text.toLowerCase().includes(searchTerm) || 
        q.answer.toLowerCase().includes(searchTerm)
      );
    }
    
    return questions;
  }

  async createSession(name, questionIds = []) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['sessions'], 'readwrite');
      const store = transaction.objectStore('sessions');
      
      const sessionData = {
        name,
        status: 'waiting',
        current_question_id: null,
        total_questions: questionIds.length,
        current_question_index: 0,
        question_ids: questionIds,
        created_at: new Date().toISOString()
      };
      
      const request = store.add(sessionData);
      
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async getSession(sessionId) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['sessions'], 'readonly');
      const store = transaction.objectStore('sessions');
      const request = store.get(sessionId);
      
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async updateSessionStatus(sessionId, status, currentQuestionId = null, currentIndex = 0) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['sessions'], 'readwrite');
      const store = transaction.objectStore('sessions');
      
      store.get(sessionId).onsuccess = (event) => {
        const session = event.target.result;
        if (session) {
          session.status = status;
          session.current_question_id = currentQuestionId;
          session.current_question_index = currentIndex;
          
          const updateRequest = store.put(session);
          updateRequest.onsuccess = () => resolve();
          updateRequest.onerror = () => reject(updateRequest.error);
        } else {
          reject(new Error('Session not found'));
        }
      };
    });
  }

  async addAnswer(sessionId, questionId, playerAnswer, isCorrect, pointsEarned, responseTime) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['answers'], 'readwrite');
      const store = transaction.objectStore('answers');
      
      const answerData = {
        sessionId,
        questionId,
        player_answer: playerAnswer,
        is_correct: isCorrect,
        points_earned: pointsEarned,
        response_time_ms: responseTime,
        created_at: new Date().toISOString()
      };
      
      const request = store.add(answerData);
      
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async getSessionResults(sessionId) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['answers'], 'readonly');
      const store = transaction.objectStore('answers');
      const index = store.index('sessionId');
      const request = index.getAll(sessionId);
      
      request.onsuccess = async () => {
        const answers = request.result;
        const results = {
          total_questions: answers.length,
          correct_answers: answers.filter(a => a.is_correct).length,
          total_points: answers.reduce((sum, a) => sum + a.points_earned, 0),
          average_response_time: answers.reduce((sum, a) => sum + (a.response_time_ms || 0), 0) / answers.length,
          answers: answers
        };
        resolve(results);
      };
      request.onerror = () => reject(request.error);
    });
  }

  async getStatistics() {
    try {
      const questions = await this.getAllQuestions();
      const answers = await this.getAllAnswers();
      
      const totalQuestions = questions.length;
      const totalAnswers = answers.length;
      const correctAnswers = answers.filter(a => a.is_correct).length;
      const accuracy = totalAnswers > 0 ? (correctAnswers / totalAnswers * 100).toFixed(1) : 0;
      
      const categoryStats = {};
      questions.forEach(q => {
        if (!categoryStats[q.category]) {
          categoryStats[q.category] = { count: 0, correct: 0 };
        }
        categoryStats[q.category].count++;
      });
      
      answers.forEach(a => {
        const question = questions.find(q => q.id === a.questionId);
        if (question && categoryStats[question.category]) {
          if (a.is_correct) {
            categoryStats[question.category].correct++;
          }
        }
      });
      
      return {
        total_questions: totalQuestions,
        total_answers: totalAnswers,
        correct_answers: correctAnswers,
        accuracy: accuracy,
        category_stats: categoryStats
      };
    } catch (error) {
      console.error('Error getting statistics:', error);
      return {
        total_questions: 0,
        total_answers: 0,
        correct_answers: 0,
        accuracy: 0,
        category_stats: {}
      };
    }
  }

  async getAllAnswers() {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['answers'], 'readonly');
      const store = transaction.objectStore('answers');
      const request = store.getAll();
      
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }

  async getQuestionSets() {
    const questions = await this.getAllQuestions();
    const sets = {};
    
    questions.forEach(q => {
      if (!sets[q.category]) {
        sets[q.category] = {
          id: q.category,
          name: q.category,
          question_count: 0,
          difficulty: 0
        };
      }
      sets[q.category].question_count++;
      sets[q.category].difficulty += q.difficulty || 1;
    });
    
    return Object.values(sets).map(set => ({
      ...set,
      difficulty: Math.round(set.difficulty / set.question_count)
    }));
  }

  async getCategories() {
    const questions = await this.getAllQuestions();
    const categories = {};
    
    questions.forEach(q => {
      if (q.category) {
        if (!categories[q.category]) {
          categories[q.category] = {
            name: q.category,
            count: 0,
            icon: this.getCategoryIcon(q.category)
          };
        }
        categories[q.category].count++;
      }
    });
    
    return Object.values(categories).sort((a, b) => b.count - a.count);
  }

  getCategoryIcon(categoryName) {
    const icons = {
      'Geography': '🌍',
      'History': '📚',
      'Literature': '📖',
      'Science': '🔬',
      'Math': '📐',
      'Art': '🎨',
      'Music': '🎵',
      'Sports': '⚽',
      'Politics': '🏛️',
      'Religion': '⛪',
      'Mythology': '🏺',
      'Philosophy': '🤔'
    };
    return icons[categoryName] || '❓';
  }

  async updateQuestion(id, question) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['questions'], 'readwrite');
      const store = transaction.objectStore('questions');
      
      store.get(id).onsuccess = (event) => {
        const existingQuestion = event.target.result;
        if (existingQuestion) {
          const updatedQuestion = {
            ...existingQuestion,
            ...question,
            updated_at: new Date().toISOString()
          };
          
          const updateRequest = store.put(updatedQuestion);
          updateRequest.onsuccess = () => resolve();
          updateRequest.onerror = () => reject(updateRequest.error);
        } else {
          reject(new Error('Question not found'));
        }
      };
    });
  }

  async deleteQuestion(id) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['questions'], 'readwrite');
      const store = transaction.objectStore('questions');
      const request = store.delete(id);
      
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async getSettings() {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['settings'], 'readonly');
      const store = transaction.objectStore('settings');
      const request = store.getAll();
      
      request.onsuccess = () => {
        const settings = {};
        request.result.forEach(setting => {
          settings[setting.key] = setting.value;
        });
        resolve(settings);
      };
      request.onerror = () => reject(request.error);
    });
  }

  async updateSetting(key, value) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['settings'], 'readwrite');
      const store = transaction.objectStore('settings');
      
      const settingData = {
        key,
        value: value.toString(),
        updated_at: new Date().toISOString()
      };
      
      const request = store.put(settingData);
      
      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }

  async removeSampleQuestions() {
    try {
      const questions = await this.getAllQuestions();
      const sampleQuestions = questions.filter(q => 
        q.text.includes('capital of France') ||
        q.text.includes('Romeo and Juliet') ||
        q.text.includes('chemical symbol for gold')
      );
      
      for (const question of sampleQuestions) {
        await this.deleteQuestion(question.id);
      }
      
      return { success: true, removed: sampleQuestions.length };
    } catch (error) {
      return { success: false, error: error.message };
    }
  }

  async close() {
    if (this.db) {
      this.db.close();
    }
  }
}

module.exports = Database;
