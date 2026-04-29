#!/usr/bin/env python3
"""
Production-Ready SOAP-based Student Management Web Service
Pure WSGI Implementation - No external dependencies needed (Python 3.14+ compatible)

Features:
- SOAP Envelope + Body structure
- Manual WSDL generation
- Namespace handling
- SOAP Fault handling
- XML validation
- Logging system
- Activity tracking
- In-memory storage with XML persistence
"""

import logging
import xml.etree.ElementTree as ET
from datetime import datetime
from typing import Dict, List, Optional, Tuple

# ==================== LOGGING SETUP ====================
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s',
    handlers=[
        logging.FileHandler('/tmp/soap_service.log'),
        logging.StreamHandler()
    ]
)
logger = logging.getLogger(__name__)

# ==================== DATA STORAGE ====================

class StudentDataStore:
    """In-memory student data storage with XML persistence"""
    
    def __init__(self):
        self.students: Dict[str, Dict] = {}
        self.activity_log: List[Dict] = []
        self.xml_file = '/tmp/students.xml'
        self.load_from_xml()
        logger.info("StudentDataStore initialized")
    
    def add_activity(self, action: str, details: str):
        """Log an activity"""
        log_entry = {
            'timestamp': datetime.now().isoformat(),
            'action': action,
            'details': details
        }
        self.activity_log.append(log_entry)
        logger.info(f"Activity logged: {action} - {details}")
    
    def add_student(self, roll_no: str, name: str, marks: str):
        """Add or update a student"""
        try:
            marks_val = float(marks)
            self.students[roll_no] = {
                'rollNo': roll_no,
                'name': name,
                'marks': marks_val,
                'created_at': datetime.now().isoformat()
            }
            self.add_activity('ADD_STUDENT', f'Student {roll_no} ({name}) added with {marks} marks')
            self.save_to_xml()
            logger.info(f"Student added: {roll_no}")
            return True
        except Exception as e:
            logger.error(f"Error adding student: {str(e)}")
            return False
    
    def get_marks(self, roll_no: str) -> Optional[Dict]:
        """Get marks for a student"""
        if roll_no in self.students:
            self.add_activity('GET_MARKS', f'Marks fetched for {roll_no}')
            logger.info(f"Marks retrieved for: {roll_no}")
            return self.students[roll_no]
        logger.warning(f"Student not found: {roll_no}")
        return None
    
    def get_all_students(self) -> List[Dict]:
        """Get all students"""
        self.add_activity('GET_ALL', f'Retrieved {len(self.students)} students')
        logger.info(f"All students retrieved: {len(self.students)} records")
        return list(self.students.values())
    
    def save_to_xml(self):
        """Save students to XML file"""
        try:
            root = ET.Element('students')
            root.set('xmlns', 'http://soapwebservice.local/student')
            root.set('exported', datetime.now().isoformat())
            
            for roll_no, student in self.students.items():
                student_elem = ET.SubElement(root, 'student')
                
                roll_elem = ET.SubElement(student_elem, 'rollNo')
                roll_elem.text = student['rollNo']
                
                name_elem = ET.SubElement(student_elem, 'name')
                name_elem.text = student['name']
                
                marks_elem = ET.SubElement(student_elem, 'marks')
                marks_elem.text = str(student['marks'])
                
                created_elem = ET.SubElement(student_elem, 'created_at')
                created_elem.text = student['created_at']
            
            tree = ET.ElementTree(root)
            tree.write(self.xml_file, encoding='utf-8', xml_declaration=True)
            logger.info(f"Students saved to XML: {self.xml_file}")
        except Exception as e:
            logger.error(f"Error saving to XML: {str(e)}")
    
    def load_from_xml(self):
        """Load students from XML file"""
        try:
            tree = ET.parse(self.xml_file)
            root = tree.getroot()
            
            for student_elem in root.findall('.//student'):
                roll_no_elem = student_elem.find('rollNo')
                name_elem = student_elem.find('name')
                marks_elem = student_elem.find('marks')
                created_elem = student_elem.find('created_at')
                
                if roll_no_elem is not None and name_elem is not None and marks_elem is not None:
                    self.students[roll_no_elem.text] = {
                        'rollNo': roll_no_elem.text,
                        'name': name_elem.text,
                        'marks': float(marks_elem.text),
                        'created_at': created_elem.text if created_elem is not None else datetime.now().isoformat()
                    }
            
            logger.info(f"Loaded {len(self.students)} students from XML")
        except FileNotFoundError:
            logger.info("No existing XML file found, starting fresh")
        except Exception as e:
            logger.error(f"Error loading from XML: {str(e)}")
    
    def get_statistics(self) -> Dict:
        """Get statistics about students"""
        if not self.students:
            return {
                'total_students': 0,
                'average_marks': 0,
                'top_score': 0,
                'top_student': None
            }
        
        marks_list = [s['marks'] for s in self.students.values()]
        avg_marks = sum(marks_list) / len(marks_list)
        top_marks = max(marks_list)
        top_student = next(s for s in self.students.values() if s['marks'] == top_marks)
        
        return {
            'total_students': len(self.students),
            'average_marks': avg_marks,
            'top_score': top_marks,
            'top_student': top_student['name']
        }
    
    def get_activity_log(self, limit: int = 10) -> List[Dict]:
        """Get recent activity log"""
        return self.activity_log[-limit:]


