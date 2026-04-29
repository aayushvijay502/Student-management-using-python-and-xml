/**
 * ========================================
 * SOAP Student Management Dashboard
 * Frontend JavaScript Logic
 * ========================================
 * 
 * Features:
 * - SOAP XML request/response handling
 * - DOMParser XML parsing
 * - Fault detection and error handling
 * - Toast notifications
 * - Activity tracking
 * - XML viewer
 * - Form validation
 */

// ==================== CONFIG ====================
const CONFIG = {
    SOAP_URL: 'http://localhost:8000/',
    NAMESPACE: 'http://soapwebservice.local/student',
    SOAP_NS: 'http://schemas.xmlsoap.org/soap/envelope/',
    TIMEOUT: 10000, // 10 seconds
};

// ==================== STATE ====================
let appState = {
    xmlViewerEnabled: false,
    activityLog: [],
    currentTab: 'dashboard',
    studentCache: {
        list: [],
        filteredList: [],
        lastFetch: null
    }
};

// ==================== SOAP CLIENT ====================
/**
 * SOAP Service Client - Handles XML-based SOAP communication
 */
class SOAPClient {
    /**
     * Generate SOAP envelope with body
     * @param {string} method - SOAP method name
     * @param {Object} params - Method parameters
     * @returns {string} - Complete SOAP XML
     */
    static generateSOAPRequest(method, params = {}) {
        let xml = `<?xml version="1.0" encoding="UTF-8"?>
<soap:Envelope xmlns:soap="${CONFIG.SOAP_NS}" xmlns:tns="${CONFIG.NAMESPACE}">
  <soap:Body>
    <tns:${method}>`;
        
        Object.entries(params).forEach(([key, value]) => {
            xml += `\n      <tns:${key}>${value}</tns:${key}>`;
        });
        
        xml += `\n    </tns:${method}>
  </soap:Body>
</soap:Envelope>`;
        return xml;
    }

    /**
     * Format XML with proper indentation
     * @param {string} xml - Raw XML string
     * @returns {string} - Formatted XML
     */
    static formatXML(xml) {
        let formatted = '';
        let indent = '';
        const regex = /(<[^>]*>)/g;
        const lines = xml.match(regex) || [];

        lines.forEach(line => {
            if (line.startsWith('</')) {
                indent = indent.substring(0, indent.length - 2);
            }
            formatted += indent + line + '\n';
            if (!line.endsWith('/>') && !line.startsWith('</')) {
                indent += '  ';
            }
        });

        return formatted;
    }

    /**
     * Send SOAP request and get response
     * @param {string} method - SOAP method name
     * @param {Object} params - Method parameters
     * @returns {Promise} - Parsed response data
     */
    static async call(method, params = {}) {
        const soapRequest = this.generateSOAPRequest(method, params);

        // Display XML if viewer is enabled
        if (appState.xmlViewerEnabled) {
            showXMLViewer(soapRequest);
        }

        try {
            const response = await fetch(CONFIG.SOAP_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'text/xml; charset=utf-8',
                    'SOAPAction': `""`
                },
                body: soapRequest,
                timeout: CONFIG.TIMEOUT
            });

            if (!response.ok) {
                throw new Error(`HTTP ${response.status}: ${response.statusText}`);
            }

            const xmlText = await response.text();
            
            // Check for SOAP Fault
            if (xmlText.includes('soap:Fault') || xmlText.includes('faultstring')) {
                const fault = this.parseFault(xmlText);
                throw new SOAPFault(fault.faultstring, fault.detail, fault.code);
            }

