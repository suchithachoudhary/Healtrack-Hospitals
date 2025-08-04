// backend/authMiddleware.js
const jwt = require('jsonwebtoken');

const authenticateToken = (req, res, next) => {
    const authHeader = req.headers['authorization']; // Format: Bearer TOKEN
    const token = authHeader && authHeader.split(' ')[1];

    if (token == null) {
        console.log('[Auth Middleware] Access denied: No token provided.');
        return res.status(401).json({ message: 'Authentication token required. Access denied.' });
    }

    jwt.verify(token, process.env.JWT_SECRET, (err, user) => {
        if (err) {
            console.log('[Auth Middleware] Token verification failed:', err.message);
            if (err.name === 'TokenExpiredError') {
                return res.status(401).json({ message: 'Token expired. Please log in again.' });
            }
            return res.status(403).json({ message: 'Invalid or malformed token. Access forbidden.' });
        }
        req.user = user; // Add decoded user payload (e.g., { userId, email, fullName }) to the request object
        console.log(`[Auth Middleware] Token verified for user ID: ${req.user.userId}`);
        next(); // Proceed to the next middleware or route handler
    });
};

module.exports = authenticateToken;