# ==================== SOAP RESPONSE BUILDERS ====================

def build_soap_response(method_name: str, result_xml: str) -> str:
    """Build complete SOAP response"""
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:ns="http://soapwebservice.local/student">
  <soap:Body>
    <ns:{method_name}Response>
      <ns:{method_name}Result>
{result_xml}
      </ns:{method_name}Result>
    </ns:{method_name}Response>
  </soap:Body>
</soap:Envelope>"""

def build_soap_fault(code: str, string: str, detail: str) -> str:
    """Build SOAP Fault response"""
    return f"""<?xml version="1.0" encoding="UTF-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <soap:Fault>
      <faultcode>{code}</faultcode>
      <faultstring>{string}</faultstring>
      <detail>{detail}</detail>
    </soap:Fault>
  </soap:Body>
</soap:Envelope>"""

def build_wsdl() -> str:
    """Build WSDL document"""
    return """<?xml version="1.0" encoding="UTF-8"?>
<definitions xmlns="http://schemas.xmlsoap.org/wsdl/" 
             xmlns:soap="http://schemas.xmlsoap.org/wsdl/soap/" 
             xmlns:tns="http://soapwebservice.local/student" 
             xmlns:xsd="http://www.w3.org/2001/XMLSchema" 
             targetNamespace="http://soapwebservice.local/student">
  
  <types>
    <xsd:schema targetNamespace="http://soapwebservice.local/student">
      <xsd:element name="Student">
        <xsd:complexType>
          <xsd:sequence>
            <xsd:element name="rollNo" type="xsd:string"/>
            <xsd:element name="name" type="xsd:string"/>
            <xsd:element name="marks" type="xsd:decimal"/>
          </xsd:sequence>
        </xsd:complexType>
      </xsd:element>
    </xsd:schema>
  </types>

  <message name="addStudentRequest">
    <part name="roll_no" type="xsd:string"/>
    <part name="name" type="xsd:string"/>
    <part name="marks" type="xsd:decimal"/>
  </message>
  <message name="addStudentResponse">
    <part name="result" type="xsd:string"/>
  </message>

  <message name="getMarksRequest">
    <part name="roll_no" type="xsd:string"/>
  </message>
  <message name="getMarksResponse">
    <part name="result" type="tns:Student"/>
  </message>

  <message name="getAllStudentsRequest"/>
  <message name="getAllStudentsResponse">
    <part name="result" type="xsd:string"/>
  </message>

  <message name="getStatisticsRequest"/>
  <message name="getStatisticsResponse">
    <part name="result" type="xsd:string"/>
  </message>

  <message name="getActivityLogRequest">
    <part name="limit" type="xsd:integer"/>
  </message>
  <message name="getActivityLogResponse">
    <part name="result" type="xsd:string"/>
  </message>

  <portType name="StudentManagementServicePortType">
    <operation name="addStudent">
      <input message="tns:addStudentRequest"/>
      <output message="tns:addStudentResponse"/>
    </operation>
    <operation name="getMarks">
      <input message="tns:getMarksRequest"/>
      <output message="tns:getMarksResponse"/>
    </operation>
    <operation name="getAllStudents">
      <input message="tns:getAllStudentsRequest"/>
      <output message="tns:getAllStudentsResponse"/>
    </operation>
    <operation name="getStatistics">
      <input message="tns:getStatisticsRequest"/>
      <output message="tns:getStatisticsResponse"/>
    </operation>
    <operation name="getActivityLog">
      <input message="tns:getActivityLogRequest"/>
      <output message="tns:getActivityLogResponse"/>
    </operation>
  </portType>

  <binding name="StudentManagementServiceBinding" type="tns:StudentManagementServicePortType">
    <soap:binding transport="http://schemas.xmlsoap.org/soap/http"/>
    <operation name="addStudent">
      <soap:operation soapAction="addStudent"/>
      <input><soap:body use="literal"/></input>
      <output><soap:body use="literal"/></output>
    </operation>
    <operation name="getMarks">
      <soap:operation soapAction="getMarks"/>
      <input><soap:body use="literal"/></input>
      <output><soap:body use="literal"/></output>
    </operation>
    <operation name="getAllStudents">
      <soap:operation soapAction="getAllStudents"/>
      <input><soap:body use="literal"/></input>
      <output><soap:body use="literal"/></output>
    </operation>
    <operation name="getStatistics">
      <soap:operation soapAction="getStatistics"/>
      <input><soap:body use="literal"/></input>
      <output><soap:body use="literal"/></output>
    </operation>
    <operation name="getActivityLog">
      <soap:operation soapAction="getActivityLog"/>
      <input><soap:body use="literal"/></input>
      <output><soap:body use="literal"/></output>
    </operation>
  </binding>

  <service name="StudentManagementService">
    <port name="StudentManagementServicePort" binding="tns:StudentManagementServiceBinding">
      <soap:address location="http://localhost:8000/"/>
    </port>
  </service>