            logActivity('SOAP_CALL', `Successful: ${method}`, xmlText);
            return xmlText;

        } catch (error) {
            if (error instanceof SOAPFault) {
                throw error;
            }
            logActivity('SOAP_ERROR', `Failed: ${method}`, error.message);
            throw new Error(`Network error: ${error.message}`);
        }
    }

    /**
     * Parse SOAP Fault from response
     * @param {string} xmlText - SOAP response
     * @returns {Object} - Fault details
     */
    static parseFault(xmlText) {
        const parser = new DOMParser();
        const xmlDoc = parser.parseFromString(xmlText, 'text/xml');
        
        const faultString = xmlDoc.querySelector('faultstring')?.textContent || 'Unknown error';
        const faultCode = xmlDoc.querySelector('faultcode')?.textContent || 'Client';
        const detail = xmlDoc.querySelector('detail')?.textContent || '';

        return {
            faultstring: faultString,
            code: faultCode,
            detail: detail
        };
    }
}

/**
 * Custom SOAP Fault Error
 */
class SOAPFault extends Error {
    constructor(message, detail, code) {
        super(message);
        this.name = 'SOAPFault';
        this.detail = detail;
        this.code = code;
    }
}

// ==================== XML UTILITIES ====================

/**
 * Parse XML response and extract values
 * @param {string} xmlText - XML response
 * @param {Array} paths - XPath-like paths to extract
 * @returns {Object} - Extracted values
 */
function parseXMLResponse(xmlText, paths) {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml');

    const result = {};
    paths.forEach(path => {
        const element = xmlDoc.querySelector(path);
        result[path] = element ? element.textContent : null;
    });

    return result;
}

/**
 * Extract Student data from SOAP response
 * @param {string} xmlText - SOAP response
 * @returns {Object} - Student data
 */
function extractStudentData(xmlText) {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml');

    // Handle namespaced elements
    const nsResolver = (prefix) => {
        return prefix === 'tns' ? CONFIG.NAMESPACE : CONFIG.SOAP_NS;
    };

    // Try different selectors for namespace handling
    let rollNo = xmlDoc.querySelector('rollNo')?.textContent ||
                 xmlDoc.querySelector('tns\\:rollNo')?.textContent ||
                 xmlDoc.querySelector('[name="rollNo"]')?.textContent;

    let name = xmlDoc.querySelector('name')?.textContent ||
               xmlDoc.querySelector('tns\\:name')?.textContent ||
               xmlDoc.querySelector('[name="name"]')?.textContent;

    let marks = xmlDoc.querySelector('marks')?.textContent ||
                xmlDoc.querySelector('tns\\:marks')?.textContent ||
                xmlDoc.querySelector('[name="marks"]')?.textContent;

    return { rollNo, name, marks };
}

/**
 * Extract all students from SOAP response
 * @param {string} xmlText - SOAP response
 * @returns {Array} - List of students
 */
function extractAllStudents(xmlText) {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml');

    const students = [];
    const studentElements = xmlDoc.querySelectorAll('student');

    studentElements.forEach(elem => {
        const rollNo = elem.querySelector('rollNo')?.textContent;
        const name = elem.querySelector('name')?.textContent;
        const marks = elem.querySelector('marks')?.textContent;

        if (rollNo && name && marks) {
            students.push({ rollNo, name, marks: parseFloat(marks) });
        }
    });

    return students;
}

/**
 * Extract statistics from SOAP response
 * @param {string} xmlText - SOAP response
 * @returns {Object} - Statistics
 */
function extractStatistics(xmlText) {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml');

    return {
        totalStudents: parseInt(xmlDoc.querySelector('total_students')?.textContent || '0'),
        averageMarks: parseFloat(xmlDoc.querySelector('average_marks')?.textContent || '0'),
        topScore: parseInt(xmlDoc.querySelector('top_score')?.textContent || '0'),
        topStudent: xmlDoc.querySelector('top_student')?.textContent || 'N/A'
    };
}

/**
 * Extract activity log from SOAP response
 * @param {string} xmlText - SOAP response
 * @returns {Array} - Activity log entries
 */
function extractActivityLog(xmlText) {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlText, 'text/xml');

    const activities = [];
    const activityElements = xmlDoc.querySelectorAll('activity');

    activityElements.forEach(elem => {
        const timestamp = elem.querySelector('timestamp')?.textContent;
        const action = elem.querySelector('action')?.textContent;
        const details = elem.querySelector('details')?.textContent;

        if (timestamp && action) {
            activities.push({ timestamp, action, details });
        }
    });

    return activities.reverse(); // Most recent first
}

