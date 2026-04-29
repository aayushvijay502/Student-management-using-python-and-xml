#!/bin/bash
# 🚀 QUICK START COMMANDS FOR SOAP STUDENT MANAGEMENT APP

echo "=========================================="
echo "SOAP Student Management - Quick Start"
echo "=========================================="

# Color codes
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo -e "\n${BLUE}📁 Project Location:${NC}"
echo "/Users/govindnair/soapwebservice"

echo -e "\n${YELLOW}📋 PROJECT STRUCTURE:${NC}"
echo "├── backend/"
echo "│   ├── student_service.py   (SOAP Service)"
echo "│   └── requirements.txt      (No deps needed!)"
echo "├── frontend/"
echo "│   ├── index.html           (Dashboard)"
echo "│   ├── style.css            (Glassmorphism)"
echo "│   └── script.js            (SOAP Client)"
echo "├── README.md                (Full guide)"
echo "└── DELIVERY_SUMMARY.md      (This summary)"

echo -e "\n${GREEN}🚀 QUICK START (2 TERMINALS):${NC}"

echo -e "\n${BLUE}Terminal 1: Start Backend SOAP Service${NC}"
cat << 'EOF'
cd /Users/govindnair/soapwebservice
source venv/bin/activate  # (only if venv created)
python3 backend/student_service.py

# Expected output:
# ============================================================
# Starting SOAP Student Management Service
# ============================================================
# WSDL available at: http://localhost:8000/?wsdl
# Press Ctrl+C to stop the server
# ============================================================
EOF

echo -e "\n${BLUE}Terminal 2: Start Frontend Web Server${NC}"
cat << 'EOF'
cd /Users/govindnair/soapwebservice/frontend
python3 -m http.server 9000

# Expected output:
# Serving HTTP on 0.0.0.0 port 9000 (http://0.0.0.0:9000/) ...
EOF

echo -e "\n${GREEN}🌐 OPEN IN BROWSER:${NC}"
echo "http://localhost:9000"

echo -e "\n${YELLOW}📊 CHECK WSDL:${NC}"
echo "http://localhost:8000/"

echo -e "\n${YELLOW}📝 VIEW SERVICE LOGS:${NC}"
echo "tail -f /tmp/soap_service.log"

echo -e "\n${YELLOW}💾 VIEW STORED DATA (XML):${NC}"
echo "cat /tmp/students.xml"

echo -e "\n${BLUE}🧪 TEST COMMANDS (curl):${NC}"

echo -e "\n${BLUE}1. Add Student:${NC}"
cat << 'EOF'
curl -X POST -H "Content-Type: text/xml" http://localhost:8000/ \
  -d '<?xml version="1.0"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:tns="http://soapwebservice.local/student">
  <soap:Body>
    <tns:addStudent>
      <tns:roll_no>CS001</tns:roll_no>
      <tns:name>John Doe</tns:name>
      <tns:marks>95</tns:marks>
    </tns:addStudent>
  </soap:Body>
</soap:Envelope>'
EOF

echo -e "\n${BLUE}2. Get Marks:${NC}"
cat << 'EOF'
curl -X POST -H "Content-Type: text/xml" http://localhost:8000/ \
  -d '<?xml version="1.0"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:tns="http://soapwebservice.local/student">
  <soap:Body>
    <tns:getMarks>
      <tns:roll_no>CS001</tns:roll_no>
    </tns:getMarks>
  </soap:Body>
</soap:Envelope>'
EOF

echo -e "\n${BLUE}3. Get All Students:${NC}"
cat << 'EOF'
curl -X POST -H "Content-Type: text/xml" http://localhost:8000/ \
  -d '<?xml version="1.0"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:tns="http://soapwebservice.local/student">
  <soap:Body>
    <tns:getAllStudents/>
  </soap:Body>
</soap:Envelope>'
EOF

echo -e "\n${YELLOW}🎨 UI FEATURES:${NC}"
echo "✓ Dashboard - Stats cards, activity feed"
echo "✓ Add Student - Form with validation"
echo "✓ Get Marks - Search interface"
echo "✓ All Students - Filterable table with grades"
echo "✓ XML Viewer - Toggle to see SOAP messages"
echo "✓ Toast Notifications - Success/error feedback"
echo "✓ Dark Theme - Premium glassmorphism design"

echo -e "\n${YELLOW}🚀 DEPLOYMENT:${NC}"
echo "Production: gunicorn -w 4 -b 0.0.0.0:8000 backend.student_service:application"
echo "Render.com: Build cmd: 'pip install -r backend/requirements.txt'"
echo "             Start cmd: 'python backend/student_service.py'"

echo -e "\n${YELLOW}📚 DOCUMENTATION:${NC}"
echo "README.md          - Full setup & usage guide"
echo "DELIVERY_SUMMARY.md - Project overview & features"
echo "backend/student_service.py - Well-commented code"
echo "frontend/script.js - SOAP client implementation"

echo -e "\n${GREEN}✅ READY TO GO!${NC}"
echo "For detailed docs, see: README.md"
echo "=========================================="
