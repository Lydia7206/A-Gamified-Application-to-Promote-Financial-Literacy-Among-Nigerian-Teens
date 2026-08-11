// server.js - Main Server File
// This is the entry point of your backend application

// ========================================
// IMPORT REQUIRED MODULES
// ========================================
const express = require('express');           // Web framework for Node.js
const session = require('express-session');   // For managing user sessions (login state)
const bcrypt = require('bcrypt');            // For hashing passwords securely
const cors = require('cors');                // For allowing frontend to communicate with backend
const bodyParser = require('body-parser');   // For parsing request data
const path = require('path');                // For handling file paths
const db = require('./database');            // Our database connection

// ========================================
// CREATE EXPRESS APP
// ========================================
const app = express();
const PORT = 3000; // The port your server will run on (http://localhost:3000)

// ========================================
// MIDDLEWARE SETUP
// ========================================
// Middleware are functions that process requests before they reach your routes

// Parse JSON data from requests
app.use(bodyParser.json());
app.use(bodyParser.urlencoded({ extended: true }));

// Enable CORS (allows your frontend to talk to backend)
app.use(cors({
    origin: 'http://localhost:3000', // Your frontend URL
    credentials: true                 // Allow cookies/sessions
}));

// Serve static files (HTML, CSS, JS) from the 'public' folder
app.use(express.static('public'));

// Setup session management (tracks if users are logged in)
app.use(session({
    secret: 'finwise_secret_key_2025',  // Secret key for encrypting session data
    resave: false,                       // Don't save session if unchanged
    saveUninitialized: false,           // Don't create session until something is stored
    cookie: { 
        secure: false,                  // Set to true if using HTTPS
        maxAge: 24 * 60 * 60 * 1000    // Session expires after 24 hours
    }
}));

// ========================================
// AUTHENTICATION ROUTES
// ========================================

// PARENT REGISTRATION
// This route handles when a parent signs up
app.post('/api/auth/parent/register', async (req, res) => {
    try {
        const { fullName, email, phone, address, password } = req.body;
        
        // Validate that all fields are provided
        if (!fullName || !email || !phone || !address || !password) {
            return res.status(400).json({ error: 'All fields are required' });
        }

        // Check if email already exists
        const [existingParent] = await db.query(
            'SELECT id FROM parents WHERE email = ?',
            [email]
        );
        
        if (existingParent.length > 0) {
            return res.status(400).json({ error: 'Email already registered' });
        }

        // Hash the password (never store plain passwords!)
        const hashedPassword = await bcrypt.hash(password, 10);

        // Insert new parent into database
        const [result] = await db.query(
            'INSERT INTO parents (full_name, email, phone, address, password) VALUES (?, ?, ?, ?, ?)',
            [fullName, email, phone, address, hashedPassword]
        );

        // Store parent info in session (log them in)
        req.session.userId = result.insertId;
        req.session.userType = 'parent';
        req.session.userName = fullName;

        res.json({ 
            success: true, 
            message: 'Parent registered successfully',
            parentId: result.insertId 
        });
    } catch (error) {
        console.error('Parent registration error:', error);
        res.status(500).json({ error: 'Registration failed' });
    }
});

// PARENT LOGIN
app.post('/api/auth/parent/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        // Find parent by email
        const [parents] = await db.query(
            'SELECT * FROM parents WHERE email = ?',
            [email]
        );

        if (parents.length === 0) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        const parent = parents[0];

        // Compare provided password with hashed password
        const passwordMatch = await bcrypt.compare(password, parent.password);

        if (!passwordMatch) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        // Store parent info in session
        req.session.userId = parent.id;
        req.session.userType = 'parent';
        req.session.userName = parent.full_name;

        res.json({ 
            success: true,
            message: 'Login successful',
            parentId: parent.id,
            name: parent.full_name
        });
    } catch (error) {
        console.error('Parent login error:', error);
        res.status(500).json({ error: 'Login failed' });
    }
});

// CHILD REGISTRATION (by parent)
app.post('/api/auth/child/register', async (req, res) => {
    try {
        // Check if parent is logged in
        if (!req.session.userId || req.session.userType !== 'parent') {
            return res.status(401).json({ error: 'Parent must be logged in' });
        }

        const { fullName, age, password } = req.body;
        const parentId = req.session.userId;

        // Validate fields
        if (!fullName || !age || !password) {
            return res.status(400).json({ error: 'All fields are required' });
        }

        // Hash child's password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Insert child into database
        const [result] = await db.query(
            'INSERT INTO children (parent_id, full_name, age, password) VALUES (?, ?, ?, ?)',
            [parentId, fullName, age, hashedPassword]
        );

        res.json({ 
            success: true,
            message: 'Child registered successfully',
            childId: result.insertId
        });
    } catch (error) {
        console.error('Child registration error:', error);
        res.status(500).json({ error: 'Registration failed' });
    }
});