// ==================== UI UTILITIES ====================

/**
 * Show toast notification
 * @param {string} message - Toast message
 * @param {string} type - 'success', 'error', 'warning', 'info'
 */
function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    const icons = {
        success: '✓',
        error: '✕',
        warning: '⚠',
        info: 'ℹ'
    };

    toast.innerHTML = `
        <span class="toast-icon">${icons[type]}</span>
        <div class="toast-content">${message}</div>
    `;

    const container = document.getElementById('toastContainer');
    container.appendChild(toast);

    // Auto remove after 5 seconds
    setTimeout(() => {
        toast.style.animation = 'slideInRight 0.3s ease-out reverse';
        setTimeout(() => toast.remove(), 300);
    }, 5000);
}

/**
 * Calculate grade based on marks
 * @param {number} marks - Student marks
 * @returns {string} - Grade letter
 */
function calculateGrade(marks) {
    marks = parseFloat(marks);
    if (marks >= 90) return 'A';
    if (marks >= 80) return 'B';
    if (marks >= 70) return 'C';
    if (marks >= 60) return 'D';
    return 'F';
}

/**
 * Get grade CSS class
 * @param {string} grade - Grade letter
 * @returns {string} - CSS class name
 */
function getGradeClass(grade) {
    return `grade-${grade.toLowerCase()}`;
}

/**
 * Check if student passed (marks >= 40)
 * @param {number} marks - Student marks
 * @returns {boolean}
 */
function isPassed(marks) {
    return parseFloat(marks) >= 40;
}

/**
 * Log activity to local state
 * @param {string} action - Action name
 * @param {string} summary - Action summary
 * @param {string} details - Detailed information
 */
function logActivity(action, summary, details = '') {
    const now = new Date();
    const timeStr = now.toLocaleTimeString('en-US', { hour12: true });
    
    appState.activityLog.unshift({
        timestamp: now.toISOString(),
        action: action,
        summary: summary,
        details: details,
        timeStr: timeStr
    });

    // Keep last 50 entries
    if (appState.activityLog.length > 50) {
        appState.activityLog.pop();
    }

    updateActivityFeed();
}

/**
 * Update activity feed display
 */
function updateActivityFeed() {
    const feed = document.getElementById('activityFeed');
    
    if (appState.activityLog.length === 0) {
        feed.innerHTML = `
            <div class="empty-state">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"></circle>
                    <polyline points="12 6 12 12 16 14"></polyline>
                </svg>
                <p>No activities yet</p>
            </div>
        `;
        return;
    }

    feed.innerHTML = appState.activityLog.map(activity => `
        <div class="activity-item">
            <div class="activity-time">${activity.timeStr}</div>
            <div class="activity-action">${activity.action}</div>
            <div class="activity-details">${activity.summary}</div>
        </div>
    `).join('');
}

/**
 * Show XML viewer modal
 * @param {string} xml - XML content
 */
function showXMLViewer(xml) {
    const modal = document.getElementById('xmlViewerModal');
    const content = document.getElementById('xmlViewerContent');
    content.textContent = xml;
    modal.style.display = 'flex';
}

/**
 * Close XML viewer modal
 */
function closeXMLViewer() {
    document.getElementById('xmlViewerModal').style.display = 'none';
}

/**
 * Switch tabs
 * @param {string} tabName - Tab identifier
 */
function switchTab(tabName) {
    // Hide all tabs
    document.querySelectorAll('.tab-content').forEach(tab => {
        tab.classList.remove('active');
    });

    // Show selected tab
    const selectedTab = document.getElementById(tabName);
    if (selectedTab) {
        selectedTab.classList.add('active');
        appState.currentTab = tabName;

        // Load data if needed
        if (tabName === 'all-students') {
            loadAllStudents();
        }
    }

    // Update nav links
    document.querySelectorAll('.nav-link').forEach(link => {
        link.classList.remove('active');
    });
    document.querySelector(`[data-tab="${tabName}"]`)?.classList.add('active');
}

