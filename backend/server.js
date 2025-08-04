// backend/server.js - FINAL, CLEANED VERSION

// 1. Import Dependencies
const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken'); // Correctly at the top
require('dotenv').config();
const authenticateToken = require('./authMiddleware'); // Make sure authMiddleware.js exists in the same directory

// 2. Create Express App Instance
const app = express();

// 3. Middleware Setup
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// 4. Database Configuration
const dbConfig = {
  host: process.env.DB_HOST,
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_DATABASE,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0
};

// 5. Create Database Connection Pool
const pool = mysql.createPool(dbConfig);

// 6. Test Database Connection
(async () => {
    try {
        const connection = await pool.getConnection();
        console.log('>>> Database connected successfully! <<<');
        connection.release();
    } catch (err) {
        console.error('XXX Database Connection Failed: XXX\n', err);
        // Optionally, you might want to exit if DB connection is critical for startup
        // process.exit(1);
    }
})();

// --- Helper Function for Logging ---
function logRequest(req) {
    const timestamp = new Date().toISOString();
    console.log(`[${timestamp}] ${req.method} ${req.originalUrl} - Request received`);
    // Log body safely
    if (req.body && Object.keys(req.body).length > 0) {
         const safeBody = { ...req.body };
         if (safeBody.password) safeBody.password = '***';
         if (safeBody.confirm_password) safeBody.confirm_password = '***';
         console.log("Request Body:", safeBody);
    }
    // Log params safely
     if (req.params && Object.keys(req.params).length > 0) {
         console.log("Request Params:", req.params);
     }
    // Log query safely
     if (req.query && Object.keys(req.query).length > 0) {
         console.log("Request Query:", req.query);
     }
}

// --- API ROUTES ---

// === Registration Route ===
app.post('/api/register', async (req, res) => {
    logRequest(req);
    const { fullname, email, phone, dob, password } = req.body;
    const saltRounds = 10;

    // Basic Validation
    if (!fullname || !email || !phone || !dob || !password) {
        console.error("Registration Failed: Missing required fields.");
        return res.status(400).json({ message: "Please fill out all required fields." });
    }
    if (password.length < 8) {
        console.error("Registration Failed: Password too short.");
        return res.status(400).json({ message: "Password must be at least 8 characters long." });
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        console.error("Registration Failed: Invalid email format.");
        return res.status(400).json({ message: "Please enter a valid email address." });
    }
    const phoneRegex = /^(\+91[\-\s]?)?[6789]\d{9}$/;
    if (!phoneRegex.test(phone)) {
        console.error("Registration Failed: Invalid phone number format.");
        return res.status(400).json({ message: "Please enter a valid 10-digit Indian phone number." });
    }

    try {
        // Check if email already exists
        const checkSql = "SELECT user_id FROM portal_users WHERE email = ?";
        const [existingUsers] = await pool.query(checkSql, [email]);
        if (existingUsers.length > 0) {
            console.error(`Registration Failed: Email already exists (${email}).`);
            return res.status(409).json({ message: "An account with this email address already exists." });
        }

        // Hash password
        const hashedPassword = await bcrypt.hash(password, saltRounds);

        // Insert new user (username column stores email for login)
        const values = [email, fullname, email, phone, dob, hashedPassword];
        const insertSql = `
            INSERT INTO portal_users (username, full_name, email, phone, dob, password_hash, registration_date, is_active)
            VALUES (?, ?, ?, ?, ?, ?, NOW(), 1)
        `;
        const [result] = await pool.query(insertSql, values);
        console.log(`User registration successful for ${email}. User ID: ${result.insertId}`);
        res.status(201).json({
            message: "Registration successful! You can now log in.",
            userId: result.insertId
        });

    } catch (error) {
        console.error(`Registration Server Error for ${email}:`, error);
        if (error.code === 'ER_DUP_ENTRY') { // More specific error for duplicate keys
             return res.status(409).json({ message: "An account with this email or other unique identifier already exists.", error: error.message });
        }
        res.status(500).json({ message: "Server error during registration.", error: error.message });
    }
});

