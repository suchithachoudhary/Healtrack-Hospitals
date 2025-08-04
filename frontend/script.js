// script.js - FULLY UPDATED with JWT Auth & Dynamic Doctor Filter

document.addEventListener('DOMContentLoaded', () => {

    // --- API and Storage Constants ---
    const API_BASE_URL = 'http://localhost:3001/api'; // Your backend API base URL
    const JWT_TOKEN_KEY = 'healtrack_auth_token';     // For storing JWT

    // =========================================================================
    // REGISTRATION LOGIC (Client-Side - Calls Backend API)
    // =========================================================================
    const registrationForm = document.getElementById('registration-form');
    const registrationMessageEl = document.getElementById('registration-message');

    if (registrationForm && registrationMessageEl) {
        registrationForm.addEventListener('submit', async (event) => {
            event.preventDefault();
            registrationForm.classList.remove('was-validated');
            registrationMessageEl.style.display = 'none';
            registrationMessageEl.textContent = '';

            const passwordInput = document.getElementById('reg-password');
            const confirmPasswordInput = document.getElementById('reg-confirm-password');

            if (passwordInput.value !== confirmPasswordInput.value) {
                confirmPasswordInput.setCustomValidity("Passwords do not match.");
                registrationForm.classList.add('was-validated');
                confirmPasswordInput.reportValidity(); // Show message immediately
                confirmPasswordInput.focus();
                return;
            } else {
                confirmPasswordInput.setCustomValidity('');
            }

            if (!registrationForm.checkValidity()) {
                registrationForm.classList.add('was-validated');
                const firstInvalidField = registrationForm.querySelector(':invalid');
                if (firstInvalidField) firstInvalidField.focus();
                return;
            }

            const formData = {
                fullname: document.getElementById('reg-fullname').value.trim(),
                email: document.getElementById('reg-email').value.trim(),
                phone: document.getElementById('reg-phone').value.trim(),
                dob: document.getElementById('reg-dob').value,
                password: passwordInput.value,
            };

            console.log("Sending registration data to backend:", formData);
            try {
                const response = await fetch(`${API_BASE_URL}/register`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(formData),
                });
                const result = await response.json();

                if (response.ok) {
                    registrationMessageEl.textContent = result.message || 'Registration successful! Redirecting...';
                    registrationMessageEl.className = 'form-message success';
                    registrationMessageEl.style.backgroundColor = '#d4edda';
                    registrationMessageEl.style.color = '#155724';
                    registrationMessageEl.style.border = '1px solid #c3e6cb';
                    registrationForm.reset();
                    registrationForm.classList.remove('was-validated');
                    setTimeout(() => { window.location.href = 'patient-portal-login.html'; }, 2500);
                } else {
                    registrationMessageEl.textContent = result.message || `Error: ${response.statusText}`;
                    registrationMessageEl.className = 'form-message error';
                    registrationMessageEl.style.backgroundColor = '#f8d7da';
                    registrationMessageEl.style.color = '#721c24';
                    registrationMessageEl.style.border = '1px solid #f5c6cb';
                    if (response.status === 409) { document.getElementById('reg-email').focus(); }
                }
                registrationMessageEl.style.display = 'block';
            } catch (error) {
                console.error('Registration submission error:', error);
                registrationMessageEl.textContent = 'An unexpected network error occurred. Please try again.';
                registrationMessageEl.className = 'form-message error';
                registrationMessageEl.style.backgroundColor = '#f8d7da';
                registrationMessageEl.style.color = '#721c24';
                registrationMessageEl.style.border = '1px solid #f5c6cb';
                registrationMessageEl.style.display = 'block';
            }
        });

        const regPasswordInput = registrationForm.querySelector('#reg-password');
        const regConfirmPasswordInput = registrationForm.querySelector('#reg-confirm-password');
        if (regPasswordInput && regConfirmPasswordInput) {
             const validatePasswordMatch = () => {
                 if (regPasswordInput.value !== regConfirmPasswordInput.value && regConfirmPasswordInput.value) {
                     regConfirmPasswordInput.setCustomValidity("Passwords do not match.");
                 } else {
                     regConfirmPasswordInput.setCustomValidity('');
                 }
                 if (registrationForm.classList.contains('was-validated')) {
                    regConfirmPasswordInput.reportValidity();
                 }
             };
             regConfirmPasswordInput.addEventListener('input', validatePasswordMatch);
             regPasswordInput.addEventListener('input', validatePasswordMatch);
        }
    }

    // =========================================================================
    // LOGIN LOGIC (Client-Side - Calls Backend API & STORES JWT)
    // =========================================================================
    const loginForm = document.getElementById('login-form');
    const loginMessageEl = document.getElementById('login-message');

    if (loginForm && loginMessageEl) {
        loginForm.addEventListener('submit', async (event) => {
            event.preventDefault();
            loginForm.classList.remove('was-validated');
            loginMessageEl.style.display = 'none';
            loginMessageEl.textContent = '';

            if (!loginForm.checkValidity()) {
                loginForm.classList.add('was-validated');
                const firstInvalidField = loginForm.querySelector(':invalid');
                if (firstInvalidField) firstInvalidField.focus();
                return;
            }

            const formData = {
                username: document.getElementById('login-username').value.trim(), // This IS the email
                password: document.getElementById('login-password').value,
            };
            console.log("Sending login data to backend:", { username: formData.username, password: '***' });
            try {
                const response = await fetch(`${API_BASE_URL}/login`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(formData),
                });
                const result = await response.json();

                if (response.ok && result.token) {
                    console.log("Login successful. Token received:", result.token.substring(0,20) + "...");
                    sessionStorage.setItem(JWT_TOKEN_KEY, result.token);
                    window.location.href = 'patient-portal.html';
                } else {
                    loginMessageEl.textContent = result.message || `Login Error: ${response.statusText}`;
                    loginMessageEl.className = 'form-message error';
                    loginMessageEl.style.backgroundColor = '#f8d7da';
                    loginMessageEl.style.color = '#721c24';
                    loginMessageEl.style.border = '1px solid #f5c6cb';
                    loginMessageEl.style.display = 'block';
                }
            } catch (error) {
                console.error('Login submission error:', error);
                loginMessageEl.textContent = 'An unexpected network error occurred. Please try again.';
                loginMessageEl.className = 'form-message error';
                loginMessageEl.style.backgroundColor = '#f8d7da';
                loginMessageEl.style.color = '#721c24';
                loginMessageEl.style.border = '1px solid #f5c6cb';
                loginMessageEl.style.display = 'block';
            }
        });
    }

    // Display message on login page if redirected with one
    if (loginMessageEl && window.location.pathname.includes('patient-portal-login.html')) {
        const urlParams = new URLSearchParams(window.location.search);
        const message = urlParams.get('message');
        const messageType = urlParams.get('type');
        if (message) {
            loginMessageEl.textContent = decodeURIComponent(message);
            loginMessageEl.className = `form-message ${messageType || 'info'}`;
            if (messageType === 'error') {
                loginMessageEl.style.backgroundColor = '#f8d7da'; loginMessageEl.style.color = '#721c24'; loginMessageEl.style.border = '1px solid #f5c6cb';
            } else if (messageType === 'success') {
                loginMessageEl.style.backgroundColor = '#d4edda'; loginMessageEl.style.color = '#155724'; loginMessageEl.style.border = '1px solid #c3e6cb';
            } else { // Default/info style
                loginMessageEl.style.backgroundColor = '#d1ecf1'; loginMessageEl.style.color = '#0c5460'; loginMessageEl.style.border = '1px solid #bee5eb';
            }
            loginMessageEl.style.display = 'block';
            // Clean URL (remove message query params after displaying)
            const cleanUrl = new URL(window.location.href);
            cleanUrl.searchParams.delete('message');
            cleanUrl.searchParams.delete('type');
            window.history.replaceState({}, document.title, cleanUrl.toString());
        }
    }

    // Simplified Forgot Password (No API Call, Local Simulation as before)
    const forgotPasswordLink = document.getElementById('forgot-password-link');
    if (forgotPasswordLink) {
        forgotPasswordLink.addEventListener('click', (event) => {
            event.preventDefault();
            const email = prompt("Password Reset Simulation:\nPlease enter the email associated with your account:");
            if (email) {
                alert(`Simulation: If an account for ${email} exists, a reset link would be emailed.\nThis feature requires a backend endpoint for a real password reset.`);
            } else {
                alert("Forgot password process cancelled.");
            }
        });
    }

    // =========================================================================
    // PATIENT PORTAL PAGE LOGIC (USES JWT for fetching)
    // =========================================================================
    const portalContent = document.getElementById('portal-main-content');
    const portalLoading = document.getElementById('portal-loading');

    if (portalContent && portalLoading && window.location.pathname.includes('patient-portal.html')) {
        const token = sessionStorage.getItem(JWT_TOKEN_KEY);

        if (token) {
            console.log("Token found. Fetching portal data...");
            portalLoading.style.display = 'block';
            portalContent.style.display = 'none';

            fetch(`${API_BASE_URL}/portal/me`, {
                method: 'GET',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                }
            })
            .then(response => {
                if (response.status === 401 || response.status === 403) {
                    sessionStorage.removeItem(JWT_TOKEN_KEY);
                    return response.json().then(errData => {
                        throw new Error(errData.message || `Authentication Failed (${response.status}). Please log in again.`);
                    });
                }
                if (!response.ok) {
                     return response.json().then(errData => {
                        throw new Error(errData.message || `HTTP error! Status: ${response.status}`);
                    });
                }
                return response.json();
            })
            .then(portalData => {
                console.log("Portal data received for authenticated user:", portalData);

                document.getElementById('welcome-message').innerHTML = `<h2><i class="far fa-smile"></i> Welcome, ${portalData.patient.name}!</h2><p>This is your secure health dashboard.</p>`;
                document.getElementById('patient-name').textContent = portalData.patient.name;
                // Format DOB correctly. Ensure dob is a valid date string.
                let dobString = 'N/A';
                if (portalData.patient.dob) {
                    try {
                        const dobDate = new Date(portalData.patient.dob);
                        // Check if date is valid before formatting
                        if (!isNaN(dobDate.getTime())) {
                           // 'en-CA' gives YYYY-MM-DD, 'en-GB' gives DD/MM/YYYY
                           dobString = dobDate.toLocaleDateString('en-GB', { year: 'numeric', month: '2-digit', day: '2-digit' });
                        } else {
                            console.warn("Invalid date for DOB:", portalData.patient.dob);
                        }
                    } catch(e) { console.error("Error parsing DOB:", e); }
                }
                document.getElementById('patient-dob').textContent = dobString;
                document.getElementById('patient-email').textContent = portalData.patient.email;
                document.getElementById('patient-phone').textContent = portalData.patient.phone || 'Not specified';

                document.getElementById('assigned-doctor-name').textContent = portalData.assignedDoctor.name || 'N/A';
                document.getElementById('assigned-doctor-specialty').textContent = portalData.assignedDoctor.specialty || 'N/A';

                const recordsContainer = document.getElementById('records-container');
                if (portalData.healthRecords && portalData.healthRecords.length > 0) {
                    let recordsHtml = `
                        <table class="records-table">
                            <thead><tr><th>Date</th><th>Record Type</th><th>Notes/Details</th><th>Results/Link</th></tr></thead>
                            <tbody>`;
                    portalData.healthRecords.forEach(record => {
                        let recordDateString = 'N/A';
                        if (record.record_date) {
                            try {
                                const recordDate = new Date(record.record_date);
                                if (!isNaN(recordDate.getTime())) {
                                    recordDateString = recordDate.toLocaleDateString('en-GB', { year: 'numeric', month: '2-digit', day: '2-digit' });
                                }
                            } catch(e) { console.error("Error parsing record date:", e); }
                        }

                        let resultDisplay = 'N/A';
                        if (record.result_link) {
                            let safeLink = (String(record.result_link).startsWith('http') || String(record.result_link).startsWith('/') || String(record.result_link).startsWith('downloads/')) ? record.result_link : '#';
                            if (safeLink === "#") {
                                resultDisplay = '<i>Pending</i>';
                            } else if (String(record.result_link).startsWith('downloads/')) {
                                resultDisplay = `<a href="${safeLink}" download>View <i class="fas fa-download fa-xs"></i></a>`;
                            } else {
                                resultDisplay = `<a href="${safeLink}" target="_blank" rel="noopener noreferrer">View <i class="fas fa-external-link-alt fa-xs"></i></a>`;
                            }
                        }
                        recordsHtml += `<tr><td>${recordDateString}</td><td>${record.record_type || ''}</td><td>${record.notes || ''}</td><td>${resultDisplay}</td></tr>`;
                    });
                    recordsHtml += `</tbody></table>`;
                    recordsContainer.innerHTML = recordsHtml;
                } else {
                    recordsContainer.innerHTML = '<p>No health records available at this time.</p>';
                }

                portalLoading.style.display = 'none';
                portalContent.style.display = 'block';
                requestAnimationFrame(() => portalContent.classList.add('is-visible'));
            })
            .catch(error => {
                console.error("Error fetching or displaying portal data:", error);
                portalLoading.innerHTML = `<p style="color:var(--danger);">Error: ${error.message}. Please try refreshing or <a href="patient-portal-login.html">log in again</a>.</p>`;
                portalContent.style.display = 'none';
                if (error.message.includes("Authentication Failed") || error.message.includes("Token expired")) {
                    redirectToLoginWithMessage(error.message, "error");
                }
            });
        } else {
            console.log("User not authenticated (no token). Redirecting to login.");
            redirectToLoginWithMessage("Please log in to access the portal.", "error");
        }
    }
    
    // Helper function: Redirects to login with a message
    function redirectToLoginWithMessage(message, type = 'error') {
        sessionStorage.removeItem(JWT_TOKEN_KEY); // Always clear token on redirect to login
        const loginUrl = new URL('patient-portal-login.html', window.location.origin);
        loginUrl.searchParams.set('message', message);
        loginUrl.searchParams.set('type', type);
        window.location.href = loginUrl.toString();
    }

    // =========================================================================
    // LOGOUT LOGIC (Client-Side - CLEARS JWT)
    // =========================================================================
    function handleLogout() {
        console.log("Client-side logout initiated...");
        const token = sessionStorage.getItem(JWT_TOKEN_KEY);

        fetch(`${API_BASE_URL}/logout`, {
            method: 'POST',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
         })
        .then(response => response.json())
        .then(data => console.log("Logout response from server:", data.message))
        .catch(error => console.error("Error calling backend logout:", error))
        .finally(() => {
            sessionStorage.removeItem(JWT_TOKEN_KEY);
            redirectToLoginWithMessage("You have been successfully logged out.", "success");
        });
    }
    document.querySelectorAll('#logout-button-nav, #logout-button-main').forEach(button => {
        if (button) button.addEventListener('click', handleLogout);
    });


    // =========================================================================
    // DOCTOR FILTER LOGIC (for doctors.html)
    // =========================================================================
    const doctorSearchForm = document.querySelector('#doctor-search form');
    const doctorResultsContainer = document.querySelector('#doctor-results .results-grid');

    if (doctorSearchForm && doctorResultsContainer) {
        function getDoctorSpecialtyIconClass(specialty) {
            if (!specialty) return 'fa-stethoscope';
            const sLower = specialty.toLowerCase();
            if (sLower.includes('cardiology')) return 'fa-heartbeat';
            if (sLower.includes('neurology')) return 'fa-brain';
            if (sLower.includes('pediatrics')) return 'fa-child';
            if (sLower.includes('oncology')) return 'fa-ribbon';
            if (sLower.includes('orthopedics')) return 'fa-bone';
            if (sLower.includes('dermatology')) return 'fa-allergies';
            return 'fa-user-md';
        }

        function createDoctorCardHTML(doctor) {
            const telemedIcon = doctor.offers_telemedicine ? 'fa-video' : 'fa-hospital-user';
            const telemedText = doctor.offers_telemedicine ? 'Offers Telemedicine' : 'In-Person Visits Only';
            const telemedClass = doctor.offers_telemedicine ? 'telemed-available' : 'telemed-none';

            const acceptingIcon = doctor.accepting_new_patients ? 'fa-user-plus' : 'fa-user-minus';
            const acceptingText = doctor.accepting_new_patients ? 'Accepting New Patients' : (doctor.accepting_new_patients === 0 ? 'Not Accepting New Patients' : 'N/A');
            const acceptingClass = doctor.accepting_new_patients ? 'accepting-patients' : 'accepting-none';
            
            let ratingStars = 'Not Yet Rated';
            if (doctor.average_rating && doctor.average_rating > 0) {
                 ratingStars = '★'.repeat(Math.round(doctor.average_rating)) + '☆'.repeat(5 - Math.round(doctor.average_rating));
            }
            const reviewCountText = `(${(doctor.review_count || 0)} Reviews)`;


            const bookLinkDisabledClass = doctor.accepting_new_patients ? '' : 'disabled';
            const bookLinkAriaDisabled = doctor.accepting_new_patients ? 'false' : 'true';
            const bookLinkText = doctor.accepting_new_patients ? 'View Availability & Book' : 'Book Appointment';
            const bookLinkIcon = doctor.accepting_new_patients ? ' <i class="fas fa-arrow-right"></i>' : '';


            const avatarInitials = doctor.avatar_initials ||
                                   (doctor.first_name && doctor.last_name ? (doctor.first_name[0] + doctor.last_name[0]).toUpperCase() : "NA");
            const specialtyIcon = getDoctorSpecialtyIconClass(doctor.specialty);

            return `
                <div class="card-style doctor-profile-card">
                    <div class="avatar-placeholder">${avatarInitials}</div>
                    <h3>Dr. ${doctor.first_name || ''} ${doctor.last_name || ''}, ${doctor.credentials || ''}</h3>
                    <p class="doctor-specialty"><i class="fas ${specialtyIcon}"></i> ${doctor.specialty || 'N/A'} ${doctor.sub_specialty ? `(${doctor.sub_specialty})` : ''}</p>
                    <p><i class="fas fa-medal"></i> ${doctor.experience_years || 'N/A'} Years Experience</p>
                    <p class="${telemedClass}"><i class="fas ${telemedIcon}"></i> ${telemedText}</p>
                    <p class="${acceptingClass}"><i class="fas ${acceptingIcon}"></i> ${acceptingText}</p>
                    <p class="patient-rating"><i class="fas fa-star"></i> ${ratingStars} ${reviewCountText}</p>
                    <a href="appointment.html?doctor=${doctor.profile_slug || doctor.doctor_id}"
                       class="btn btn-secondary btn-small ${bookLinkDisabledClass}"
                       aria-disabled="${bookLinkAriaDisabled}">
                       ${bookLinkText}${bookLinkIcon}
                    </a>
                </div>
            `;
        }

        async function displayFilteredDoctors(params = {}) {
            doctorResultsContainer.innerHTML = '<p style="text-align:center; padding: 2rem;"><i class="fas fa-spinner fa-spin"></i> Loading doctors...</p>';
            const queryString = new URLSearchParams(params).toString();
            const fetchURL = `${API_BASE_URL}/doctors${queryString ? '?' + queryString : ''}`;

            try {
                const response = await fetch(fetchURL);
                if (!response.ok) {
                    const errData = await response.json().catch(() => ({message: response.statusText}));
                    throw new Error(errData.message || `Network response was not ok: ${response.status}`);
                }
                const doctors = await response.json();

                doctorResultsContainer.innerHTML = '';
                if (doctors.length > 0) {
                    doctors.forEach(doctor => {
                        doctorResultsContainer.innerHTML += createDoctorCardHTML(doctor);
                    });
                } else {
                    doctorResultsContainer.innerHTML = '<p style="text-align:center; padding: 2rem;">No doctors found matching your criteria. Try adjusting your search.</p>';
                }
            } catch (error) {
                console.error('Error fetching doctors:', error);
                doctorResultsContainer.innerHTML = `<p style="text-align:center; padding: 2rem; color:var(--danger);">Could not load doctor information. Please try again later. (${error.message})</p>`;
            }
        }

        doctorSearchForm.addEventListener('submit', function(event) {
            event.preventDefault();
            const params = {
                doctor_name: document.getElementById('doc-name').value.trim(),
                specialty: document.getElementById('doc-spec').value,
                availability: document.getElementById('doc-avail').value
            };
            Object.keys(params).forEach(key => { // Clean empty params
                if (!params[key] || params[key] === "") delete params[key];
            });
            displayFilteredDoctors(params);
        });

        displayFilteredDoctors(); // Initial load of all doctors
    }


    // =========================================================================
    // HTML5 FORM VALIDATION & OTHER GENERIC FORMS (Contact, Appointment, Feedback)
    // =========================================================================
    const formsToValidate = document.querySelectorAll('form.needs-validation');
    Array.from(formsToValidate).forEach(form => {
        // Skip forms already handled by more specific listeners
        if (form.id === 'registration-form' || form.id === 'login-form' || form.id === 'doctor-search-form') { // doctor-search-form might be ID of filter form
             if(doctorSearchForm && form.id === doctorSearchForm.id) return; // Explicitly skip if it's the doctor search form
        }

        form.addEventListener('submit', async event => {
             if (form.id === 'registration-form' || form.id === 'login-form') {
                return; // Already handled
            }
            if(doctorSearchForm && form === doctorSearchForm) return; // Skip if it's the doctors.html filter form


            event.preventDefault();
            form.classList.remove('was-validated');

            if (!form.checkValidity()) {
                event.stopPropagation();
                form.classList.add('was-validated');
                const firstInvalidField = form.querySelector(':invalid');
                if (firstInvalidField) firstInvalidField.focus();
                return;
            }
            form.classList.add('was-validated'); // Mark as validated even if successful submission for style consistency

            const formDataObject = {};
            new FormData(form).forEach((value, key) => {
                if (form.id === 'appointment-form') { // Specific keys for appointment form
                    if (key === 'preferred_doctor') formDataObject['preferred_doctor_specialty_text'] = value;
                    else if (key === 'preferred_time') formDataObject['preferred_time_slot'] = value;
                    else if (key === 'reason') formDataObject['reason_for_visit'] = value;
                    else formDataObject[key] = value;
                } else if (form.id === 'feedback-form') { // Specific for feedback
                     if (key === 'feedback_department') formDataObject['relevant_context'] = value; // Map to backend's expected name
                     else formDataObject[key] = value;
                }
                else { // General case
                    formDataObject[key] = value;
                }
            });

            let endpoint = '';
            if (form.id === 'appointment-form') endpoint = `${API_BASE_URL}/appointments`;
            else if (form.id === 'contact-form') endpoint = `${API_BASE_URL}/contact`;
            else if (form.id === 'feedback-form') endpoint = `${API_BASE_URL}/feedback`;
            // Add other specific forms here if they have unique API endpoints

            if (endpoint) {
                console.log(`Submitting ${form.id} to ${endpoint} with data:`, JSON.stringify(formDataObject, null, 2));
                try {
                    const response = await fetch(endpoint, {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify(formDataObject)
                    });
                    const result = await response.json();
                    if (response.ok) {
                        alert(`Success: ${result.message}`);
                        form.reset();
                        form.classList.remove('was-validated');
                    } else {
                         alert(`Error submitting ${form.id}: ${result.message || response.statusText}`);
                    }
                } catch (err) {
                    console.error(`Network error submitting ${form.id}:`, err);
                    alert('A network error occurred while submitting your request. Please try again.');
                }
            } else {
                console.warn("No API endpoint configured for form with ID:", form.id, ". Defaulting to local alert.");
                // Only if it's not one of the AJAX-handled forms:
                alert(`Demo: Your request from "${form.id || 'Unnamed Form'}" has been noted!\n(This form is not fully connected to a backend or its endpoint isn't defined in script.js).`);
                form.reset();
                form.classList.remove('was-validated');
            }
        });
    });


    // Dynamic Minimum/Maximum Dates for Date Inputs
    function setDateInputConstraints() {
        const today = new Date();
        const todayString = today.toISOString().split('T')[0];

        const prefDateInput = document.getElementById('pref-date'); // Appointment form
        if (prefDateInput && prefDateInput.type === 'date') {
            prefDateInput.min = todayString;
        }

        const dobInputReg = document.getElementById('reg-dob'); // Registration form
        if (dobInputReg && dobInputReg.type === 'date') {
            dobInputReg.max = todayString;
        }
        
        const feedbackVisitDate = document.getElementById('visit-date'); // Feedback form
        if(feedbackVisitDate && feedbackVisitDate.type === 'date'){
            feedbackVisitDate.max = todayString;
        }
    }
    setDateInputConstraints();

    // Intersection Observer for Fade-in Animations
    const fadeElements = document.querySelectorAll('.fade-in-element');
    if ("IntersectionObserver" in window) {
        const observerOptions = { root: null, rootMargin: '0px', threshold: 0.1 };
        const observerCallback = (entries) => { // Removed 'observer' param as it's not used here
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-visible');
                    // intersectionObserver.unobserve(entry.target); // Optional: stop observing after first reveal
                }
            });
        };
        const intersectionObserver = new IntersectionObserver(observerCallback, observerOptions);
        fadeElements.forEach(el => intersectionObserver.observe(el));
    } else {
        fadeElements.forEach(el => el.classList.add('is-visible')); // Fallback for older browsers
    }

    // Chatbot Functionality
    const chatbotToggle = document.getElementById('chatbot-toggle');
    const chatbotWindow = document.getElementById('chatbot-window');
    const messagesContainer = document.getElementById('chatbot-messages');
    const userInput = document.getElementById('user-input');
    const sendButton = document.getElementById('send-button');

    if (chatbotToggle && chatbotWindow && messagesContainer && userInput && sendButton) {
        chatbotToggle.addEventListener('click', () => {
            const isHidden = chatbotWindow.classList.toggle('hidden');
            chatbotToggle.setAttribute('aria-expanded', String(!isHidden));
            if (!isHidden) userInput.focus();
        });

        function addChatMessage(content, sender) {
            const messageDiv = document.createElement('div');
            messageDiv.classList.add(sender === 'user' ? 'user-message' : 'bot-message');
            // Sanitize user input, allow safe HTML for bot responses
            messageDiv[sender === 'user' ? 'textContent' : 'innerHTML'] = content;
            messagesContainer.appendChild(messageDiv);
            messagesContainer.scrollTop = messagesContainer.scrollHeight; // Auto-scroll
        }

        function getChatbotResponse(userText) {
            const text = userText.toLowerCase().trim();
            let response = "I'm sorry, I can only handle basic queries. Try 'appointment', 'doctor', 'portal login', 'contact', 'emergency', 'feedback', or 'services'.";
            
            if (text.includes("hello") || text.includes("hi")) response = "Hello! How can HealTrack assist you today?";
            else if (text.includes("appointment") || text.includes("book")) response = "You can <a href='appointment.html'>book an appointment online</a> or call us. Would you like to <a href='doctors.html'>find a doctor</a> first?";
            else if (text.includes("doctor") || text.includes("specialist")) response = "Sure, <a href='doctors.html'>find a doctor here</a>. You can search by name or specialty.";
            else if (text.includes("portal") || text.includes("login") || text.includes("record")) response = "Access the <a href='patient-portal-login.html'>Patient Portal here</a>. If you don't have an account, you can <a href='registration.html'>register here</a>.";
            else if (text.includes("contact") || text.includes("address") || text.includes("phone")) response = "Our <a href='contact.html'>Contact Us page</a> has all our details, including a map and phone numbers for various departments.";
            else if (text.includes("emergency") || text.includes("er")) response = "<b>If this is a life-threatening emergency, please call 911 immediately.</b> For our ER location and general info, visit the <a href='emergency-info.html'>Emergency page</a>.";
            else if (text.includes("feedback") || text.includes("complaint") || text.includes("suggestion")) response = "We value your input! Please share your thoughts on our <a href='feedback.html'>Feedback page</a>.";
            else if (text.includes("insurance") || text.includes("billing") || text.includes("pay my bill")) response = "For payment options and insurance information, please visit our <a href='insurance.html'>Insurance & Billing page</a>.";
            else if (text.includes("services") || text.includes("specialties")) response = "Learn about our <a href='services.html'>Platform Services and Clinical Specialties</a> or our interactive <a href='surgery-demo.html'>Surgery Education guides</a>.";
            else if (text.includes("thank") || text.includes("bye")) response = "You're welcome! Have a healthy day!";
            
            return response;
        }

        function sendChatMessage() {
            const userText = userInput.value.trim();
            if (userText === '') return;
            addChatMessage(userText, 'user');
            userInput.value = '';
            userInput.focus();
            setTimeout(() => {
                const botResponseHtml = getChatbotResponse(userText);
                addChatMessage(botResponseHtml, 'bot');
            }, 600);
        }
        sendButton.addEventListener('click', sendChatMessage);
        userInput.addEventListener('keypress', (event) => {
            if (event.key === 'Enter' && !event.shiftKey) {
                event.preventDefault();
                sendChatMessage();
            }
        });
    }

    // FAQ Accordion Functionality
    const faqItems = document.querySelectorAll('.faq-item');
    faqItems.forEach(item => {
        const questionButton = item.querySelector('.faq-question');
        const answerPanel = item.querySelector('.faq-answer');
        if (questionButton && answerPanel) {
            // Initialize ARIA attributes
            const isInitiallyActive = answerPanel.classList.contains('active');
            questionButton.setAttribute('aria-expanded', String(isInitiallyActive));
            answerPanel.style.maxHeight = isInitiallyActive ? answerPanel.scrollHeight + "px" : null;

            questionButton.addEventListener('click', () => {
                const isActive = questionButton.classList.toggle('active');
                answerPanel.classList.toggle('active'); // Ensure class is toggled on answer too
                questionButton.setAttribute('aria-expanded', String(isActive));
                answerPanel.style.maxHeight = isActive ? answerPanel.scrollHeight + "px" : null;

                // Scroll into view logic if item opens and might be off-screen
                if (isActive) {
                    setTimeout(() => {
                        const itemRect = item.getBoundingClientRect();
                        const headerOffset = 80; // Approximate height of sticky header
                        const isItemAboveViewport = itemRect.top < headerOffset;
                        const isItemBelowViewport = itemRect.bottom > window.innerHeight;

                        if (isItemAboveViewport || isItemBelowViewport) {
                            // Calculate target scroll position
                            let scrollTargetY = window.pageYOffset + itemRect.top - headerOffset - 20; // 20px buffer

                            // Ensure it doesn't scroll past the top of the document
                            scrollTargetY = Math.max(0, scrollTargetY);
                            
                            window.scrollTo({ top: scrollTargetY, behavior: 'smooth' });
                        }
                    }, 310); // Delay slightly for animation
                }
            });
        }
    });

    // Smooth Scrolling for Internal Page Links (e.g., surgery demo page)
    const smoothScrollLinks = document.querySelectorAll('.smooth-scroll-link');
    if (smoothScrollLinks.length > 0) {
        const headerOffset = 80; // Adjust based on your sticky header height
        smoothScrollLinks.forEach(link => {
            link.addEventListener('click', function(event) {
                const href = this.getAttribute('href');
                if (href && href.startsWith('#') && href.length > 1) {
                    const targetId = href.substring(1);
                    const targetElement = document.getElementById(targetId);
                    if (targetElement) {
                        event.preventDefault();
                        const elementPosition = targetElement.getBoundingClientRect().top;
                        const offsetPosition = elementPosition + window.pageYOffset - headerOffset;
                        
                        window.scrollTo({ top: offsetPosition, behavior: "smooth" });

                        // Optional: Add a temporary highlight to the target element
                        targetElement.style.transition = 'box-shadow 0.3s ease-in-out 0.3s';
                        targetElement.style.boxShadow = '0 0 0 4px rgba(23, 162, 184, 0.4)'; // Teal highlight
                        targetElement.style.borderRadius = 'var(--border-radius-lg)'; // Match existing style
                        setTimeout(() => {
                            targetElement.style.transition = 'box-shadow 0.3s ease-in-out'; // Prepare for fade out
                            targetElement.style.boxShadow = ''; // Remove highlight
                        }, 1800); // Keep highlight for 1.8 seconds
                    }
                }
            });
        });
    }

}); // End DOMContentLoaded Wrapper