// ==================== FORM HANDLERS ====================

/**
 * Add Student Form Handler
 */
function setupAddStudentForm() {
    const form = document.getElementById('addStudentForm');
    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        // Clear previous errors
        document.getElementById('rollNoError').textContent = '';
        document.getElementById('nameError').textContent = '';
        document.getElementById('marksError').textContent = '';

        const rollNo = document.getElementById('rollNo').value.trim();
        const studentName = document.getElementById('studentName').value.trim();
        const marks = document.getElementById('marks').value.trim();

        // Validation
        let hasError = false;

        if (!rollNo) {
            document.getElementById('rollNoError').textContent = 'Roll number is required';
            hasError = true;
        }

        if (!studentName) {
            document.getElementById('nameError').textContent = 'Student name is required';
            hasError = true;
        }

        if (!marks) {
            document.getElementById('marksError').textContent = 'Marks are required';
            hasError = true;
        } else if (isNaN(marks) || marks < 0 || marks > 100) {
            document.getElementById('marksError').textContent = 'Marks must be between 0 and 100';
            hasError = true;
        }

        if (hasError) return;

        // Show XML if enabled
        const soapRequest = SOAPClient.generateSOAPRequest('addStudent', {
            roll_no: rollNo,
            name: studentName,
            marks: marks
        });

        if (appState.xmlViewerEnabled) {
            document.getElementById('addStudentXmlDisplay').style.display = 'block';
            document.getElementById('addStudentXml').textContent = soapRequest;
        }

        // Submit
        const submitBtn = form.querySelector('button[type="submit"]');
        const originalText = submitBtn.querySelector('#submitText');
        originalText.textContent = 'Adding...';
        submitBtn.disabled = true;

        try {
            await SOAPClient.call('addStudent', {
                roll_no: rollNo,
                name: studentName,
                marks: marks
            });

            showToast('✓ Student added successfully!', 'success');
            logActivity('ADD_STUDENT', `Student ${rollNo} (${studentName}) added with ${marks} marks`);

            // Clear form
            form.reset();
            document.getElementById('addStudentXmlDisplay').style.display = 'none';

        } catch (error) {
            const errorMsg = error instanceof SOAPFault ? error.message : error.message;
            showToast(`✕ Error: ${errorMsg}`, 'error');
            logActivity('ADD_STUDENT_ERROR', `Failed to add ${rollNo}`, errorMsg);
        } finally {
            originalText.textContent = 'Add Student';
            submitBtn.disabled = false;
        }
    });
}

// ==================== SEARCH HANDLERS ====================

/**
 * Get Marks Search Handler
 */
function setupGetMarksSearch() {
    const searchBtn = document.getElementById('searchBtn');
    const searchInput = document.getElementById('searchRollNo');

    const performSearch = async () => {
        const rollNo = searchInput.value.trim();

        if (!rollNo) {
            showToast('⚠ Please enter a roll number', 'warning');
            return;
        }

        searchBtn.disabled = true;
        searchBtn.innerHTML = '<span class="spinner"></span>Searching...';

        try {
            const response = await SOAPClient.call('getMarks', {
                roll_no: rollNo
            });

            const student = extractStudentData(response);

            if (student.rollNo) {
                // Display result
                const resultContainer = document.getElementById('marksResult');
                document.getElementById('resultRollNo').textContent = student.rollNo;
                document.getElementById('resultName').textContent = student.name;
                document.getElementById('resultMarks').textContent = student.marks;

                resultContainer.style.display = 'block';
                document.getElementById('marksEmpty').style.display = 'none';

                // Show XML if enabled
                if (appState.xmlViewerEnabled) {
                    document.getElementById('marksXmlDisplay').style.display = 'block';
                    document.getElementById('marksXml').textContent = response;
                }

                logActivity('GET_MARKS', `Retrieved marks for ${rollNo}`, `Marks: ${student.marks}`);
                showToast(`✓ Found: ${student.name} (${student.marks} marks)`, 'success');
            } else {
                showToast('✕ Student not found', 'error');
                logActivity('GET_MARKS_NOT_FOUND', `${rollNo} not found`);
            }

        } catch (error) {
            const errorMsg = error instanceof SOAPFault ? error.message : error.message;
            showToast(`✕ Error: ${errorMsg}`, 'error');
            logActivity('GET_MARKS_ERROR', `Failed to fetch ${rollNo}`, errorMsg);
        } finally {
            searchBtn.disabled = false;
            searchBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"></circle><polyline points="21 21 16.65 16.65"></polyline></svg>Search';
        }
    };

    searchBtn.addEventListener('click', performSearch);
    searchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') performSearch();
    });

    // Close result
    document.getElementById('closeResult').addEventListener('click', () => {
        document.getElementById('marksResult').style.display = 'none';
        document.getElementById('marksXmlDisplay').style.display = 'none';
        document.getElementById('marksEmpty').style.display = 'block';
        searchInput.value = '';
    });
}