// === Login Route (Issues JWT) ===
app.post('/api/login', async (req, res) => {
    logRequest(req);
    const { username, password } = req.body; // 'username' from form is treated as email

    if (!username || !password) {
        console.error("Login Failed: Missing email or password.");
        return res.status(400).json({ message: "Email and Password are required." });
    }

    try {
        const sql = `
            SELECT user_id, username, email, password_hash, full_name, is_active
            FROM portal_users
            WHERE (email = ?)`; // Login strictly with email
        const [users] = await pool.query(sql, [username]);

        if (users.length === 0) {
            console.log(`Login Failed: User not found (${username}).`);
            return res.status(401).json({ message: "Invalid email or password." });
        }

        const user = users[0];
        if (!user.is_active) {
            console.log(`Login Failed: Account inactive (${username}).`);
            return res.status(403).json({ message: "Account is inactive. Please contact support." });
        }

        const isMatch = await bcrypt.compare(password, user.password_hash);
        if (!isMatch) {
            console.log(`Login Failed: Password mismatch for user (${user.email}).`);
            return res.status(401).json({ message: "Invalid email or password." });
        }

        console.log(`Authentication Successful for user: ${user.email}`);
        const payload = {
            userId: user.user_id,
            email: user.email,
            fullName: user.full_name
        };
        const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: '1h' }); // e.g., 1 hour

        console.log(`Token generated for user ID: ${user.user_id}`);
        res.status(200).json({
            message: "Login successful!",
            token: token,
            user: {
                userId: user.user_id,
                email: user.email,
                fullName: user.full_name
             }
         });

    } catch (error) {
        console.error(`Login Server Error for (${username}):`, error);
        res.status(500).json({ message: "Server error during login attempt.", error: error.message });
    }
});

// === Patient Portal Data Route (Protected by JWT Middleware) ===
app.get('/api/portal/me', authenticateToken, async (req, res) => {
    logRequest(req);
    const loggedInUserId = req.user.userId; // This comes from the JWT payload via authenticateToken middleware
    console.log(`Fetching portal data for authenticated user ID: ${loggedInUserId}`);

    try {
        // Fetch Patient Details
        const patientSql = `
            SELECT u.user_id, u.full_name, u.dob, u.email, u.phone, u.assigned_doctor_id,
                   d.first_name AS doctor_first_name, d.last_name AS doctor_last_name, d.specialty AS doctor_specialty
            FROM portal_users u
            LEFT JOIN doctors d ON u.assigned_doctor_id = d.doctor_id
            WHERE u.user_id = ?`;
        const [patientResult] = await pool.query(patientSql, [loggedInUserId]);

        if (patientResult.length === 0) {
            console.warn(`Patient data not found in DB for authenticated user ID: ${loggedInUserId}`);
            return res.status(404).json({ message: "Patient data not found." });
        }
        const patientData = patientResult[0];

        // Format doctor info (handle cases where doctor might not be assigned or first/last name is null)
        const doctorName = (patientData.doctor_first_name || patientData.doctor_last_name)
            ? `Dr. ${patientData.doctor_first_name || ''} ${patientData.doctor_last_name || ''}`.trim()
            : 'N/A';
        const doctorInfo = patientData.assigned_doctor_id
            ? { name: doctorName, specialty: patientData.doctor_specialty || 'N/A' }
            : { name: 'N/A', specialty: 'N/A' };

        // Fetch Health Records
        const recordsSql = `
            SELECT record_id, record_date, record_type, notes, result_link
            FROM health_records
            WHERE patient_user_id = ?
            ORDER BY record_date DESC`;
        const [healthRecords] = await pool.query(recordsSql, [loggedInUserId]);

        // Combine and Send Response
        const portalData = {
             patient: {
                 userId: patientData.user_id,
                 name: patientData.full_name,
                 dob: patientData.dob, // Frontend will format this
                 email: patientData.email,
                 phone: patientData.phone
             },
             assignedDoctor: doctorInfo,
             healthRecords: healthRecords
        };
        console.log(`Portal data fetched successfully for user ID: ${loggedInUserId}`);
        res.status(200).json(portalData);

    } catch (error) {
         console.error(`Error fetching portal data for user ID ${loggedInUserId}:`, error);
         res.status(500).json({ message: "Server error fetching portal data.", error: error.message });
    }
});

