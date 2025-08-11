class QuestionManager {
  constructor(database) {
    this.database = database;
    this.currentSessions = new Map(); // sessionId -> session data
  }

  async parseCSV(filePath) {
    // This method is kept for compatibility but will not work in web version
    // Use parseCSVContent instead
    throw new Error('File path parsing not supported in web version. Use parseCSVContent with file content instead.');
  }

  async parseCSVContent(csvContent) {
    return new Promise(async (resolve, reject) => {
      try {
        const questions = [];
        const lines = csvContent.split('\n');
        const headers = lines[0].split(',').map(h => h.trim().toLowerCase());
        
        for (let i = 1; i < lines.length; i++) {
          if (lines[i].trim()) {
            const values = lines[i].split(',').map(v => v.trim());
            const row = {};
            headers.forEach((header, index) => {
              row[header] = values[index] || '';
            });
            
            const question = this.parseCSVRow(row);
            if (question) {
              questions.push(question);
            }
          }
        }
        
        // Add questions to database
        const questionIds = [];
        for (const question of questions) {
          const id = await this.database.addQuestion(question);
          questionIds.push(id);
        }
        
        resolve({ success: true, count: questions.length, questionIds });
      } catch (error) {
        reject(error);
      }
    });
  }

  parseCSVRow(row) {
    // Try to detect CSV format and parse accordingly
    let question = {};
    
    // Common CSV column names
    if (row.question && row.answer) {
      question.text = row.question;
      question.answer = row.answer;
    } else if (row.text && row.answer) {
      question.text = row.text;
      question.answer = row.answer;
    } else if (row.tossup && row.answer) {
      question.text = row.tossup;
      question.answer = row.answer;
      question.type = 'tossup';
    } else if (row.bonus && row.answer) {
      question.text = row.bonus;
      question.answer = row.answer;
      question.type = 'bonus';
    } else {
      // Try to infer from first two columns
      const keys = Object.keys(row);
      if (keys.length >= 2) {
        question.text = row[keys[0]];
        question.answer = row[keys[1]];
      } else {
        return null; // Invalid row
      }
    }
    
    // Set additional properties if available
    if (row.category) question.category = row.category;
    if (row.difficulty) question.difficulty = parseInt(row.difficulty) || 1;
    if (row.type) question.type = row.type;
    if (row.points) question.points = parseInt(row.points) || 10;
    
    // Set defaults
    question.category = question.category || 'General';
    question.difficulty = question.difficulty || 1;
    question.type = question.type || 'tossup';
    question.points = question.points || 10;
    
    return question;
  }

  async getAllQuestions() {
    return await this.database.getAllQuestions();
  }

  async getQuestionsByCategory(category) {
    return await this.database.getQuestionsByCategory(category);
  }

  async createSession(settings) {
    try {
      let questions = [];
      
      if (settings.category && settings.category !== 'All') {
        questions = await this.database.getQuestionsByCategory(settings.category);
      } else {
        questions = await this.database.getAllQuestions();
      }
      
      // Apply difficulty filter
      if (settings.difficulty && settings.difficulty !== 'All') {
        questions = questions.filter(q => q.difficulty === parseInt(settings.difficulty));
      }
      
      // Apply type filter
      if (settings.type && settings.type !== 'All') {
        questions = questions.filter(q => q.type === settings.type);
      }
      
      // Shuffle questions
      questions = this.shuffleArray(questions);
      
      // Limit number of questions
      if (settings.questionCount && settings.questionCount > 0) {
        questions = questions.slice(0, parseInt(settings.questionCount));
      }
      
      if (questions.length === 0) {
        throw new Error('No questions found matching the selected criteria');
      }
      
      // Create session
      const sessionId = await this.database.createSession(settings.sessionName, questions.map(q => q.id));
      
      const session = {
        id: sessionId,
        name: settings.sessionName,
        questions: questions,
        currentQuestionIndex: 0,
        status: 'active',
        startTime: Date.now()
      };
      
      this.currentSessions.set(sessionId, session);
      
      // Update database session status
      await this.database.updateSessionStatus(sessionId, 'active', questions[0].id, 0);
      
      return session;
    } catch (error) {
      console.error('Error creating session:', error);
      throw error;
    }
  }

  async getNextQuestion(sessionId) {
    const session = this.currentSessions.get(sessionId);
    if (!session) {
      throw new Error('Session not found');
    }
    
    if (session.currentQuestionIndex >= session.questions.length) {
      // Session completed
      await this.database.updateSessionStatus(sessionId, 'completed');
      return null;
    }
    
    const question = session.questions[session.currentQuestionIndex];
    session.currentQuestionIndex++;
    
    // Update database
    await this.database.updateSessionStatus(
      sessionId, 
      'active', 
      question.id, 
      session.currentQuestionIndex
    );
    
    return question;
  }

  async submitAnswer(sessionId, questionId, playerAnswer, isCorrect) {
    try {
      const session = this.currentSessions.get(sessionId);
      if (!session) {
        throw new Error('Session not found');
      }
      
      const question = session.questions.find(q => q.id === questionId);
      if (!question) {
        throw new Error('Question not found');
      }
      
      // Calculate points
      let pointsEarned = 0;
      if (isCorrect) {
        pointsEarned = question.points || 10;
      }
      
      // Add answer to database
      const answerId = await this.database.addAnswer(
        sessionId,
        questionId,
        playerAnswer,
        isCorrect,
        pointsEarned,
        0 // response time not implemented in this version
      );
      
      return {
        success: true,
        answerId: answerId,
        pointsEarned: pointsEarned,
        correctAnswer: question.answer
      };
    } catch (error) {
      console.error('Error submitting answer:', error);
      throw error;
    }
  }

  async getSessionResults(sessionId) {
    try {
      const results = await this.database.getSessionResults(sessionId);
      return results;
    } catch (error) {
      console.error('Error getting session results:', error);
      throw error;
    }
  }

  shuffleArray(array) {
    const shuffled = [...array];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    return shuffled;
  }

  async getSession(sessionId) {
    try {
      const session = await this.database.getSession(sessionId);
      if (session) {
        // Get questions for this session
        const questions = await this.database.getQuestionsByIds(session.question_ids || []);
        return {
          ...session,
          questions: questions
        };
      }
      return null;
    } catch (error) {
      console.error('Error getting session:', error);
      return null;
    }
  }

  async getStatistics() {
    try {
      return await this.database.getStatistics();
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

  async closeSession(sessionId) {
    try {
      await this.database.updateSessionStatus(sessionId, 'completed');
      this.currentSessions.delete(sessionId);
      return { success: true };
    } catch (error) {
      console.error('Error closing session:', error);
      return { success: false, error: error.message };
    }
  }
}

module.exports = QuestionManager;