// CHILD LOGIN
app.post('/api/auth/child/login', async (req, res) => {
    try {
        const { fullName, password } = req.body;

        // Find child by full name
        const [children] = await db.query(
            'SELECT * FROM children WHERE full_name = ?',
            [fullName]
        );

        if (children.length === 0) {
            return res.status(401).json({ error: 'Invalid name or password' });
        }

        const child = children[0];

        // Compare password
        const passwordMatch = await bcrypt.compare(password, child.password);

        if (!passwordMatch) {
            return res.status(401).json({ error: 'Invalid name or password' });
        }

        // Store child info in session
        req.session.userId = child.id;
        req.session.userType = 'child';
        req.session.userName = child.full_name;
        req.session.parentId = child.parent_id;

        res.json({ 
            success: true,
            message: 'Login successful',
            childId: child.id,
            name: child.full_name
        });
    } catch (error) {
        console.error('Child login error:', error);
        res.status(500).json({ error: 'Login failed' });
    }
});

// LOGOUT
app.post('/api/auth/logout', (req, res) => {
    req.session.destroy((err) => {
        if (err) {
            return res.status(500).json({ error: 'Logout failed' });
        }
        res.json({ success: true, message: 'Logged out successfully' });
    });
});

// CHECK SESSION (to see if user is logged in)
app.get('/api/auth/session', (req, res) => {
    if (req.session.userId) {
        res.json({
            loggedIn: true,
            userType: req.session.userType,
            userId: req.session.userId,
            userName: req.session.userName
        });
    } else {
        res.json({ loggedIn: false });
    }
});

// ========================================
// PARENT ROUTES
// ========================================