// === Logout Route (Client handles token deletion, server can log or blacklist if needed) ===
app.post('/api/logout', (req, res) => { // Can also be GET if no body is needed from client for this
    logRequest(req);
    // For stateless JWTs, main logout happens on client by deleting token.
    // Server can log the logout attempt if desired.
    console.log("Logout request received from client.");
    res.status(200).json({ message: "Logout acknowledged by server." });
});

// === Doctor Routes (With Filtering) ===
app.get('/api/doctors', async (req, res) => {
    logRequest(req);
    const { doctor_name, specialty, availability } = req.query;

    let sql = `
        SELECT doctor_id, first_name, last_name, credentials, specialty, sub_specialty,
               experience_years, profile_slug, avatar_initials, offers_telemedicine,
               accepting_new_patients, average_rating, review_count
        FROM doctors
        WHERE is_active = 1`;
    const queryParams = [];

    if (doctor_name) {
        sql += ` AND (LOWER(first_name) LIKE ? OR LOWER(last_name) LIKE ? OR LOWER(CONCAT(first_name, ' ', last_name)) LIKE ?)`;
        const searchTerm = `%${doctor_name.toLowerCase()}%`;
        queryParams.push(searchTerm, searchTerm, searchTerm);
    }
    if (specialty && specialty !== "") { // Ensure specialty has a value
        sql += ` AND LOWER(specialty) = ?`;
        queryParams.push(specialty.toLowerCase());
    }
    if (availability) {
        if (availability === 'telemedicine') {
            sql += ` AND offers_telemedicine = 1`;
        } else if (availability === 'accepting_new') {
            sql += ` AND accepting_new_patients = 1`;
        }
    }
    sql += ` ORDER BY last_name, first_name`;

    try {
        console.log("Executing Doctor Filter SQL:", sql.replace(/\s\s+/g, ' ')); // Clean up SQL for logging
        console.log("Query Params for SQL:", queryParams);
        const [doctors] = await pool.query(sql, queryParams);
        console.log(`Found ${doctors.length} doctors matching criteria.`);
        res.status(200).json(doctors);
    } catch (error) {
        console.error(`GET /api/doctors - Database Error with filters:`, error);
        res.status(500).json({ message: "Error fetching doctors from database.", error: error.message });
    }
});

// === Single Doctor by Slug ===
app.get('/api/doctors/:slug', async (req, res) => {
    logRequest(req);
    const slug = req.params.slug;
    if (!slug) return res.status(400).json({ message: "Doctor slug parameter is missing." });

    try {
         const sql = `
             SELECT doctor_id, first_name, last_name, credentials, specialty, sub_specialty,
                    experience_years, profile_slug, avatar_initials, offers_telemedicine,
                    accepting_new_patients, average_rating, review_count
             FROM doctors WHERE profile_slug = ? AND is_active = 1`;
         const [doctors] = await pool.query(sql, [slug]);
         if (doctors.length > 0) {
             res.status(200).json(doctors[0]);
         } else {
             res.status(404).json({ message: `Doctor with slug '${slug}' not found.` });
         }
    } catch (error) {
        console.error(`GET /api/doctors/${slug} - Database Error:`, error);
        res.status(500).json({ message: "Error fetching doctor from database.", error: error.message });
    }
});

// === Appointment Request Route ===
app.post('/api/appointments', async (req, res) => {
    logRequest(req);
    const {
        full_name, email, phone, preferred_date,
        preferred_time_slot, preferred_doctor_specialty_text,
        appointment_type, reason_for_visit
    } = req.body;

    if (!full_name || !email || !phone || !preferred_date || !preferred_time_slot || !appointment_type || !reason_for_visit) {
        return res.status(400).json({ message: "Validation Failed: Missing required fields." });
    }

    try {
        const sql = `
            INSERT INTO appointment_requests
            (patient_full_name, patient_email, patient_phone, preferred_date, preferred_time_slot,
             preferred_doctor_specialty_text, appointment_type, reason_for_visit, status, request_timestamp)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending', NOW()) 
        `; // status defaults to 'pending'
        const values = [
            full_name, email, phone, preferred_date, preferred_time_slot,
            preferred_doctor_specialty_text || null, // Handle optional field
            appointment_type, reason_for_visit
        ];
        const [result] = await pool.query(sql, values);
        res.status(201).json({
            message: "Appointment request submitted successfully! We will contact you soon.",
            requestId: result.insertId
        });
    } catch (error) {
        console.error("POST /api/appointments - Database Error:", error);
        res.status(500).json({ message: "Error submitting appointment request.", error: error.message });
    }
});

