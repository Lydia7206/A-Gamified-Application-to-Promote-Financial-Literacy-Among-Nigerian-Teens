const mysql = require('mysql2');
const bcrypt = require('bcrypt');

console.log('🔨 Creating tables and adding data...\n');

const connection = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '',
    database: 'finwise_kids'
});

connection.connect(async (err) => {
    if (err) {
        console.log('ERROR:', err.message);
        process.exit(1);
    }

    console.log('✅ Connected!\n');

    const queries = [
        // Create tables
        `CREATE TABLE IF NOT EXISTS parents (
            id INT AUTO_INCREMENT PRIMARY KEY,
            full_name VARCHAR(255) NOT NULL,
            email VARCHAR(255) UNIQUE NOT NULL,
            phone VARCHAR(20) NOT NULL,
            address TEXT NOT NULL,
            location_lat DECIMAL(10, 8) DEFAULT 9.0765,
            location_lng DECIMAL(11, 8) DEFAULT 7.3986,
            password VARCHAR(255) NOT NULL,
            balance DECIMAL(10, 2) DEFAULT 50000.00,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )`,
        
        `CREATE TABLE IF NOT EXISTS children (
            id INT AUTO_INCREMENT PRIMARY KEY,
            parent_id INT NOT NULL,
            full_name VARCHAR(255) NOT NULL,
            age INT NOT NULL,
            password VARCHAR(255) NOT NULL,
            main_balance DECIMAL(10, 2) DEFAULT 0.00,
            savings_balance DECIMAL(10, 2) DEFAULT 0.00,
            quiz_streak INT DEFAULT 0,
            total_quiz_score INT DEFAULT 0,
            last_quiz_date DATE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (parent_id) REFERENCES parents(id) ON DELETE CASCADE
        )`,
        
        `CREATE TABLE IF NOT EXISTS chores (
            id INT AUTO_INCREMENT PRIMARY KEY,
            parent_id INT NOT NULL,
            child_id INT NOT NULL,
            description TEXT NOT NULL,
            amount DECIMAL(10, 2) NOT NULL,
            status ENUM('pending', 'completed', 'approved') DEFAULT 'pending',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            completed_at TIMESTAMP NULL,
            approved_at TIMESTAMP NULL,
            FOREIGN KEY (parent_id) REFERENCES parents(id) ON DELETE CASCADE,
            FOREIGN KEY (child_id) REFERENCES children(id) ON DELETE CASCADE
        )`,
        
        `CREATE TABLE IF NOT EXISTS transactions (
            id INT AUTO_INCREMENT PRIMARY KEY,
            user_id INT NOT NULL,
            user_type ENUM('child', 'parent') DEFAULT 'child',
            transaction_type ENUM('allowance', 'chore', 'quiz', 'savings_deposit', 'savings_withdrawal') NOT NULL,
            amount DECIMAL(10, 2) NOT NULL,
            description TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (user_id) REFERENCES children(id) ON DELETE CASCADE
        )`,
        
        `CREATE TABLE IF NOT EXISTS quizzes (
            id INT AUTO_INCREMENT PRIMARY KEY,
            question TEXT NOT NULL,
            option_a VARCHAR(255) NOT NULL,
            option_b VARCHAR(255) NOT NULL,
            option_c VARCHAR(255) NOT NULL,
            option_d VARCHAR(255) NOT NULL,
            correct_answer ENUM('A', 'B', 'C', 'D') NOT NULL,
            explanation TEXT NOT NULL,
            difficulty ENUM('easy', 'medium', 'hard') DEFAULT 'easy',
            reward_amount DECIMAL(10, 2) DEFAULT 50.00
        )`,
        
        `CREATE TABLE IF NOT EXISTS quiz_attempts (
            id INT AUTO_INCREMENT PRIMARY KEY,
            child_id INT NOT NULL,
            quiz_id INT NOT NULL,
            user_answer ENUM('A', 'B', 'C', 'D') NOT NULL,
            is_correct BOOLEAN NOT NULL,
            completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (child_id) REFERENCES children(id) ON DELETE CASCADE,
            FOREIGN KEY (quiz_id) REFERENCES quizzes(id) ON DELETE CASCADE
        )`,
        
        `CREATE TABLE IF NOT EXISTS savings_goals (
            id INT AUTO_INCREMENT PRIMARY KEY,
            child_id INT NOT NULL,
            goal_name VARCHAR(255) NOT NULL,
            target_amount DECIMAL(10, 2) NOT NULL,
            current_amount DECIMAL(10, 2) DEFAULT 0.00,
            deadline DATE,
            status ENUM('active', 'completed') DEFAULT 'active',
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (child_id) REFERENCES children(id) ON DELETE CASCADE
        )`,
        
        `CREATE TABLE IF NOT EXISTS notifications (
            id INT AUTO_INCREMENT PRIMARY KEY,
            parent_id INT NOT NULL,
            child_id INT NOT NULL,
            message TEXT NOT NULL,
            is_read BOOLEAN DEFAULT FALSE,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY (parent_id) REFERENCES parents(id) ON DELETE CASCADE,
            FOREIGN KEY (child_id) REFERENCES children(id) ON DELETE CASCADE
        )`
    ];

    // Execute all table creation queries
    for (let i = 0; i < queries.length; i++) {
        await executeQuery(queries[i]);
        console.log(`✅ Table ${i + 1}/8 created`);
    }

    console.log('\n📝 Adding demo data...\n');

    // Hash passwords
    const parentPass = await bcrypt.hash('Parent123!', 10);
    const childPass = await bcrypt.hash('Child123!', 10);

    // Insert demo parent
    await executeQuery(
        'INSERT INTO parents (full_name, email, phone, address, password) VALUES (?, ?, ?, ?, ?)',
        ['Demo Parent', 'parent@demo.com', '+234-801-234-5678', '123 Main Street, Abuja', parentPass]
    );
    console.log('✅ Demo parent added');

    // Insert demo children
    await executeQuery(
        'INSERT INTO children (parent_id, full_name, age, password, main_balance, savings_balance, quiz_streak, total_quiz_score) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [1, 'John Demo', 12, childPass, 1500.00, 2000.00, 5, 450]
    );
    console.log('✅ Demo child 1 added');

    await executeQuery(
        'INSERT INTO children (parent_id, full_name, age, password, main_balance, savings_balance, quiz_streak, total_quiz_score) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [1, 'Jane Demo', 15, childPass, 800.00, 1500.00, 3, 320]
    );
    console.log('✅ Demo child 2 added');

    // Insert quiz questions
    const quizzes = [
        ['What does it mean to "save money"?', 'Spend it all now', 'Keep it for future use', 'Give it away', 'Hide it', 'B', 'Saving means keeping money for future needs.', 'easy', 50],
        ['What is a budget?', 'A plan for spending money', 'A bank', 'A credit card', 'A loan', 'A', 'A budget helps you plan spending.', 'easy', 50],
        ['If you earn ₦500 and save ₦100, how much can you spend?', '₦500', '₦100', '₦400', '₦600', 'C', 'Subtract savings: ₦500 - ₦100 = ₦400.', 'easy', 50],
        ['What is interest?', 'Money you borrow', 'Money the bank pays you', 'A loan', 'A fee', 'B', 'Interest is money banks pay for saving.', 'medium', 75],
        ['Why save money?', 'To waste it', 'For emergencies and goals', 'Because others do', 'To show off', 'B', 'Saving helps with emergencies and goals.', 'easy', 50]
    ];

    for (const quiz of quizzes) {
        await executeQuery(
            'INSERT INTO quizzes (question, option_a, option_b, option_c, option_d, correct_answer, explanation, difficulty, reward_amount) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
            quiz
        );
    }
    console.log('✅ 5 quiz questions added\n');

    console.log('🎉 COMPLETE!\n');
    console.log('📱 Demo Accounts:');
    console.log('   Parent: parent@demo.com / Parent123!');
    console.log('   Child: John Demo / Child123!\n');
    console.log('▶️  Now run: npm start\n');

    connection.end();
});

function executeQuery(sql, params = []) {
    return new Promise((resolve, reject) => {
        connection.query(sql, params, (err, results) => {
            if (err) reject(err);
            else resolve(results);
        });
    });
}