const mysql = require('mysql2');
const bcrypt = require('bcrypt');

console.log('Setting up database...\n');

const connection = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: 'Ebenezer01'
});

connection.connect(async (err) => {
    if (err) {
        console.log('ERROR:', err.message);
        process.exit(1);
    }

    console.log('Connected! Creating database...\n');

    connection.query('CREATE DATABASE IF NOT EXISTS finwise_kids', (err) => {
        if (err) {
            console.log('ERROR creating database:', err.message);
            process.exit(1);
        }
        console.log('Database created!\n');
        console.log('SUCCESS! Now run: npm start');
        connection.end();
    });
});