// === Blog Post Routes ===
app.get('/api/posts', async (req, res) => {
    logRequest(req);
    try {
        const sql = `
            SELECT p.*, c.name AS category_name, c.slug AS category_slug
            FROM blog_posts p JOIN blog_categories c ON p.category_id = c.category_id
            WHERE p.status = 'published' ORDER BY p.publish_date DESC`;
        const [posts] = await pool.query(sql);
        res.status(200).json(posts);
    } catch (error) {
        console.error("GET /api/posts - Database Error:", error);
        res.status(500).json({ message: "Error fetching blog posts.", error: error.message });
    }
});
// (Consider adding GET /api/posts/:slug for single post view later)

// === Contact Form Submission Route ===
app.post('/api/contact', async (req, res) => {
    logRequest(req);
    const { contact_name, contact_email, contact_subject, contact_message } = req.body;
    if (!contact_name || !contact_email || !contact_subject || !contact_message) {
         return res.status(400).json({ message: "Validation Failed: All fields are required." });
    }
    try {
        const sql = `INSERT INTO contact_submissions (sender_name, sender_email, subject, message, submission_date, status) 
                     VALUES (?, ?, ?, ?, NOW(), 'new')`;
        const [result] = await pool.query(sql, [contact_name, contact_email, contact_subject, contact_message]);
        res.status(201).json({ message: "Contact message sent successfully!", submissionId: result.insertId });
    } catch (error) {
        console.error("POST /api/contact - Database Error:", error);
        res.status(500).json({ message: "Error submitting contact message.", error: error.message });
    }
});

// === Feedback Form Submission Route ===
app.post('/api/feedback', async (req, res) => {
    logRequest(req);
    const { feedback_name, feedback_email, feedback_type, relevant_context, visit_date, feedback_message } = req.body;
    // Note: DB column for `feedback_department` from form is `relevant_context`
    if (!feedback_type || !feedback_message) {
         return res.status(400).json({ message: "Validation Failed: Feedback Type and Message are required." });
    }
    try {
        const sql = `
             INSERT INTO feedback_submissions (sender_name, sender_email, feedback_type, relevant_context, visit_date, message, submission_date, status)
             VALUES (?, ?, ?, ?, ?, ?, NOW(), 'new')`;
        const values = [
             feedback_name || null,
             feedback_email || null,
             feedback_type,
             relevant_context || null, // `feedback_department` maps to this
             visit_date || null,
             feedback_message
         ];
         const [result] = await pool.query(sql, values);
        res.status(201).json({ message: "Thank you for your feedback!", feedbackId: result.insertId });
    } catch (error) {
         console.error("POST /api/feedback - Database Error:", error);
         res.status(500).json({ message: "Error submitting feedback.", error: error.message });
    }
});

// === Testimonial Route ===
app.get('/api/testimonials', async (req, res) => {
    logRequest(req);
    try {
        const sql = `SELECT quote, author_name FROM testimonials WHERE is_approved = 1 ORDER BY display_order ASC, testimonial_id DESC`;
        const [testimonials] = await pool.query(sql);
        res.status(200).json(testimonials);
    } catch (error) {
        console.error("GET /api/testimonials - Database Error:", error);
        res.status(500).json({ message: "Error fetching testimonials.", error: error.message });
    }
});

// --- Root Route & Server Start ---
app.get('/', (req, res) => {
  res.send('HealTrack Backend API is alive and well!');
});

const PORT = process.env.PORT || 3001;
app.listen(PORT, () => {
  console.log(`>>> HealTrack Server running on http://localhost:${PORT} <<<`);
});