</definitions>"""

# ==================== GLOBAL DATA STORE ====================
data_store = StudentDataStore()

# ==================== SOAP HANDLERS ====================

def handle_add_student(roll_no: str, name: str, marks: str) -> Tuple[int, str]:
    """Handle addStudent SOAP request"""
    logger.info(f"SOAP Call: addStudent - rollNo={roll_no}, name={name}, marks={marks}")
    
    # Validation
    if not roll_no or not roll_no.strip():
        error = "Roll number cannot be empty"
        logger.warning(f"Validation error: {error}")
        return 400, build_soap_fault('soap:Client', error, 'Invalid roll number')
    
    if not name or not name.strip():
        error = "Student name cannot be empty"
        logger.warning(f"Validation error: {error}")
        return 400, build_soap_fault('soap:Client', error, 'Invalid name')
    
    try:
        marks_val = float(marks)
        if marks_val < 0 or marks_val > 100:
            error = "Marks must be between 0 and 100"
            logger.warning(f"Validation error: {error}")
            return 400, build_soap_fault('soap:Client', error, 'Invalid marks range')
    except:
        error = f"Invalid marks format"
        logger.warning(f"Validation error: {error}")
        return 400, build_soap_fault('soap:Client', error, 'Marks must be numeric')
    
    if data_store.add_student(roll_no, name, marks):
        success_msg = f"Student {roll_no} added successfully"
        logger.info(success_msg)
        return 200, build_soap_response('addStudent', f"        <result>{success_msg}</result>")
    else:
        error = "Failed to add student"
        logger.error(error)
        return 500, build_soap_fault('soap:Server', error, 'Internal server error')

def handle_get_marks(roll_no: str) -> Tuple[int, str]:
    """Handle getMarks SOAP request"""
    logger.info(f"SOAP Call: getMarks - rollNo={roll_no}")
    
    if not roll_no or not roll_no.strip():
        error = "Roll number cannot be empty"
        logger.warning(f"Validation error: {error}")
        return 400, build_soap_fault('soap:Client', error, 'Invalid roll number')
    
    student = data_store.get_marks(roll_no)
    
    if student:
        logger.info(f"Student found: {roll_no}")
        result = f"""        <rollNo>{student['rollNo']}</rollNo>
        <name>{student['name']}</name>
        <marks>{student['marks']}</marks>"""
        return 200, build_soap_response('getMarks', result)
    else:
        error = f"Student with roll number {roll_no} not found"
        logger.warning(error)
        return 404, build_soap_fault('soap:Client', error, 'Student does not exist')

def handle_get_all_students() -> Tuple[int, str]:
    """Handle getAllStudents SOAP request"""
    logger.info("SOAP Call: getAllStudents")
    
    try:
        students_data = data_store.get_all_students()
        
        if not students_data:
            logger.info("No students found in database")
            result = """        <total_count>0</total_count>
        <average_marks>0</average_marks>"""
            return 200, build_soap_response('getAllStudents', result)
        
        # Build student elements
        students_xml = ""
        for s in students_data:
            students_xml += f"""        <student>
          <rollNo>{s['rollNo']}</rollNo>
          <name>{s['name']}</name>
          <marks>{s['marks']}</marks>
        </student>