// GET PARENT DASHBOARD DATA
app.get('/api/parent/dashboard', async (req, res) => {
    try {
        if (!req.session.userId || req.session.userType !== 'parent') {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const parentId = req.session.userId;

        // Get parent info
        const [parent] = await db.query('SELECT * FROM parents WHERE id = ?', [parentId]);
        
        // Get all children
        const [children] = await db.query('SELECT * FROM children WHERE parent_id = ?', [parentId]);
        
        // Get notifications
        const [notifications] = await db.query(
            'SELECT n.*, c.full_name as child_name FROM notifications n JOIN children c ON n.child_id = c.id WHERE n.parent_id = ? ORDER BY n.created_at DESC LIMIT 10',
            [parentId]
        );

        res.json({
            parent: parent[0],
            children: children,
            notifications: notifications
        });
    } catch (error) {
        console.error('Dashboard error:', error);
        res.status(500).json({ error: 'Failed to load dashboard' });
    }
});

// SEND ALLOWANCE
app.post('/api/parent/send-allowance', async (req, res) => {
    try {
        if (!req.session.userId || req.session.userType !== 'parent') {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const { childId, amount } = req.body;
        const parentId = req.session.userId;

        // Validate amount
        if (!amount || amount <= 0) {
            return res.status(400).json({ error: 'Invalid amount' });
        }

        // Check parent balance
        const [parent] = await db.query('SELECT balance FROM parents WHERE id = ?', [parentId]);
        if (parent[0].balance < amount) {
            return res.status(400).json({ error: 'Insufficient balance' });
        }

        // Deduct from parent and add to child
        await db.query('UPDATE parents SET balance = balance - ? WHERE id = ?', [amount, parentId]);
        await db.query('UPDATE children SET main_balance = main_balance + ? WHERE id = ?', [amount, childId]);

        // Record transaction
        await db.query(
            'INSERT INTO transactions (user_id, transaction_type, amount, description) VALUES (?, ?, ?, ?)',
            [childId, 'allowance', amount, 'Allowance from parent']
        );

        // Create notification
        await db.query(
            'INSERT INTO notifications (parent_id, child_id, message) VALUES (?, ?, ?)',
            [parentId, childId, `Sent allowance of ₦${amount}`]
        );

        res.json({ success: true, message: 'Allowance sent successfully' });
    } catch (error) {
        console.error('Allowance error:', error);
        res.status(500).json({ error: 'Failed to send allowance' });
    }
});

// CREATE CHORE
app.post('/api/parent/create-chore', async (req, res) => {
    try {
        if (!req.session.userId || req.session.userType !== 'parent') {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const { childId, description, amount } = req.body;
        const parentId = req.session.userId;

        const [result] = await db.query(
            'INSERT INTO chores (parent_id, child_id, description, amount) VALUES (?, ?, ?, ?)',
            [parentId, childId, description, amount]
        );

        // Create notification
        await db.query(
            'INSERT INTO notifications (parent_id, child_id, message) VALUES (?, ?, ?)',
            [parentId, childId, `New chore assigned: ${description}`]
        );

        res.json({ success: true, message: 'Chore created successfully' });
    } catch (error) {
        console.error('Chore creation error:', error);
        res.status(500).json({ error: 'Failed to create chore' });
    }
});

// GET PENDING CHORES FOR APPROVAL
app.get('/api/parent/pending-chores', async (req, res) => {
    try {
        if (!req.session.userId || req.session.userType !== 'parent') {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const [chores] = await db.query(
            `SELECT c.*, ch.full_name as child_name 
             FROM chores c 
             JOIN children ch ON c.child_id = ch.id 
             WHERE c.parent_id = ? AND c.status = 'completed'`,
            [req.session.userId]
        );

        res.json({ chores });
    } catch (error) {
        console.error('Error:', error);
        res.status(500).json({ error: 'Failed to load chores' });
    }
});

// APPROVE CHORE
app.post('/api/parent/approve-chore', async (req, res) => {
    try {
        if (!req.session.userId || req.session.userType !== 'parent') {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const { choreId } = req.body;
        const parentId = req.session.userId;

        // Get chore details
        const [chores] = await db.query('SELECT * FROM chores WHERE id = ? AND parent_id = ?', [choreId, parentId]);
        if (chores.length === 0) {
            return res.status(404).json({ error: 'Chore not found' });
        }

        const chore = chores[0];

        // Check parent balance
        const [parent] = await db.query('SELECT balance FROM parents WHERE id = ?', [parentId]);
        if (parent[0].balance < chore.amount) {
            return res.status(400).json({ error: 'Insufficient balance' });
        }

        // Transfer money and update chore status
        await db.query('UPDATE parents SET balance = balance - ? WHERE id = ?', [chore.amount, parentId]);
        await db.query('UPDATE children SET main_balance = main_balance + ? WHERE id = ?', [chore.amount, chore.child_id]);
        await db.query('UPDATE chores SET status = ?, approved_at = NOW() WHERE id = ?', ['approved', choreId]);

        // Record transaction
        await db.query(
            'INSERT INTO transactions (user_id, transaction_type, amount, description) VALUES (?, ?, ?, ?)',
            [chore.child_id, 'chore', chore.amount, chore.description]
        );

        // Create notification
        await db.query(
            'INSERT INTO notifications (parent_id, child_id, message) VALUES (?, ?, ?)',
            [parentId, chore.child_id, `Chore approved and ₦${chore.amount} sent`]
        );

        res.json({ success: true, message: 'Chore approved and payment sent' });
    } catch (error) {
        console.error('Chore approval error:', error);
        res.status(500).json({ error: 'Failed to approve chore' });
    }
});

// UPDATE PARENT LOCATION
app.post('/api/parent/update-location', async (req, res) => {
    try {
        if (!req.session.userId || req.session.userType !== 'parent') {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const { address, lat, lng } = req.body;

        await db.query(
            'UPDATE parents SET address = ?, location_lat = ?, location_lng = ? WHERE id = ?',
            [address, lat, lng, req.session.userId]
        );

        res.json({ success: true, message: 'Location updated' });
    } catch (error) {
        console.error('Location update error:', error);
        res.status(500).json({ error: 'Failed to update location' });
    }
});

// ========================================
// CHILD ROUTES
// ========================================

// GET CHILD DASHBOARD DATA
app.get('/api/child/dashboard', async (req, res) => {
    try {
        if (!req.session.userId || req.session.userType !== 'child') {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const childId = req.session.userId;

        // Get child info
        const [child] = await db.query('SELECT * FROM children WHERE id = ?', [childId]);
        
        // Get active chores
        const [chores] = await db.query(
            'SELECT * FROM chores WHERE child_id = ? AND status IN (?, ?) ORDER BY created_at DESC',
            [childId, 'pending', 'completed']
        );
        
        // Get recent transactions
        const [transactions] = await db.query(
            'SELECT * FROM transactions WHERE user_id = ? ORDER BY created_at DESC LIMIT 10',
            [childId]
        );

        // Get savings goals
        const [goals] = await db.query(
            'SELECT * FROM savings_goals WHERE child_id = ? AND status = ?',
            [childId, 'active']
        );

        res.json({
            child: child[0],
            chores: chores,
            transactions: transactions,
            savingsGoals: goals
        });
    } catch (error) {
        console.error('Child dashboard error:', error);
        res.status(500).json({ error: 'Failed to load dashboard' });
    }
});

// MARK CHORE AS COMPLETE
app.post('/api/child/complete-chore', async (req, res) => {
    try {
        if (!req.session.userId || req.session.userType !== 'child') {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const { choreId } = req.body;
        const childId = req.session.userId;

        await db.query(
            'UPDATE chores SET status = ?, completed_at = NOW() WHERE id = ? AND child_id = ?',
            ['completed', choreId, childId]
        );

        // Get parent ID for notification
        const [chore] = await db.query('SELECT parent_id, description FROM chores WHERE id = ?', [choreId]);
        await db.query(
            'INSERT INTO notifications (parent_id, child_id, message) VALUES (?, ?, ?)',
            [chore[0].parent_id, childId, `Completed chore: ${chore[0].description}`]
        );

        res.json({ success: true, message: 'Chore marked complete, awaiting parent approval' });
    } catch (error) {
        console.error('Complete chore error:', error);
        res.status(500).json({ error: 'Failed to complete chore' });
    }
});

// GET DAILY QUIZ
app.get('/api/child/daily-quiz', async (req, res) => {
    try {
        if (!req.session.userId || req.session.userType !== 'child') {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const childId = req.session.userId;

        // Check if quiz already taken today
        const [attempts] = await db.query(
            'SELECT * FROM quiz_attempts WHERE child_id = ? AND DATE(completed_at) = CURDATE()',
            [childId]
        );

        if (attempts.length > 0) {
            return res.json({ alreadyTaken: true, message: 'You have already taken today\'s quiz!' });
        }

        // Get random quiz questions (5 questions)
        const [quizzes] = await db.query(
            'SELECT * FROM quizzes ORDER BY RAND() LIMIT 5'
        );

        res.json({ quizzes, alreadyTaken: false });
    } catch (error) {
        console.error('Quiz error:', error);
        res.status(500).json({ error: 'Failed to load quiz' });
    }
});

// SUBMIT QUIZ
app.post('/api/child/submit-quiz', async (req, res) => {
    try {
        if (!req.session.userId || req.session.userType !== 'child') {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const { answers } = req.body; // Array of {quizId, userAnswer}
        const childId = req.session.userId;

        let correctCount = 0;
        let totalReward = 0;
        const results = [];

        // Check each answer
        for (const answer of answers) {
            const [quiz] = await db.query('SELECT * FROM quizzes WHERE id = ?', [answer.quizId]);
            const isCorrect = quiz[0].correct_answer === answer.userAnswer;
            
            if (isCorrect) {
                correctCount++;
                totalReward += parseFloat(quiz[0].reward_amount);
            }

            results.push({
                question: quiz[0].question,
                userAnswer: answer.userAnswer,
                correctAnswer: quiz[0].correct_answer,
                isCorrect: isCorrect,
                explanation: quiz[0].explanation
            });

            // Record attempt
            await db.query(
                'INSERT INTO quiz_attempts (child_id, quiz_id, user_answer, is_correct) VALUES (?, ?, ?, ?)',
                [childId, answer.quizId, answer.userAnswer, isCorrect]
            );
        }

        // Update child's balance and streak
        await db.query(
            'UPDATE children SET main_balance = main_balance + ?, total_quiz_score = total_quiz_score + ?, quiz_streak = quiz_streak + 1, last_quiz_date = CURDATE() WHERE id = ?',
            [totalReward, correctCount, childId]
        );

        // Record transaction
        if (totalReward > 0) {
            await db.query(
                'INSERT INTO transactions (user_id, transaction_type, amount, description) VALUES (?, ?, ?, ?)',
                [childId, 'quiz', totalReward, `Quiz reward - ${correctCount}/${answers.length} correct`]
            );
        }

        // Notify parent
        const [child] = await db.query('SELECT parent_id FROM children WHERE id = ?', [childId]);
        await db.query(
            'INSERT INTO notifications (parent_id, child_id, message) VALUES (?, ?, ?)',
            [child[0].parent_id, childId, `Completed daily quiz - ${correctCount}/${answers.length} correct`]
        );

        res.json({
            success: true,
            correctCount: correctCount,
            totalQuestions: answers.length,
            reward: totalReward,
            results: results
        });
    } catch (error) {
        console.error('Quiz submission error:', error);
        res.status(500).json({ error: 'Failed to submit quiz' });
    }
});

// GET LEADERBOARD
app.get('/api/child/leaderboard', async (req, res) => {
    try {
        if (!req.session.userId || req.session.userType !== 'child') {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const { radius = 50 } = req.query; // Default 50km radius

        // For simplicity, we'll get all children ranked by quiz score
        // In production, you'd calculate distance based on parent locations
        const [leaderboard] = await db.query(
            `SELECT c.id, c.full_name, c.total_quiz_score, c.quiz_streak, p.address
             FROM children c
             JOIN parents p ON c.parent_id = p.id
             ORDER BY c.total_quiz_score DESC
             LIMIT 20`
        );

        res.json({ leaderboard });
    } catch (error) {
        console.error('Leaderboard error:', error);
        res.status(500).json({ error: 'Failed to load leaderboard' });
    }
});

// TRANSFER TO SAVINGS
app.post('/api/child/transfer-to-savings', async (req, res) => {
    try {
        if (!req.session.userId || req.session.userType !== 'child') {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const { amount, goalId } = req.body;
        const childId = req.session.userId;

        // Check balance
        const [child] = await db.query('SELECT main_balance FROM children WHERE id = ?', [childId]);
        if (child[0].main_balance < amount) {
            return res.status(400).json({ error: 'Insufficient balance' });
        }

        // Transfer money
        await db.query(
            'UPDATE children SET main_balance = main_balance - ?, savings_balance = savings_balance + ? WHERE id = ?',
            [amount, amount, childId]
        );

        // Update goal if specified
        if (goalId) {
            await db.query(
                'UPDATE savings_goals SET current_amount = current_amount + ? WHERE id = ?',
                [amount, goalId]
            );
        }

        // Record transaction
        await db.query(
            'INSERT INTO transactions (user_id, transaction_type, amount, description) VALUES (?, ?, ?, ?)',
            [childId, 'savings_deposit', amount, 'Transferred to savings']
        );

        // Notify parent
        const [childData] = await db.query('SELECT parent_id FROM children WHERE id = ?', [childId]);
        await db.query(
            'INSERT INTO notifications (parent_id, child_id, message) VALUES (?, ?, ?)',
            [childData[0].parent_id, childId, `Transferred ₦${amount} to savings`]
        );

        res.json({ success: true, message: 'Money transferred to savings' });
    } catch (error) {
        console.error('Savings transfer error:', error);
        res.status(500).json({ error: 'Failed to transfer to savings' });
    }
});

// CREATE SAVINGS GOAL
app.post('/api/child/create-savings-goal', async (req, res) => {
    try {
        if (!req.session.userId || req.session.userType !== 'child') {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const { goalName, targetAmount, deadline } = req.body;
        const childId = req.session.userId;

        await db.query(
            'INSERT INTO savings_goals (child_id, goal_name, target_amount, deadline) VALUES (?, ?, ?, ?)',
            [childId, goalName, targetAmount, deadline]
        );

        res.json({ success: true, message: 'Savings goal created' });
    } catch (error) {
        console.error('Goal creation error:', error);
        res.status(500).json({ error: 'Failed to create goal' });
    }
});

// ========================================
// SERVE HTML PAGES
// ========================================

// Home page
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Parent pages
app.get('/parent-register', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'parent-register.html'));
});

app.get('/parent-login', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'parent-login.html'));
});

app.get('/parent-dashboard', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'parent-dashboard.html'));
});

// Child pages
app.get('/child-login', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'child-login.html'));
});

app.get('/child-dashboard', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'child-dashboard.html'));
});

// ========================================
// START SERVER
// ========================================
app.listen(PORT, () => {
    console.log(`🚀 FinWise Kids server running on http://localhost:${PORT}`);
    console.log(`📁 Make sure your frontend files are in the 'public' folder`);
    console.log(`📊 Make sure MySQL is running and database is set up`);
});