// ==================== TABLE HANDLERS ====================

/**
 * Load all students table
 */
async function loadAllStudents() {
    const tbody = document.getElementById('studentsTableBody');
    const emptyState = document.getElementById('tableEmpty');

    try {
        const response = await SOAPClient.call('getAllStudents');
        const students = extractAllStudents(response);

        appState.studentCache.list = students;
        appState.studentCache.filteredList = students;

        if (students.length === 0) {
            tbody.innerHTML = '';
            emptyState.style.display = 'block';
            logActivity('GET_ALL_STUDENTS', 'No students in database');
            return;
        }

        emptyState.style.display = 'none';
        
        tbody.innerHTML = students.map(student => {
            const grade = calculateGrade(student.marks);
            const passed = isPassed(student.marks);
            const status = passed ? 'Pass' : 'Fail';
            const statusClass = passed ? 'status-pass' : 'status-fail';

            return `
                <tr>
                    <td>${student.rollNo}</td>
                    <td>${student.name}</td>
                    <td>${parseFloat(student.marks).toFixed(2)}</td>
                    <td><span class="grade-badge ${getGradeClass(grade)}">${grade}</span></td>
                    <td><span class="${statusClass}">${status}</span></td>
                </tr>
            `;
        }).join('');

        logActivity('GET_ALL_STUDENTS', `Retrieved ${students.length} students`);
        showToast(`✓ Loaded ${students.length} students`, 'success');

    } catch (error) {
        const errorMsg = error instanceof SOAPFault ? error.message : error.message;
        tbody.innerHTML = `<tr><td colspan="5" class="text-center">Error loading students: ${errorMsg}</td></tr>`;
        showToast(`✕ Error: ${errorMsg}`, 'error');
        logActivity('GET_ALL_STUDENTS_ERROR', 'Failed to load students', errorMsg);
    }
}

/**
 * Filter table by search input
 */
function setupTableFilter() {
    const filterInput = document.getElementById('tableFilter');
    filterInput.addEventListener('input', (e) => {
        const searchTerm = e.target.value.toLowerCase();
        const tbody = document.getElementById('studentsTableBody');

        if (!searchTerm) {
            appState.studentCache.filteredList = appState.studentCache.list;
        } else {
            appState.studentCache.filteredList = appState.studentCache.list.filter(student => 
                student.rollNo.toLowerCase().includes(searchTerm) ||
                student.name.toLowerCase().includes(searchTerm)
            );
        }

        // Update table
        if (appState.studentCache.filteredList.length === 0) {
            tbody.innerHTML = `<tr><td colspan="5" class="text-center">No students found</td></tr>`;
            return;
        }

        tbody.innerHTML = appState.studentCache.filteredList.map(student => {
            const grade = calculateGrade(student.marks);
            const passed = isPassed(student.marks);
            const status = passed ? 'Pass' : 'Fail';
            const statusClass = passed ? 'status-pass' : 'status-fail';

            return `
                <tr>
                    <td>${student.rollNo}</td>
                    <td>${student.name}</td>
                    <td>${parseFloat(student.marks).toFixed(2)}</td>
                    <td><span class="grade-badge ${getGradeClass(grade)}">${grade}</span></td>
                    <td><span class="${statusClass}">${status}</span></td>
                </tr>
            `;
        }).join('');
    });
}