"""
        
        avg = sum(s['marks'] for s in students_data) / len(students_data)
        
        result = f"""{students_xml}        <total_count>{len(students_data)}</total_count>
        <average_marks>{avg:.2f}</average_marks>"""
        
        logger.info(f"Retrieved {len(students_data)} students")
        return 200, build_soap_response('getAllStudents', result)
    except Exception as e:
        error = f"Failed to retrieve students: {str(e)}"
        logger.error(error)
        return 500, build_soap_fault('soap:Server', error, 'Internal server error')

def handle_get_statistics() -> Tuple[int, str]:
    """Handle getStatistics SOAP request"""
    logger.info("SOAP Call: getStatistics")
    
    try:
        stats = data_store.get_statistics()
        
        result = f"""        <total_students>{stats['total_students']}</total_students>
        <average_marks>{stats['average_marks']:.2f}</average_marks>
        <top_score>{stats['top_score']}</top_score>
        <top_student>{stats['top_student'] or 'N/A'}</top_student>"""
        
        logger.info("Statistics retrieved successfully")
        return 200, build_soap_response('getStatistics', result)
    except Exception as e:
        error = f"Failed to retrieve statistics: {str(e)}"
        logger.error(error)
        return 500, build_soap_fault('soap:Server', error, 'Internal server error')

def handle_get_activity_log(limit: int) -> Tuple[int, str]:
    """Handle getActivityLog SOAP request"""
    logger.info(f"SOAP Call: getActivityLog - limit={limit}")
    
    try:
        activities = data_store.get_activity_log(limit)
        
        activities_xml = ""
        for activity in activities:
            activities_xml += f"""        <activity>
          <timestamp>{activity['timestamp']}</timestamp>
          <action>{activity['action']}</action>
          <details>{activity['details']}</details>
        </activity>
