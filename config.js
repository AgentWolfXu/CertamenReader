module.exports = {
    // Development settings
    development: {
        debug: true,
        devTools: true,
        logLevel: 'debug'
    },
    
    // Production settings
    production: {
        debug: false,
        devTools: false,
        logLevel: 'error'
    },
    
    // Database settings
    database: {
        filename: 'certamen.db',
        timeout: 30000
    },
    
    // Quiz settings
    quiz: {
        defaultQuestionCount: 10,
        defaultDifficulty: 2,
        defaultCategory: '',
        defaultQuestionType: '',
        questionTimeLimit: 30,
        showTimer: true
    },
    
    // UI settings
    ui: {
        theme: 'dark',
        fontSize: 'medium',
        enableShortcuts: true
    }
};