// ==================== DASHBOARD HANDLERS ====================

/**
 * Load and display dashboard statistics
 */
async function loadDashboardStats() {
    try {
        const response = await SOAPClient.call('getStatistics');
        const stats = extractStatistics(response);

        document.getElementById('totalStudents').textContent = stats.totalStudents;
        document.getElementById('averageMarks').textContent = stats.averageMarks.toFixed(2);
        document.getElementById('topScore').textContent = stats.topScore;
        document.getElementById('topStudent').textContent = stats.topStudent;

        logActivity('LOAD_STATS', `Dashboard stats loaded: ${stats.totalStudents} students, avg ${stats.averageMarks.toFixed(2)}`);

    } catch (error) {
        const errorMsg = error instanceof SOAPFault ? error.message : error.message;
        showToast(`⚠ Could not load statistics: ${errorMsg}`, 'warning');
        logActivity('LOAD_STATS_ERROR', 'Failed to load statistics', errorMsg);
    }
}

/**
 * Load recent activity log
 */
async function loadActivityLog() {
    try {
        const response = await SOAPClient.call('getActivityLog', { limit: '10' });
        const activities = extractActivityLog(response);

        if (activities.length > 0) {
            activities.forEach(activity => {
                if (!appState.activityLog.some(a => a.timestamp === activity.timestamp)) {
                    const date = new Date(activity.timestamp);
                    const timeStr = date.toLocaleTimeString('en-US', { hour12: true });

                    appState.activityLog.unshift({
                        timestamp: activity.timestamp,
                        action: activity.action,
                        summary: activity.details,
                        timeStr: timeStr
                    });
                }
            });

            updateActivityFeed();
        }

    } catch (error) {
        // Activity log is bonus feature, don't show errors
        console.log('Activity log not available');
    }
}

// ==================== EVENT LISTENERS ====================

document.addEventListener('DOMContentLoaded', () => {
    // Tab navigation
    document.querySelectorAll('.nav-link').forEach(link => {
        link.addEventListener('click', (e) => {
            e.preventDefault();
            switchTab(link.dataset.tab);
        });
    });

    // XML Viewer toggle
    document.getElementById('xmlToggle').addEventListener('click', () => {
        appState.xmlViewerEnabled = !appState.xmlViewerEnabled;
        const btn = document.getElementById('xmlToggle');
        btn.style.color = appState.xmlViewerEnabled ? 'var(--primary-color)' : 'var(--text-secondary)';
        
        const status = appState.xmlViewerEnabled ? 'enabled' : 'disabled';
        showToast(`XML Viewer ${status}`, 'info');
    });

    // Close modal
    document.getElementById('closeModal').addEventListener('click', closeXMLViewer);
    document.getElementById('xmlViewerModal').addEventListener('click', (e) => {
        if (e.target.id === 'xmlViewerModal') closeXMLViewer();
    });

    // Dashboard refresh
    document.getElementById('refreshStats').addEventListener('click', () => {
        loadDashboardStats();
        loadActivityLog();
        showToast('⟳ Refreshing dashboard...', 'info');
    });

    // Clear activity
    document.getElementById('clearActivity').addEventListener('click', () => {
        appState.activityLog = [];
        updateActivityFeed();
        showToast('Activity cleared', 'info');
    });

    // Reload all students
    document.getElementById('loadAllBtn').addEventListener('click', () => {
        loadAllStudents();
    });

    // Setup forms and search
    setupAddStudentForm();
    setupGetMarksSearch();
    setupTableFilter();

    // Initial load
    loadDashboardStats();
    loadActivityLog();

    logActivity('APP_INIT', 'Student Management Dashboard loaded');
    showToast('✓ Dashboard ready', 'success');
});