"""
        
        result = f"""{activities_xml}        <count>{len(activities)}</count>"""
        
        logger.info(f"Activity log retrieved: {len(activities)} entries")
        return 200, build_soap_response('getActivityLog', result)
    except Exception as e:
        error = f"Failed to retrieve activity log: {str(e)}"
        logger.error(error)
        return 500, build_soap_fault('soap:Server', error, 'Internal server error')

# ==================== WSGI APPLICATION ====================

def application(environ, start_response):
    """WSGI application"""
    
    # CORS headers for cross-origin requests from frontend
    cors_headers = [
        ('Access-Control-Allow-Origin', '*'),
        ('Access-Control-Allow-Methods', 'GET, POST, OPTIONS'),
        ('Access-Control-Allow-Headers', 'Content-Type, SOAPAction'),
        ('Content-type', 'application/xml; charset=utf-8')
    ]
    
    # Handle OPTIONS preflight requests
    if environ['REQUEST_METHOD'] == 'OPTIONS':
        start_response('200 OK', cors_headers)
        return [b'']
    
    # Only accept POST
    if environ['REQUEST_METHOD'] != 'POST':
        # Serve WSDL for GET requests
        wsdl = build_wsdl()
        status = '200 OK'
        start_response(status, cors_headers)
        return [wsdl.encode('utf-8')]
    
    # Read POST body
    try:
        content_length = int(environ.get('CONTENT_LENGTH', 0))
        body = environ['wsgi.input'].read(content_length).decode('utf-8')
    except:
        status = '400 Bad Request'
        response_headers = [('Content-type', 'text/plain')]
        start_response(status, response_headers)
        return [b'Invalid request']
    
    logger.info(f"SOAP Request received, length: {len(body)}")
    
    # Parse SOAP request
    try:
        root = ET.fromstring(body)
        
        # Extract method name and parameters
        namespaces = {
            'soap': 'http://schemas.xmlsoap.org/soap/envelope/',
            'tns': 'http://soapwebservice.local/student'
        }
        
        # Find Body
        body_elem = root.find('.//soap:Body', namespaces) or root.find('.//Body')
        if body_elem is None:
            raise Exception("No SOAP Body found")
        
        # Get first child (the method call)
        method_elem = body_elem[0]
        method_name = method_elem.tag.split('}')[-1]  # Remove namespace
        
        logger.info(f"Method called: {method_name}")
        
        def _get_text(elem, tag_name):
            for child in elem.iter():
                if child.tag.endswith(f'}}{tag_name}') or child.tag == tag_name:
                    return child.text
            return None
        
        # Call appropriate handler
        if method_name == 'addStudent':
            roll_no_text = _get_text(method_elem, 'roll_no')
            name_text = _get_text(method_elem, 'name')
            marks_text = _get_text(method_elem, 'marks')
            
            if roll_no_text is None or name_text is None or marks_text is None:
                raise Exception("Missing parameters")
            
            status_code, response = handle_add_student(roll_no_text or '', name_text or '', marks_text or '')
        
        elif method_name == 'getMarks':
            roll_no_text = _get_text(method_elem, 'roll_no')
            if roll_no_text is None:
                raise Exception("Missing roll_no parameter")
            status_code, response = handle_get_marks(roll_no_text or '')
        
        elif method_name == 'getAllStudents':
            status_code, response = handle_get_all_students()
        
        elif method_name == 'getStatistics':
            status_code, response = handle_get_statistics()
        
        elif method_name == 'getActivityLog':
            limit_text = _get_text(method_elem, 'limit')
            limit = int(limit_text) if limit_text is not None else 10
            status_code, response = handle_get_activity_log(limit)
        
        else:
            raise Exception(f"Unknown method: {method_name}")
    
    except Exception as e:
        logger.error(f"Error processing SOAP request: {str(e)}")
        status_code = 400
        response = build_soap_fault('soap:Server', str(e), 'Error processing request')
    
    # Send response with CORS headers
    status = f'{status_code} {"OK" if status_code == 200 else "Error"}'
    cors_headers = [
        ('Access-Control-Allow-Origin', '*'),
        ('Access-Control-Allow-Methods', 'GET, POST, OPTIONS'),
        ('Access-Control-Allow-Headers', 'Content-Type, SOAPAction'),
        ('Content-type', 'application/xml; charset=utf-8')
    ]
    start_response(status, cors_headers)
    return [response.encode('utf-8')]


if __name__ == '__main__':
    """Run the SOAP service locally"""
    from wsgiref.simple_server import make_server
    
    logger.info("=" * 60)
    logger.info("Starting SOAP Student Management Service")
    logger.info("=" * 60)
    logger.info("WSDL available at: http://localhost:8000/?wsdl")
    logger.info("Press Ctrl+C to stop the server")
    logger.info("=" * 60)
    
    server = make_server('0.0.0.0', 8000, application)
    server.serve_forever()
