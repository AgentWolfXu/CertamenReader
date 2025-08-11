# Certamen Reader v2

A modern, feature-rich quiz application built specifically for Certamen (a quizbowl variant) practice and competition. Built as a pure web application for maximum compatibility and easy deployment.

## Features

### 🎯 **Quiz Management**
- **Quick Start**: Begin practice sessions with 10 random questions
- **Custom Quizzes**: Create personalized quizzes with specific categories, difficulty levels, and question counts
- **Multiple Question Types**: Support for tossup and bonus questions
- **Difficulty Levels**: 5 difficulty levels from Easy (1) to Master (5)

### 📚 **Question Categories**
- History, Science, Literature, Geography, Arts
- Philosophy, Religion, Mythology, Social Science
- Current Events, Trash (pop culture)

### ⚡ **Smart Answer Checking**
- **Fuzzy Matching**: Handles common misspellings and typos
- **Abbreviation Support**: Recognizes common abbreviations (e.g., "US" vs "United States")
- **Partial Matching**: Accepts answers that contain key elements
- **Levenshtein Distance**: Allows for 1-2 character differences in short answers

### 📊 **Progress Tracking**
- **Session Statistics**: Track performance across multiple quiz sessions
- **Performance Metrics**: Accuracy, response time, and score tracking
- **Streak Counter**: Monitor consecutive correct answers
- **Historical Data**: View progress over time

### ⚙️ **Customizable Settings**
- **Quiz Preferences**: Default question count, difficulty, and categories
- **Timer Settings**: Configurable question time limits (15s to 60s)
- **Appearance**: Dark/Light themes and font size options
- **Keyboard Shortcuts**: Enable/disable keyboard navigation

### 📁 **Data Import**
- **CSV Support**: Import custom question sets from CSV files
- **Flexible Format**: Handles various CSV column naming conventions
- **Bulk Import**: Process large question databases efficiently

## Installation

### Prerequisites
- A modern web browser (Chrome, Firefox, Safari, Edge)
- Python 3 (for local development server)

### Setup
1. Clone the repository:
```bash
git clone <repository-url>
cd certamen-reader-v2
```

2. Start the application:
```bash
# Using Python's built-in server
python3 -m http.server 8000

# Or using npm (if you have Node.js installed)
npm start
```

3. Open your browser and navigate to:
```
http://localhost:8000
```

### Alternative Setup
You can also open the `index.html` file directly in your browser, though some features may be limited due to CORS restrictions.

## Usage

### Starting a Quiz
1. **Quick Start**: Click "Quick Start" for an immediate 10-question practice session
2. **Custom Quiz**: Use "Custom Quiz" to configure specific parameters
3. **Import Questions**: Upload CSV files to expand your question database

### Answering Questions
- Type your answer in the text input field
- Press Enter or click Submit to answer
- Use Space to advance to the next question after feedback
- Press Escape to end the quiz early

### Keyboard Shortcuts
- `Enter` - Submit answer
- `Space` - Next question (when feedback is shown)
- `Escape` - End quiz

### CSV Import Format
Your CSV should include these columns:
```csv
question,answer,category,difficulty,type,points
"What is the capital of France?","Paris","Geography",2,"tossup",10
```

## Architecture

### Frontend
- **HTML5**: Semantic markup with modern web standards
- **CSS3**: Responsive design with CSS Grid and Flexbox
- **Vanilla JavaScript**: No framework dependencies for optimal performance

### Backend
- **IndexedDB**: Browser-based database for local storage
- **File API**: Browser-native file handling for CSV imports
- **Service Workers**: Optional offline support (future enhancement)

### Key Components
- `main.js`: Application initialization and web API setup
- `renderer.js`: Frontend logic and UI interactions
- `database.js`: IndexedDB operations and schema
- `questionManager.js`: Quiz session management and CSV processing
- `index.html`: Main application interface

## Database Schema

### Questions Table
- `id`: Unique identifier
- `text`: Question content
- `answer`: Correct answer
- `category`: Question category
- `difficulty`: Difficulty level (1-5)
- `type`: Question type (tossup/bonus)
- `points`: Point value
- `created_at`: Creation timestamp

### Sessions Table
- `id`: Session identifier
- `name`: Session name
- `status`: Current status (waiting/active/completed)
- `total_questions`: Number of questions in session
- `current_question_index`: Current question position

### Answers Table
- `session_id`: Associated session
- `question_id`: Associated question
- `player_answer`: User's response
- `is_correct`: Answer correctness
- `points_earned`: Points awarded
- `response_time_ms`: Time to answer

## Browser Compatibility

This application works in all modern browsers that support:
- ES6+ JavaScript features
- IndexedDB API
- File API
- CSS Grid and Flexbox

## Contributing

1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Add tests if applicable
5. Submit a pull request

## License

MIT License - see LICENSE file for details

## Support

For questions, issues, or feature requests, please open an issue on GitHub.

---

**Built with ❤️ for the Certamen community**
