// database.js - Database Connection File
// This file creates and exports the MySQL database connection

// Import the mysql2 library (with promise support for cleaner async/await code)
const mysql = require('mysql2/promise');

// Create a connection pool (more efficient than single connections)
// A pool manages multiple connections and reuses them
const pool = mysql.createPool({
    host: 'localhost',        // Your MySQL server address (localhost for local development)
    user: 'root',             // Your MySQL username (change if different)
    password: '',             // Your MySQL password (add your password here)
    database: 'finwise_kids', // The database name we created in the SQL file
    waitForConnections: true, // Wait if all connections are busy
    connectionLimit: 10,      // Maximum number of connections in the pool
    queueLimit: 0            // No limit on queued connection requests
});

// Test the database connection when this file loads
// This helps catch connection errors early
pool.getConnection()
    .then(connection => {
        console.log('✅ Database connected successfully!');
        connection.release(); // Release the connection back to the pool
    })
    .catch(err => {
        console.error('❌ Database connection failed:', err.message);
        console.error('Make sure MySQL is running and credentials are correct');
    });

// Export the pool so other files can use it
module.exports = pool;