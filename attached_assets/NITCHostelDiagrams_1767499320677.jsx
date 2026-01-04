import React, { useState } from 'react';

export default function NITCHostelDiagrams() {
  const [activeTab, setActiveTab] = useState('overview');

  const tabs = [
    { id: 'overview', label: 'System Overview', icon: '🏗️' },
    { id: 'booking', label: 'Booking Workflow', icon: '📋' },
    { id: 'approval', label: 'Approval Flow', icon: '✅' },
    { id: 'payment', label: 'Payment Flow', icon: '💳' },
    { id: 'bulk', label: 'Bulk Booking', icon: '📦' },
    { id: 'room', label: 'Room Allocation', icon: '🚪' },
    { id: 'usecase', label: 'Use Cases', icon: '👥' },
    { id: 'er', label: 'ER Diagram', icon: '🗄️' },
    { id: 'sequence', label: 'Sequence Diagrams', icon: '🔄' },
  ];

  return (
    <div style={{ 
      minHeight: '100vh', 
      background: 'linear-gradient(135deg, #1e3a5f 0%, #0f2940 100%)',
      fontFamily: "'Segoe UI', system-ui, sans-serif",
      color: '#e8e6e3'
    }}>
      {/* Header */}
      <header style={{
        background: 'rgba(0,0,0,0.3)',
        borderBottom: '1px solid rgba(201, 162, 39, 0.3)',
        padding: '20px 40px'
      }}>
        <h1 style={{ 
          margin: 0, 
          fontSize: 28, 
          fontWeight: 700,
          color: '#fff'
        }}>
          NITC Hostel Management System
          <span style={{ 
            color: '#c9a227', 
            display: 'block', 
            fontSize: 16, 
            fontWeight: 400, 
            marginTop: 4 
          }}>
            Workflow & System Diagrams
          </span>
        </h1>
      </header>

      {/* Tab Navigation */}
      <nav style={{
        display: 'flex',
        gap: 4,
        padding: '16px 40px',
        background: 'rgba(0,0,0,0.2)',
        overflowX: 'auto',
        flexWrap: 'wrap'
      }}>
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            style={{
              padding: '10px 20px',
              border: 'none',
              borderRadius: 8,
              background: activeTab === tab.id ? '#c9a227' : 'rgba(255,255,255,0.1)',
              color: activeTab === tab.id ? '#1e3a5f' : '#e8e6e3',
              cursor: 'pointer',
              fontSize: 14,
              fontWeight: activeTab === tab.id ? 600 : 400,
              display: 'flex',
              alignItems: 'center',
              gap: 8,
              transition: 'all 0.2s',
              whiteSpace: 'nowrap'
            }}
          >
            <span>{tab.icon}</span>
            {tab.label}
          </button>
        ))}
      </nav>

      {/* Content */}
      <main style={{ padding: '40px', maxWidth: 1400, margin: '0 auto' }}>
        {activeTab === 'overview' && <SystemOverview />}
        {activeTab === 'booking' && <BookingWorkflow />}
        {activeTab === 'approval' && <ApprovalWorkflow />}
        {activeTab === 'payment' && <PaymentFlow />}
        {activeTab === 'bulk' && <BulkBookingFlow />}
        {activeTab === 'room' && <RoomAllocationFlow />}
        {activeTab === 'usecase' && <UseCaseDiagram />}
        {activeTab === 'er' && <ERDiagram />}
        {activeTab === 'sequence' && <SequenceDiagrams />}
      </main>
    </div>
  );
}

// =====================================================
// 1. SYSTEM ARCHITECTURE OVERVIEW
// =====================================================
function SystemOverview() {
  return (
    <DiagramContainer title="System Architecture Overview" description="High-level architecture of the NITC Hostel Management System showing all major components and their interactions.">
      <svg viewBox="0 0 1200 800" style={{ width: '100%', height: 'auto' }}>
        <defs>
          <linearGradient id="headerGrad" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#c9a227" />
            <stop offset="100%" stopColor="#a8851d" />
          </linearGradient>
          <linearGradient id="boxGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#2d4a6f" />
            <stop offset="100%" stopColor="#1e3a5f" />
          </linearGradient>
          <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="2" dy="4" stdDeviation="4" floodOpacity="0.3"/>
          </filter>
        </defs>

        {/* Title */}
        <text x="600" y="40" textAnchor="middle" fill="#c9a227" fontSize="24" fontWeight="bold">
          NITC Hostel Management System - Architecture
        </text>

        {/* Users Layer */}
        <g transform="translate(50, 80)">
          <rect x="0" y="0" width="1100" height="100" rx="10" fill="rgba(201,162,39,0.1)" stroke="#c9a227" strokeWidth="2"/>
          <text x="20" y="25" fill="#c9a227" fontSize="14" fontWeight="bold">USERS</text>
          
          {/* User Icons */}
          {[
            { x: 100, label: 'Guest', icon: '👤' },
            { x: 280, label: 'Faculty', icon: '👨‍🏫' },
            { x: 460, label: 'Department', icon: '🏛️' },
            { x: 640, label: 'Warden', icon: '👨‍💼' },
            { x: 820, label: 'Admin', icon: '⚙️' },
            { x: 1000, label: 'Accounts', icon: '💰' }
          ].map((user, i) => (
            <g key={i} transform={`translate(${user.x}, 40)`}>
              <circle cx="25" cy="20" r="25" fill="#2d4a6f" stroke="#c9a227" strokeWidth="2"/>
              <text x="25" y="28" textAnchor="middle" fontSize="24">{user.icon}</text>
              <text x="25" y="70" textAnchor="middle" fill="#e8e6e3" fontSize="12">{user.label}</text>
            </g>
          ))}
        </g>

        {/* Frontend Layer */}
        <g transform="translate(50, 200)">
          <rect x="0" y="0" width="1100" height="80" rx="10" fill="url(#boxGrad)" stroke="#4a90d9" strokeWidth="2" filter="url(#shadow)"/>
          <text x="20" y="25" fill="#4a90d9" fontSize="14" fontWeight="bold">FRONTEND (React/HTML5/CSS3/Bootstrap)</text>
          
          {[
            { x: 80, label: 'Static Website' },
            { x: 280, label: 'Booking Portal' },
            { x: 480, label: 'Admin Dashboard' },
            { x: 680, label: 'Mobile Interface' },
            { x: 880, label: 'Reports Module' }
          ].map((item, i) => (
            <g key={i}>
              <rect x={item.x} y="40" width="160" height="30" rx="5" fill="rgba(74,144,217,0.3)" stroke="#4a90d9"/>
              <text x={item.x + 80} y="60" textAnchor="middle" fill="#e8e6e3" fontSize="11">{item.label}</text>
            </g>
          ))}
        </g>

        {/* API Gateway */}
        <g transform="translate(400, 300)">
          <rect x="0" y="0" width="400" height="50" rx="10" fill="url(#headerGrad)" filter="url(#shadow)"/>
          <text x="200" y="32" textAnchor="middle" fill="#1e3a5f" fontSize="14" fontWeight="bold">API Gateway / .NET Core Web API</text>
        </g>

        {/* Backend Services */}
        <g transform="translate(50, 380)">
          <rect x="0" y="0" width="1100" height="120" rx="10" fill="url(#boxGrad)" stroke="#22c55e" strokeWidth="2" filter="url(#shadow)"/>
          <text x="20" y="25" fill="#22c55e" fontSize="14" fontWeight="bold">BACKEND SERVICES (.NET Core)</text>
          
          {[
            { x: 30, label: 'Booking\nService', color: '#22c55e' },
            { x: 180, label: 'Approval\nWorkflow', color: '#f59e0b' },
            { x: 330, label: 'Payment\nService', color: '#ef4444' },
            { x: 480, label: 'Room\nManagement', color: '#8b5cf6' },
            { x: 630, label: 'Notification\nService', color: '#06b6d4' },
            { x: 780, label: 'Report\nEngine', color: '#ec4899' },
            { x: 930, label: 'Auth\nService', color: '#84cc16' }
          ].map((svc, i) => (
            <g key={i}>
              <rect x={svc.x} y="45" width="130" height="60" rx="8" fill="rgba(255,255,255,0.1)" stroke={svc.color} strokeWidth="2"/>
              <text x={svc.x + 65} y="75" textAnchor="middle" fill="#e8e6e3" fontSize="11">
                {svc.label.split('\n').map((line, j) => (
                  <tspan key={j} x={svc.x + 65} dy={j === 0 ? 0 : 14}>{line}</tspan>
                ))}
              </text>
            </g>
          ))}
        </g>

        {/* External Integrations */}
        <g transform="translate(50, 520)">
          <rect x="0" y="0" width="500" height="100" rx="10" fill="url(#boxGrad)" stroke="#f59e0b" strokeWidth="2" filter="url(#shadow)"/>
          <text x="20" y="25" fill="#f59e0b" fontSize="14" fontWeight="bold">EXTERNAL INTEGRATIONS</text>
          
          {[
            { x: 30, label: 'Payment Gateway\n(UPI/Card/NetBanking)', icon: '💳' },
            { x: 180, label: 'SMS Gateway', icon: '📱' },
            { x: 330, label: 'Email Service', icon: '📧' }
          ].map((ext, i) => (
            <g key={i}>
              <rect x={ext.x} y="40" width="130" height="50" rx="5" fill="rgba(245,158,11,0.2)" stroke="#f59e0b"/>
              <text x={ext.x + 65} y="70" textAnchor="middle" fill="#e8e6e3" fontSize="10">
                {ext.label.split('\n').map((line, j) => (
                  <tspan key={j} x={ext.x + 65} dy={j === 0 ? 0 : 12}>{line}</tspan>
                ))}
              </text>
            </g>
          ))}
        </g>

        {/* Database Layer */}
        <g transform="translate(600, 520)">
          <rect x="0" y="0" width="550" height="100" rx="10" fill="url(#boxGrad)" stroke="#8b5cf6" strokeWidth="2" filter="url(#shadow)"/>
          <text x="20" y="25" fill="#8b5cf6" fontSize="14" fontWeight="bold">DATABASE (MS SQL Server)</text>
          
          {[
            { x: 30, label: 'Users & Auth' },
            { x: 150, label: 'Bookings' },
            { x: 270, label: 'Rooms' },
            { x: 390, label: 'Payments' }
          ].map((db, i) => (
            <g key={i}>
              <ellipse cx={db.x + 50} cy="65" rx="50" ry="25" fill="rgba(139,92,246,0.3)" stroke="#8b5cf6"/>
              <text x={db.x + 50} y="70" textAnchor="middle" fill="#e8e6e3" fontSize="11">{db.label}</text>
            </g>
          ))}
        </g>

        {/* Arrows */}
        <defs>
          <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
            <polygon points="0 0, 10 3.5, 0 7" fill="#c9a227"/>
          </marker>
        </defs>
        
        {/* Connection lines */}
        <line x1="600" y1="180" x2="600" y2="200" stroke="#c9a227" strokeWidth="2" markerEnd="url(#arrowhead)"/>
        <line x1="600" y1="280" x2="600" y2="300" stroke="#c9a227" strokeWidth="2" markerEnd="url(#arrowhead)"/>
        <line x1="600" y1="350" x2="600" y2="380" stroke="#c9a227" strokeWidth="2" markerEnd="url(#arrowhead)"/>
        <line x1="300" y1="500" x2="300" y2="520" stroke="#c9a227" strokeWidth="2" markerEnd="url(#arrowhead)"/>
        <line x1="875" y1="500" x2="875" y2="520" stroke="#c9a227" strokeWidth="2" markerEnd="url(#arrowhead)"/>

        {/* Technology Stack Box */}
        <g transform="translate(50, 650)">
          <rect x="0" y="0" width="1100" height="80" rx="10" fill="rgba(201,162,39,0.1)" stroke="#c9a227" strokeWidth="1"/>
          <text x="550" y="25" textAnchor="middle" fill="#c9a227" fontSize="14" fontWeight="bold">TECHNOLOGY STACK</text>
          <text x="550" y="55" textAnchor="middle" fill="#e8e6e3" fontSize="12">
            Frontend: HTML5, CSS3, JavaScript, Bootstrap/React | Backend: .NET Core | Database: MS SQL Server
          </text>
        </g>
      </svg>
    </DiagramContainer>
  );
}

// =====================================================
// 2. BOOKING WORKFLOW
// =====================================================
function BookingWorkflow() {
  return (
    <DiagramContainer title="Guest Room Booking Workflow" description="Complete flow from booking request initiation to final check-in, showing all steps and decision points.">
      <svg viewBox="0 0 1200 900" style={{ width: '100%', height: 'auto' }}>
        <defs>
          <linearGradient id="startGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#22c55e"/>
            <stop offset="100%" stopColor="#16a34a"/>
          </linearGradient>
          <linearGradient id="processGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#3b82f6"/>
            <stop offset="100%" stopColor="#2563eb"/>
          </linearGradient>
          <linearGradient id="decisionGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#f59e0b"/>
            <stop offset="100%" stopColor="#d97706"/>
          </linearGradient>
          <linearGradient id="endGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ef4444"/>
            <stop offset="100%" stopColor="#dc2626"/>
          </linearGradient>
        </defs>

        {/* Title */}
        <text x="600" y="40" textAnchor="middle" fill="#c9a227" fontSize="22" fontWeight="bold">
          Guest Room Booking Workflow
        </text>

        {/* Start */}
        <g transform="translate(100, 80)">
          <ellipse cx="60" cy="30" rx="60" ry="30" fill="url(#startGrad)"/>
          <text x="60" y="35" textAnchor="middle" fill="#fff" fontSize="14" fontWeight="bold">START</text>
        </g>

        {/* Step 1: Guest Initiates Booking */}
        <g transform="translate(50, 160)">
          <rect x="0" y="0" width="200" height="80" rx="10" fill="url(#processGrad)" filter="url(#shadow)"/>
          <text x="100" y="35" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold">Guest/Staff Initiates</text>
          <text x="100" y="55" textAnchor="middle" fill="#fff" fontSize="11">Booking Request</text>
          <text x="100" y="70" textAnchor="middle" fill="#ddd" fontSize="9">via Web/Mobile Portal</text>
        </g>

        {/* Step 2: Enter Details */}
        <g transform="translate(300, 160)">
          <rect x="0" y="0" width="200" height="80" rx="10" fill="url(#processGrad)" filter="url(#shadow)"/>
          <text x="100" y="30" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold">Enter Booking Details</text>
          <text x="100" y="48" textAnchor="middle" fill="#ddd" fontSize="10">• Guest Details</text>
          <text x="100" y="62" textAnchor="middle" fill="#ddd" fontSize="10">• Visit Dates & Purpose</text>
          <text x="100" y="76" textAnchor="middle" fill="#ddd" fontSize="10">• Invited By (Mandatory)</text>
        </g>

        {/* Step 3: Check Availability */}
        <g transform="translate(550, 160)">
          <polygon points="100,0 200,50 100,100 0,50" fill="url(#decisionGrad)" filter="url(#shadow)"/>
          <text x="100" y="45" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold">Room</text>
          <text x="100" y="60" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold">Available?</text>
        </g>

        {/* No Availability */}
        <g transform="translate(800, 160)">
          <rect x="0" y="0" width="160" height="60" rx="10" fill="url(#endGrad)" filter="url(#shadow)"/>
          <text x="80" y="25" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold">No Rooms</text>
          <text x="80" y="42" textAnchor="middle" fill="#fff" fontSize="11">Notify Guest</text>
        </g>

        {/* Step 4: Submit Request */}
        <g transform="translate(550, 300)">
          <rect x="0" y="0" width="200" height="70" rx="10" fill="url(#processGrad)" filter="url(#shadow)"/>
          <text x="100" y="30" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold">Submit Booking</text>
          <text x="100" y="50" textAnchor="middle" fill="#ddd" fontSize="10">Request Sent to</text>
          <text x="100" y="64" textAnchor="middle" fill="#ddd" fontSize="10">Approval Workflow</text>
        </g>

        {/* Step 5: Approval Process */}
        <g transform="translate(300, 400)">
          <rect x="0" y="0" width="220" height="90" rx="10" fill="#8b5cf6" filter="url(#shadow)"/>
          <text x="110" y="25" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold">APPROVAL WORKFLOW</text>
          <text x="110" y="45" textAnchor="middle" fill="#ddd" fontSize="10">1. Inviting Staff</text>
          <text x="110" y="60" textAnchor="middle" fill="#ddd" fontSize="10">2. Reporting Authority</text>
          <text x="110" y="75" textAnchor="middle" fill="#ddd" fontSize="10">3. Hostel Admin</text>
        </g>

        {/* Decision: Approved? */}
        <g transform="translate(580, 400)">
          <polygon points="80,0 160,45 80,90 0,45" fill="url(#decisionGrad)" filter="url(#shadow)"/>
          <text x="80" y="42" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold">Approved?</text>
        </g>

        {/* Rejected */}
        <g transform="translate(800, 400)">
          <rect x="0" y="0" width="150" height="60" rx="10" fill="url(#endGrad)" filter="url(#shadow)"/>
          <text x="75" y="25" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold">Rejected</text>
          <text x="75" y="42" textAnchor="middle" fill="#fff" fontSize="10">Notify Guest</text>
        </g>

        {/* Step 6: Payment Link */}
        <g transform="translate(200, 530)">
          <rect x="0" y="0" width="200" height="70" rx="10" fill="#22c55e" filter="url(#shadow)"/>
          <text x="100" y="25" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold">Generate Payment</text>
          <text x="100" y="45" textAnchor="middle" fill="#fff" fontSize="10">Email/SMS Link Sent</text>
          <text x="100" y="60" textAnchor="middle" fill="#ddd" fontSize="9">UPI/Card/NetBanking</text>
        </g>

        {/* Decision: Payment Done? */}
        <g transform="translate(460, 530)">
          <polygon points="80,0 160,45 80,90 0,45" fill="url(#decisionGrad)" filter="url(#shadow)"/>
          <text x="80" y="38" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="bold">Payment</text>
          <text x="80" y="52" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="bold">Success?</text>
        </g>

        {/* Payment Failed */}
        <g transform="translate(680, 530)">
          <rect x="0" y="0" width="140" height="60" rx="10" fill="url(#endGrad)" filter="url(#shadow)"/>
          <text x="70" y="25" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold">Payment Failed</text>
          <text x="70" y="42" textAnchor="middle" fill="#fff" fontSize="10">Retry/Cancel</text>
        </g>

        {/* Step 7: Confirmation */}
        <g transform="translate(200, 660)">
          <rect x="0" y="0" width="200" height="70" rx="10" fill="url(#processGrad)" filter="url(#shadow)"/>
          <text x="100" y="25" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold">Booking Confirmed</text>
          <text x="100" y="45" textAnchor="middle" fill="#ddd" fontSize="10">• Auto Receipt Generated</text>
          <text x="100" y="60" textAnchor="middle" fill="#ddd" fontSize="10">• Room Auto-Blocked</text>
        </g>

        {/* Step 8: Notifications */}
        <g transform="translate(460, 660)">
          <rect x="0" y="0" width="200" height="70" rx="10" fill="#06b6d4" filter="url(#shadow)"/>
          <text x="100" y="25" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold">Send Notifications</text>
          <text x="100" y="45" textAnchor="middle" fill="#ddd" fontSize="10">• Guest (Confirmation)</text>
          <text x="100" y="60" textAnchor="middle" fill="#ddd" fontSize="10">• Warden & Accounts</text>
        </g>

        {/* Step 9: Check-in */}
        <g transform="translate(720, 660)">
          <rect x="0" y="0" width="180" height="70" rx="10" fill="#8b5cf6" filter="url(#shadow)"/>
          <text x="90" y="25" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold">Guest Check-In</text>
          <text x="90" y="45" textAnchor="middle" fill="#ddd" fontSize="10">Digital Register Updated</text>
          <text x="90" y="60" textAnchor="middle" fill="#ddd" fontSize="10">Room Allocated</text>
        </g>

        {/* End */}
        <g transform="translate(750, 780)">
          <ellipse cx="60" cy="30" rx="60" ry="30" fill="url(#endGrad)"/>
          <text x="60" y="35" textAnchor="middle" fill="#fff" fontSize="14" fontWeight="bold">END</text>
        </g>

        {/* Arrows */}
        <defs>
          <marker id="arrow" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
            <polygon points="0 0, 10 3.5, 0 7" fill="#c9a227"/>
          </marker>
        </defs>

        {/* Flow arrows */}
        <path d="M 160 140 L 160 160" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <path d="M 250 200 L 300 200" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <path d="M 500 200 L 550 200" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <path d="M 750 210 L 800 210" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <text x="770" y="195" fill="#ef4444" fontSize="10">No</text>
        <path d="M 650 260 L 650 300" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <text x="660" y="280" fill="#22c55e" fontSize="10">Yes</text>
        <path d="M 650 370 L 650 400 L 580 400" stroke="#c9a227" strokeWidth="2" fill="none"/>
        <path d="M 520 445 L 410 445" stroke="#c9a227" strokeWidth="2" fill="none"/>
        <path d="M 410 490 L 410 530" stroke="#c9a227" strokeWidth="2" fill="none"/>
        <path d="M 660 445 L 740 445" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <text x="710" y="435" fill="#ef4444" fontSize="10">No</text>
        <path d="M 540 620 L 540 660" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <text x="510" y="640" fill="#22c55e" fontSize="10">Yes</text>
        <path d="M 620 575 L 680 575" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <text x="640" y="565" fill="#ef4444" fontSize="10">No</text>
        <path d="M 400 695 L 460 695" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <path d="M 660 695 L 720 695" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <path d="M 810 730 L 810 780" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>

        {/* Legend */}
        <g transform="translate(900, 80)">
          <rect x="0" y="0" width="250" height="180" rx="10" fill="rgba(0,0,0,0.3)" stroke="#c9a227"/>
          <text x="125" y="25" textAnchor="middle" fill="#c9a227" fontSize="14" fontWeight="bold">Legend</text>
          
          <ellipse cx="30" cy="50" rx="20" ry="12" fill="url(#startGrad)"/>
          <text x="60" y="55" fill="#e8e6e3" fontSize="11">Start/End</text>
          
          <rect x="10" y="70" width="40" height="25" rx="5" fill="url(#processGrad)"/>
          <text x="60" y="87" fill="#e8e6e3" fontSize="11">Process</text>
          
          <polygon points="30,100 50,115 30,130 10,115" fill="url(#decisionGrad)"/>
          <text x="60" y="120" fill="#e8e6e3" fontSize="11">Decision</text>
          
          <rect x="10" y="140" width="40" height="25" rx="5" fill="#8b5cf6"/>
          <text x="60" y="157" fill="#e8e6e3" fontSize="11">Sub-Process</text>
        </g>
      </svg>
    </DiagramContainer>
  );
}

// =====================================================
// 3. APPROVAL WORKFLOW
// =====================================================
function ApprovalWorkflow() {
  return (
    <DiagramContainer title="Multi-Level Approval Workflow" description="Detailed approval chain from booking request to final approval, showing escalation paths and notifications.">
      <svg viewBox="0 0 1100 700" style={{ width: '100%', height: 'auto' }}>
        {/* Title */}
        <text x="550" y="40" textAnchor="middle" fill="#c9a227" fontSize="22" fontWeight="bold">
          Multi-Level Approval Workflow
        </text>

        {/* Swimlanes */}
        {[
          { y: 80, label: 'GUEST/STAFF', color: '#3b82f6' },
          { y: 200, label: 'INVITING STAFF', color: '#22c55e' },
          { y: 320, label: 'REPORTING AUTHORITY', color: '#f59e0b' },
          { y: 440, label: 'HOSTEL ADMIN', color: '#8b5cf6' },
          { y: 560, label: 'SYSTEM', color: '#06b6d4' }
        ].map((lane, i) => (
          <g key={i}>
            <rect x="0" y={lane.y} width="1100" height="110" fill="rgba(255,255,255,0.02)" stroke={lane.color} strokeWidth="1" strokeDasharray="5,5"/>
            <rect x="0" y={lane.y} width="140" height="110" fill={lane.color} opacity="0.2"/>
            <text x="70" y={lane.y + 60} textAnchor="middle" fill={lane.color} fontSize="11" fontWeight="bold" transform={`rotate(-90, 70, ${lane.y + 60})`}>
              {lane.label}
            </text>
          </g>
        ))}

        {/* Process Steps */}
        {/* Level 1: Guest submits */}
        <g transform="translate(180, 105)">
          <rect x="0" y="0" width="150" height="60" rx="8" fill="#3b82f6" filter="url(#shadow)"/>
          <text x="75" y="25" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold">Submit Booking</text>
          <text x="75" y="42" textAnchor="middle" fill="#ddd" fontSize="10">Request</text>
        </g>

        <g transform="translate(380, 105)">
          <rect x="0" y="0" width="150" height="60" rx="8" fill="#3b82f6" filter="url(#shadow)"/>
          <text x="75" y="25" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold">Auto-Notification</text>
          <text x="75" y="42" textAnchor="middle" fill="#ddd" fontSize="10">Email/SMS Sent</text>
        </g>

        {/* Level 2: Inviting Staff */}
        <g transform="translate(380, 225)">
          <rect x="0" y="0" width="150" height="60" rx="8" fill="#22c55e" filter="url(#shadow)"/>
          <text x="75" y="25" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold">Review Request</text>
          <text x="75" y="42" textAnchor="middle" fill="#ddd" fontSize="10">Level 1 Approval</text>
        </g>

        <g transform="translate(580, 225)">
          <polygon points="60,0 120,40 60,80 0,40" fill="#f59e0b"/>
          <text x="60" y="38" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="bold">Approve?</text>
        </g>

        <g transform="translate(750, 225)">
          <rect x="0" y="0" width="120" height="60" rx="8" fill="#ef4444"/>
          <text x="60" y="25" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="bold">Rejected</text>
          <text x="60" y="42" textAnchor="middle" fill="#ddd" fontSize="9">Notify Guest</text>
        </g>

        {/* Level 3: Reporting Authority */}
        <g transform="translate(380, 345)">
          <rect x="0" y="0" width="150" height="60" rx="8" fill="#f59e0b" filter="url(#shadow)"/>
          <text x="75" y="25" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold">Review Request</text>
          <text x="75" y="42" textAnchor="middle" fill="#ddd" fontSize="10">Level 2 Approval</text>
        </g>

        <g transform="translate(580, 345)">
          <polygon points="60,0 120,40 60,80 0,40" fill="#f59e0b"/>
          <text x="60" y="38" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="bold">Approve?</text>
        </g>

        <g transform="translate(750, 345)">
          <rect x="0" y="0" width="120" height="60" rx="8" fill="#ef4444"/>
          <text x="60" y="25" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="bold">Rejected</text>
          <text x="60" y="42" textAnchor="middle" fill="#ddd" fontSize="9">Notify Guest</text>
        </g>

        {/* Level 4: Hostel Admin */}
        <g transform="translate(380, 465)">
          <rect x="0" y="0" width="150" height="60" rx="8" fill="#8b5cf6" filter="url(#shadow)"/>
          <text x="75" y="25" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold">Final Review</text>
          <text x="75" y="42" textAnchor="middle" fill="#ddd" fontSize="10">Level 3 Approval</text>
        </g>

        <g transform="translate(580, 465)">
          <polygon points="60,0 120,40 60,80 0,40" fill="#f59e0b"/>
          <text x="60" y="38" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="bold">Approve?</text>
        </g>

        <g transform="translate(750, 465)">
          <rect x="0" y="0" width="120" height="60" rx="8" fill="#ef4444"/>
          <text x="60" y="25" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="bold">Rejected</text>
          <text x="60" y="42" textAnchor="middle" fill="#ddd" fontSize="9">Notify Guest</text>
        </g>

        {/* System Actions */}
        <g transform="translate(380, 585)">
          <rect x="0" y="0" width="150" height="60" rx="8" fill="#06b6d4" filter="url(#shadow)"/>
          <text x="75" y="25" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold">Generate Payment</text>
          <text x="75" y="42" textAnchor="middle" fill="#ddd" fontSize="10">Link & Send</text>
        </g>

        <g transform="translate(580, 585)">
          <rect x="0" y="0" width="150" height="60" rx="8" fill="#22c55e" filter="url(#shadow)"/>
          <text x="75" y="25" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold">APPROVED</text>
          <text x="75" y="42" textAnchor="middle" fill="#ddd" fontSize="10">Proceed to Payment</text>
        </g>

        {/* Flow Arrows */}
        <defs>
          <marker id="arrowG" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
            <polygon points="0 0, 10 3.5, 0 7" fill="#22c55e"/>
          </marker>
          <marker id="arrowR" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
            <polygon points="0 0, 10 3.5, 0 7" fill="#ef4444"/>
          </marker>
        </defs>

        {/* Horizontal flows */}
        <path d="M 330 135 L 380 135" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <path d="M 530 135 L 530 200 L 455 200 L 455 225" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <path d="M 530 255 L 580 255" stroke="#c9a227" strokeWidth="2" fill="none"/>
        <path d="M 700 265 L 750 265" stroke="#ef4444" strokeWidth="2" fill="none" markerEnd="url(#arrowR)"/>
        <text x="720" y="255" fill="#ef4444" fontSize="10">No</text>
        <path d="M 640 305 L 640 320 L 455 320 L 455 345" stroke="#22c55e" strokeWidth="2" fill="none" markerEnd="url(#arrowG)"/>
        <text x="650" y="320" fill="#22c55e" fontSize="10">Yes</text>
        
        <path d="M 530 375 L 580 375" stroke="#c9a227" strokeWidth="2" fill="none"/>
        <path d="M 700 385 L 750 385" stroke="#ef4444" strokeWidth="2" fill="none" markerEnd="url(#arrowR)"/>
        <text x="720" y="375" fill="#ef4444" fontSize="10">No</text>
        <path d="M 640 425 L 640 440 L 455 440 L 455 465" stroke="#22c55e" strokeWidth="2" fill="none" markerEnd="url(#arrowG)"/>
        <text x="650" y="440" fill="#22c55e" fontSize="10">Yes</text>

        <path d="M 530 495 L 580 495" stroke="#c9a227" strokeWidth="2" fill="none"/>
        <path d="M 700 505 L 750 505" stroke="#ef4444" strokeWidth="2" fill="none" markerEnd="url(#arrowR)"/>
        <text x="720" y="495" fill="#ef4444" fontSize="10">No</text>
        <path d="M 640 545 L 640 560 L 530 560 L 530 585" stroke="#22c55e" strokeWidth="2" fill="none" markerEnd="url(#arrowG)"/>
        <text x="650" y="560" fill="#22c55e" fontSize="10">Yes</text>

        <path d="M 530 615 L 580 615" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>

        {/* Status Legend */}
        <g transform="translate(900, 100)">
          <rect x="0" y="0" width="180" height="120" rx="10" fill="rgba(0,0,0,0.3)" stroke="#c9a227"/>
          <text x="90" y="25" textAnchor="middle" fill="#c9a227" fontSize="12" fontWeight="bold">Approval Status</text>
          <circle cx="25" cy="50" r="8" fill="#f59e0b"/>
          <text x="45" y="55" fill="#e8e6e3" fontSize="10">Pending</text>
          <circle cx="25" cy="75" r="8" fill="#22c55e"/>
          <text x="45" y="80" fill="#e8e6e3" fontSize="10">Approved</text>
          <circle cx="25" cy="100" r="8" fill="#ef4444"/>
          <text x="45" y="105" fill="#e8e6e3" fontSize="10">Rejected</text>
        </g>
      </svg>
    </DiagramContainer>
  );
}

// =====================================================
// 4. PAYMENT FLOW
// =====================================================
function PaymentFlow() {
  return (
    <DiagramContainer title="Payment Integration Flow" description="Complete payment process flow including gateway integration, verification, and receipt generation.">
      <svg viewBox="0 0 1100 650" style={{ width: '100%', height: 'auto' }}>
        {/* Title */}
        <text x="550" y="40" textAnchor="middle" fill="#c9a227" fontSize="22" fontWeight="bold">
          Payment Integration Flow
        </text>

        {/* Start */}
        <g transform="translate(50, 80)">
          <ellipse cx="60" cy="30" rx="60" ry="30" fill="#22c55e"/>
          <text x="60" y="35" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold">APPROVED</text>
        </g>

        {/* Generate Payment Link */}
        <g transform="translate(200, 80)">
          <rect x="0" y="0" width="180" height="70" rx="10" fill="#3b82f6" filter="url(#shadow)"/>
          <text x="90" y="25" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold">Generate Payment</text>
          <text x="90" y="45" textAnchor="middle" fill="#ddd" fontSize="10">Unique Payment Link</text>
          <text x="90" y="60" textAnchor="middle" fill="#ddd" fontSize="9">with Booking Details</text>
        </g>

        {/* Send Notification */}
        <g transform="translate(430, 80)">
          <rect x="0" y="0" width="180" height="70" rx="10" fill="#06b6d4" filter="url(#shadow)"/>
          <text x="90" y="25" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold">Send to Guest</text>
          <text x="90" y="45" textAnchor="middle" fill="#ddd" fontSize="10">📧 Email</text>
          <text x="90" y="60" textAnchor="middle" fill="#ddd" fontSize="10">📱 SMS</text>
        </g>

        {/* Guest Opens Link */}
        <g transform="translate(660, 80)">
          <rect x="0" y="0" width="180" height="70" rx="10" fill="#8b5cf6" filter="url(#shadow)"/>
          <text x="90" y="25" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold">Guest Opens Link</text>
          <text x="90" y="45" textAnchor="middle" fill="#ddd" fontSize="10">Views Booking Summary</text>
          <text x="90" y="60" textAnchor="middle" fill="#ddd" fontSize="10">& Amount Due</text>
        </g>

        {/* Payment Methods */}
        <g transform="translate(300, 200)">
          <rect x="0" y="0" width="500" height="120" rx="15" fill="rgba(201,162,39,0.1)" stroke="#c9a227" strokeWidth="2"/>
          <text x="250" y="30" textAnchor="middle" fill="#c9a227" fontSize="14" fontWeight="bold">SELECT PAYMENT METHOD</text>
          
          {[
            { x: 30, icon: '📲', label: 'UPI', desc: 'Google Pay, PhonePe' },
            { x: 150, icon: '💳', label: 'Credit Card', desc: 'Visa, Mastercard' },
            { x: 270, icon: '💳', label: 'Debit Card', desc: 'All Banks' },
            { x: 390, icon: '🏦', label: 'NetBanking', desc: 'All Banks' }
          ].map((method, i) => (
            <g key={i} transform={`translate(${method.x}, 50)`}>
              <rect x="0" y="0" width="100" height="60" rx="8" fill="rgba(255,255,255,0.1)" stroke="#c9a227"/>
              <text x="50" y="20" textAnchor="middle" fontSize="20">{method.icon}</text>
              <text x="50" y="38" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="bold">{method.label}</text>
              <text x="50" y="52" textAnchor="middle" fill="#aaa" fontSize="8">{method.desc}</text>
            </g>
          ))}
        </g>

        {/* Payment Gateway */}
        <g transform="translate(400, 360)">
          <rect x="0" y="0" width="300" height="80" rx="10" fill="#f59e0b" filter="url(#shadow)"/>
          <text x="150" y="30" textAnchor="middle" fill="#1e3a5f" fontSize="14" fontWeight="bold">PAYMENT GATEWAY</text>
          <text x="150" y="50" textAnchor="middle" fill="#1e3a5f" fontSize="11">Secure Transaction Processing</text>
          <text x="150" y="68" textAnchor="middle" fill="#1e3a5f" fontSize="10">🔒 SSL Encrypted</text>
        </g>

        {/* Decision: Success? */}
        <g transform="translate(480, 480)">
          <polygon points="70,0 140,50 70,100 0,50" fill="#f59e0b"/>
          <text x="70" y="45" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold">Success?</text>
        </g>

        {/* Success Path */}
        <g transform="translate(100, 470)">
          <rect x="0" y="0" width="160" height="70" rx="10" fill="#22c55e" filter="url(#shadow)"/>
          <text x="80" y="25" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold">✓ SUCCESS</text>
          <text x="80" y="45" textAnchor="middle" fill="#ddd" fontSize="10">Transaction ID</text>
          <text x="80" y="60" textAnchor="middle" fill="#ddd" fontSize="10">Generated</text>
        </g>

        {/* Failed Path */}
        <g transform="translate(700, 470)">
          <rect x="0" y="0" width="160" height="70" rx="10" fill="#ef4444" filter="url(#shadow)"/>
          <text x="80" y="25" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold">✗ FAILED</text>
          <text x="80" y="45" textAnchor="middle" fill="#ddd" fontSize="10">Retry Payment</text>
          <text x="80" y="60" textAnchor="middle" fill="#ddd" fontSize="10">or Contact Support</text>
        </g>

        {/* Post-Success Actions */}
        <g transform="translate(50, 580)">
          <rect x="0" y="0" width="180" height="60" rx="10" fill="#3b82f6"/>
          <text x="90" y="25" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold">Generate Receipt</text>
          <text x="90" y="42" textAnchor="middle" fill="#ddd" fontSize="10">PDF with QR Code</text>
        </g>

        <g transform="translate(260, 580)">
          <rect x="0" y="0" width="180" height="60" rx="10" fill="#8b5cf6"/>
          <text x="90" y="25" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold">Update Booking</text>
          <text x="90" y="42" textAnchor="middle" fill="#ddd" fontSize="10">Status: CONFIRMED</text>
        </g>

        <g transform="translate(470, 580)">
          <rect x="0" y="0" width="180" height="60" rx="10" fill="#06b6d4"/>
          <text x="90" y="25" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold">Block Room</text>
          <text x="90" y="42" textAnchor="middle" fill="#ddd" fontSize="10">Prevent Double Booking</text>
        </g>

        <g transform="translate(680, 580)">
          <rect x="0" y="0" width="180" height="60" rx="10" fill="#22c55e"/>
          <text x="90" y="25" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold">Notify All</text>
          <text x="90" y="42" textAnchor="middle" fill="#ddd" fontSize="10">Guest, Warden, Accounts</text>
        </g>

        {/* Arrows */}
        <path d="M 110 110 L 200 110" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <path d="M 380 115 L 430 115" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <path d="M 610 115 L 660 115" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <path d="M 750 150 L 750 180 L 550 180 L 550 200" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <path d="M 550 320 L 550 360" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <path d="M 550 440 L 550 480" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <path d="M 480 530 L 260 530 L 260 505 L 260 540" stroke="#22c55e" strokeWidth="2" fill="none"/>
        <text x="350" y="520" fill="#22c55e" fontSize="10">Yes</text>
        <path d="M 620 530 L 700 530" stroke="#ef4444" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <text x="650" y="520" fill="#ef4444" fontSize="10">No</text>
        
        <path d="M 180 540 L 180 580" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <path d="M 260 505 L 350 580" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <path d="M 260 505 L 560 580" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <path d="M 260 505 L 770 580" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
      </svg>
    </DiagramContainer>
  );
}

// =====================================================
// 5. BULK BOOKING FLOW
// =====================================================
function BulkBookingFlow() {
  return (
    <DiagramContainer title="Bulk Booking for Programs & Events" description="Department-level bulk accommodation booking workflow for seminars, conferences, and events.">
      <svg viewBox="0 0 1100 700" style={{ width: '100%', height: 'auto' }}>
        {/* Title */}
        <text x="550" y="40" textAnchor="middle" fill="#c9a227" fontSize="22" fontWeight="bold">
          Bulk Booking Workflow - Programs & Events
        </text>

        {/* Flow Steps */}
        <g transform="translate(100, 80)">
          <ellipse cx="50" cy="30" rx="50" ry="30" fill="#22c55e"/>
          <text x="50" y="35" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold">START</text>
        </g>

        {/* Department Request */}
        <g transform="translate(50, 170)">
          <rect x="0" y="0" width="200" height="100" rx="10" fill="#3b82f6" filter="url(#shadow)"/>
          <text x="100" y="25" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold">Department Submits</text>
          <text x="100" y="45" textAnchor="middle" fill="#fff" fontSize="11">Bulk Booking Request</text>
          <text x="100" y="65" textAnchor="middle" fill="#ddd" fontSize="10">• Event Name & Details</text>
          <text x="100" y="80" textAnchor="middle" fill="#ddd" fontSize="10">• Number of Guests</text>
          <text x="100" y="95" textAnchor="middle" fill="#ddd" fontSize="10">• Date Range</text>
        </g>

        {/* Upload Guest List */}
        <g transform="translate(300, 170)">
          <rect x="0" y="0" width="200" height="100" rx="10" fill="#8b5cf6" filter="url(#shadow)"/>
          <text x="100" y="25" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold">Upload Guest List</text>
          <text x="100" y="50" textAnchor="middle" fontSize="30">📊</text>
          <text x="100" y="75" textAnchor="middle" fill="#ddd" fontSize="11">Excel Format</text>
          <text x="100" y="92" textAnchor="middle" fill="#ddd" fontSize="9">(Name, Contact, ID Proof)</text>
        </g>

        {/* Validation */}
        <g transform="translate(550, 185)">
          <polygon points="80,0 160,50 80,100 0,50" fill="#f59e0b"/>
          <text x="80" y="45" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="bold">Rooms</text>
          <text x="80" y="60" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="bold">Available?</text>
        </g>

        {/* Not Available */}
        <g transform="translate(780, 185)">
          <rect x="0" y="0" width="160" height="70" rx="10" fill="#ef4444"/>
          <text x="80" y="30" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold">Insufficient Rooms</text>
          <text x="80" y="50" textAnchor="middle" fill="#ddd" fontSize="10">Suggest Alternatives</text>
        </g>

        {/* Reporting Authority Approval */}
        <g transform="translate(180, 330)">
          <rect x="0" y="0" width="200" height="80" rx="10" fill="#f59e0b" filter="url(#shadow)"/>
          <text x="100" y="25" textAnchor="middle" fill="#1e3a5f" fontSize="12" fontWeight="bold">Reporting Authority</text>
          <text x="100" y="45" textAnchor="middle" fill="#1e3a5f" fontSize="11">Review & Approve</text>
          <text x="100" y="65" textAnchor="middle" fill="#1e3a5f" fontSize="10">Internal Department</text>
        </g>

        {/* Decision */}
        <g transform="translate(440, 330)">
          <polygon points="70,0 140,50 70,100 0,50" fill="#f59e0b"/>
          <text x="70" y="45" textAnchor="middle" fill="#fff" fontSize="11" fontWeight="bold">Approved?</text>
        </g>

        {/* Room Reservation */}
        <g transform="translate(180, 470)">
          <rect x="0" y="0" width="200" height="80" rx="10" fill="#22c55e" filter="url(#shadow)"/>
          <text x="100" y="25" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold">Reserve Rooms</text>
          <text x="100" y="45" textAnchor="middle" fill="#ddd" fontSize="10">Bulk Block for Event</text>
          <text x="100" y="65" textAnchor="middle" fill="#ddd" fontSize="10">Auto Room Assignment</text>
        </g>

        {/* Notify Stakeholders */}
        <g transform="translate(440, 470)">
          <rect x="0" y="0" width="200" height="80" rx="10" fill="#06b6d4" filter="url(#shadow)"/>
          <text x="100" y="25" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold">Send Notifications</text>
          <text x="100" y="45" textAnchor="middle" fill="#ddd" fontSize="10">• Caretaker/Hostel Office</text>
          <text x="100" y="60" textAnchor="middle" fill="#ddd" fontSize="10">• Department Contact</text>
        </g>

        {/* Internal Settlement */}
        <g transform="translate(700, 470)">
          <rect x="0" y="0" width="200" height="80" rx="10" fill="#8b5cf6" filter="url(#shadow)"/>
          <text x="100" y="25" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold">Internal Settlement</text>
          <text x="100" y="45" textAnchor="middle" fill="#ddd" fontSize="10">Dept → Hostel Office</text>
          <text x="100" y="65" textAnchor="middle" fill="#ddd" fontSize="10">Finance Reconciliation</text>
        </g>

        {/* Reports */}
        <g transform="translate(440, 600)">
          <rect x="0" y="0" width="200" height="70" rx="10" fill="#ec4899" filter="url(#shadow)"/>
          <text x="100" y="25" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold">Generate Reports</text>
          <text x="100" y="45" textAnchor="middle" fill="#ddd" fontSize="10">Summary for Audit</text>
          <text x="100" y="60" textAnchor="middle" fill="#ddd" fontSize="10">& Accommodation Stats</text>
        </g>

        {/* End */}
        <g transform="translate(700, 600)">
          <ellipse cx="50" cy="30" rx="50" ry="30" fill="#ef4444"/>
          <text x="50" y="35" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold">END</text>
        </g>

        {/* Arrows */}
        <path d="M 150 140 L 150 170" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <path d="M 250 220 L 300 220" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <path d="M 500 235 L 550 235" stroke="#c9a227" strokeWidth="2" fill="none"/>
        <path d="M 710 235 L 780 235" stroke="#ef4444" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <text x="740" y="225" fill="#ef4444" fontSize="10">No</text>
        <path d="M 630 285 L 630 305 L 280 305 L 280 330" stroke="#22c55e" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <text x="640" y="300" fill="#22c55e" fontSize="10">Yes</text>
        <path d="M 380 370 L 440 370" stroke="#c9a227" strokeWidth="2" fill="none"/>
        <path d="M 510 430 L 510 450 L 280 450 L 280 470" stroke="#22c55e" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <text x="520" y="445" fill="#22c55e" fontSize="10">Yes</text>
        <path d="M 380 510 L 440 510" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <path d="M 640 510 L 700 510" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <path d="M 540 550 L 540 600" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <path d="M 640 635 L 700 635" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
      </svg>
    </DiagramContainer>
  );
}

// =====================================================
// 6. ROOM ALLOCATION FLOW
// =====================================================
function RoomAllocationFlow() {
  return (
    <DiagramContainer title="Room Management & Allocation" description="Real-time room availability tracking, allocation, and management workflow.">
      <svg viewBox="0 0 1100 600" style={{ width: '100%', height: 'auto' }}>
        {/* Title */}
        <text x="550" y="40" textAnchor="middle" fill="#c9a227" fontSize="22" fontWeight="bold">
          Room Management & Allocation Flow
        </text>

        {/* Room Status Legend */}
        <g transform="translate(800, 60)">
          <rect x="0" y="0" width="250" height="130" rx="10" fill="rgba(0,0,0,0.3)" stroke="#c9a227"/>
          <text x="125" y="25" textAnchor="middle" fill="#c9a227" fontSize="12" fontWeight="bold">ROOM STATUS</text>
          {[
            { color: '#22c55e', label: 'Available', y: 50 },
            { color: '#3b82f6', label: 'Reserved', y: 70 },
            { color: '#ef4444', label: 'Occupied', y: 90 },
            { color: '#f59e0b', label: 'Maintenance', y: 110 }
          ].map((status, i) => (
            <g key={i}>
              <rect x="20" y={status.y - 8} width="20" height="15" rx="3" fill={status.color}/>
              <text x="50" y={status.y + 4} fill="#e8e6e3" fontSize="11">{status.label}</text>
            </g>
          ))}
        </g>

        {/* Room Database */}
        <g transform="translate(100, 80)">
          <ellipse cx="100" cy="50" rx="90" ry="45" fill="#8b5cf6" stroke="#a855f7" strokeWidth="2"/>
          <text x="100" y="40" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold">ROOM</text>
          <text x="100" y="58" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold">DATABASE</text>
          <text x="100" y="75" textAnchor="middle" fill="#ddd" fontSize="10">Real-time Status</text>
        </g>

        {/* Check Request */}
        <g transform="translate(350, 80)">
          <rect x="0" y="0" width="180" height="80" rx="10" fill="#3b82f6" filter="url(#shadow)"/>
          <text x="90" y="25" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold">Booking Request</text>
          <text x="90" y="45" textAnchor="middle" fill="#ddd" fontSize="10">Check-in: Date</text>
          <text x="90" y="60" textAnchor="middle" fill="#ddd" fontSize="10">Check-out: Date</text>
          <text x="90" y="75" textAnchor="middle" fill="#ddd" fontSize="10">Guest Count: N</text>
        </g>

        {/* Availability Check */}
        <g transform="translate(180, 200)">
          <rect x="0" y="0" width="200" height="70" rx="10" fill="#06b6d4" filter="url(#shadow)"/>
          <text x="100" y="25" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold">Query Availability</text>
          <text x="100" y="45" textAnchor="middle" fill="#ddd" fontSize="10">Filter by Date Range</text>
          <text x="100" y="60" textAnchor="middle" fill="#ddd" fontSize="10">Filter by Room Type</text>
        </g>

        {/* Available Rooms List */}
        <g transform="translate(450, 200)">
          <rect x="0" y="0" width="200" height="120" rx="10" fill="rgba(34,197,94,0.2)" stroke="#22c55e" strokeWidth="2"/>
          <text x="100" y="25" textAnchor="middle" fill="#22c55e" fontSize="12" fontWeight="bold">Available Rooms</text>
          
          {[
            { room: 'Room 101', type: 'Single', y: 50 },
            { room: 'Room 205', type: 'Double', y: 70 },
            { room: 'Room 312', type: 'Single', y: 90 }
          ].map((r, i) => (
            <g key={i}>
              <rect x="15" y={r.y - 10} width="170" height="18" rx="4" fill="#22c55e" opacity="0.3"/>
              <text x="25" y={r.y + 3} fill="#e8e6e3" fontSize="10">{r.room}</text>
              <text x="160" y={r.y + 3} textAnchor="end" fill="#aaa" fontSize="9">{r.type}</text>
            </g>
          ))}
        </g>

        {/* Allocation Process */}
        <g transform="translate(180, 360)">
          <rect x="0" y="0" width="200" height="80" rx="10" fill="#f59e0b" filter="url(#shadow)"/>
          <text x="100" y="25" textAnchor="middle" fill="#1e3a5f" fontSize="12" fontWeight="bold">Auto/Manual</text>
          <text x="100" y="45" textAnchor="middle" fill="#1e3a5f" fontSize="12" fontWeight="bold">Allocation</text>
          <text x="100" y="65" textAnchor="middle" fill="#1e3a5f" fontSize="10">Assign Guest → Room</text>
        </g>

        {/* Block Room */}
        <g transform="translate(450, 360)">
          <rect x="0" y="0" width="200" height="80" rx="10" fill="#3b82f6" filter="url(#shadow)"/>
          <text x="100" y="25" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold">Block Room</text>
          <text x="100" y="45" textAnchor="middle" fill="#ddd" fontSize="10">Status: Reserved</text>
          <text x="100" y="65" textAnchor="middle" fill="#ddd" fontSize="10">Prevent Double Booking</text>
        </g>

        {/* Check-in/Check-out */}
        <g transform="translate(180, 490)">
          <rect x="0" y="0" width="200" height="70" rx="10" fill="#22c55e" filter="url(#shadow)"/>
          <text x="100" y="25" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold">Check-In</text>
          <text x="100" y="45" textAnchor="middle" fill="#ddd" fontSize="10">Status: Occupied</text>
          <text x="100" y="60" textAnchor="middle" fill="#ddd" fontSize="10">Digital Register Updated</text>
        </g>

        <g transform="translate(450, 490)">
          <rect x="0" y="0" width="200" height="70" rx="10" fill="#ef4444" filter="url(#shadow)"/>
          <text x="100" y="25" textAnchor="middle" fill="#fff" fontSize="12" fontWeight="bold">Check-Out</text>
          <text x="100" y="45" textAnchor="middle" fill="#ddd" fontSize="10">Status: Available</text>
          <text x="100" y="60" textAnchor="middle" fill="#ddd" fontSize="10">Room Released</text>
        </g>

        {/* Arrows */}
        <path d="M 200 120 L 350 120" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <path d="M 280 160 L 280 200" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <path d="M 380 235 L 450 235" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <path d="M 280 270 L 280 360" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <path d="M 380 400 L 450 400" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <path d="M 280 440 L 280 490" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <path d="M 380 525 L 450 525" stroke="#c9a227" strokeWidth="2" fill="none" markerEnd="url(#arrow)"/>
        <path d="M 550 560 L 550 590 L 100 590 L 100 130" stroke="#06b6d4" strokeWidth="2" strokeDasharray="5,5" fill="none" markerEnd="url(#arrow)"/>
        <text x="300" y="585" fill="#06b6d4" fontSize="9">Update Database</text>
      </svg>
    </DiagramContainer>
  );
}

// =====================================================
// 7. USE CASE DIAGRAM
// =====================================================
function UseCaseDiagram() {
  return (
    <DiagramContainer title="Use Case Diagram" description="System actors and their interactions with the NITC Hostel Management System.">
      <svg viewBox="0 0 1100 700" style={{ width: '100%', height: 'auto' }}>
        {/* Title */}
        <text x="550" y="40" textAnchor="middle" fill="#c9a227" fontSize="22" fontWeight="bold">
          Use Case Diagram - NITC Hostel Management System
        </text>

        {/* System Boundary */}
        <rect x="250" y="70" width="600" height="580" rx="20" fill="rgba(201,162,39,0.05)" stroke="#c9a227" strokeWidth="2"/>
        <text x="550" y="100" textAnchor="middle" fill="#c9a227" fontSize="16" fontWeight="bold">
          NITC Hostel Management System
        </text>

        {/* Actors - Left Side */}
        {[
          { y: 150, label: 'Guest', icon: '👤' },
          { y: 300, label: 'Faculty/Staff', icon: '👨‍🏫' },
          { y: 450, label: 'Department', icon: '🏛️' }
        ].map((actor, i) => (
          <g key={i} transform={`translate(80, ${actor.y})`}>
            <circle cx="40" cy="30" r="25" fill="#3b82f6" stroke="#60a5fa" strokeWidth="2"/>
            <text x="40" y="38" textAnchor="middle" fontSize="24">{actor.icon}</text>
            <line x1="40" y1="55" x2="40" y2="85" stroke="#3b82f6" strokeWidth="2"/>
            <line x1="10" y1="65" x2="70" y2="65" stroke="#3b82f6" strokeWidth="2"/>
            <line x1="40" y1="85" x2="20" y2="115" stroke="#3b82f6" strokeWidth="2"/>
            <line x1="40" y1="85" x2="60" y2="115" stroke="#3b82f6" strokeWidth="2"/>
            <text x="40" y="135" textAnchor="middle" fill="#e8e6e3" fontSize="12" fontWeight="bold">{actor.label}</text>
          </g>
        ))}

        {/* Actors - Right Side */}
        {[
          { y: 150, label: 'Warden', icon: '👨‍💼' },
          { y: 300, label: 'Admin', icon: '⚙️' },
          { y: 450, label: 'Accounts', icon: '💰' }
        ].map((actor, i) => (
          <g key={i} transform={`translate(980, ${actor.y})`}>
            <circle cx="40" cy="30" r="25" fill="#8b5cf6" stroke="#a855f7" strokeWidth="2"/>
            <text x="40" y="38" textAnchor="middle" fontSize="24">{actor.icon}</text>
            <line x1="40" y1="55" x2="40" y2="85" stroke="#8b5cf6" strokeWidth="2"/>
            <line x1="10" y1="65" x2="70" y2="65" stroke="#8b5cf6" strokeWidth="2"/>
            <line x1="40" y1="85" x2="20" y2="115" stroke="#8b5cf6" strokeWidth="2"/>
            <line x1="40" y1="85" x2="60" y2="115" stroke="#8b5cf6" strokeWidth="2"/>
            <text x="40" y="135" textAnchor="middle" fill="#e8e6e3" fontSize="12" fontWeight="bold">{actor.label}</text>
          </g>
        ))}

        {/* Use Cases */}
        {[
          { x: 400, y: 130, label: 'View Hostel Info', color: '#22c55e' },
          { x: 600, y: 130, label: 'Browse Gallery', color: '#22c55e' },
          { x: 400, y: 190, label: 'Submit Booking', color: '#3b82f6' },
          { x: 600, y: 190, label: 'Make Payment', color: '#3b82f6' },
          { x: 400, y: 250, label: 'View Booking Status', color: '#3b82f6' },
          { x: 600, y: 250, label: 'Cancel Booking', color: '#3b82f6' },
          { x: 400, y: 320, label: 'Invite Guest', color: '#f59e0b' },
          { x: 600, y: 320, label: 'Approve Booking', color: '#f59e0b' },
          { x: 400, y: 390, label: 'Bulk Booking', color: '#8b5cf6' },
          { x: 600, y: 390, label: 'Upload Guest List', color: '#8b5cf6' },
          { x: 400, y: 460, label: 'Room Allocation', color: '#ef4444' },
          { x: 600, y: 460, label: 'Check-in/out Guest', color: '#ef4444' },
          { x: 400, y: 530, label: 'Manage Tariffs', color: '#06b6d4' },
          { x: 600, y: 530, label: 'Generate Reports', color: '#06b6d4' },
          { x: 500, y: 600, label: 'Financial Reconciliation', color: '#ec4899' }
        ].map((uc, i) => (
          <g key={i}>
            <ellipse cx={uc.x} cy={uc.y} rx="90" ry="25" fill="rgba(255,255,255,0.1)" stroke={uc.color} strokeWidth="2"/>
            <text x={uc.x} y={uc.y + 5} textAnchor="middle" fill="#e8e6e3" fontSize="10">{uc.label}</text>
          </g>
        ))}

        {/* Connection Lines - Left actors */}
        <line x1="160" y1="180" x2="310" y2="140" stroke="#3b82f6" strokeWidth="1"/>
        <line x1="160" y1="180" x2="310" y2="190" stroke="#3b82f6" strokeWidth="1"/>
        <line x1="160" y1="180" x2="310" y2="250" stroke="#3b82f6" strokeWidth="1"/>
        
        <line x1="160" y1="330" x2="310" y2="320" stroke="#f59e0b" strokeWidth="1"/>
        <line x1="160" y1="330" x2="310" y2="190" stroke="#f59e0b" strokeWidth="1"/>
        
        <line x1="160" y1="480" x2="310" y2="390" stroke="#8b5cf6" strokeWidth="1"/>

        {/* Connection Lines - Right actors */}
        <line x1="980" y1="180" x2="690" y2="320" stroke="#8b5cf6" strokeWidth="1"/>
        <line x1="980" y1="180" x2="690" y2="460" stroke="#8b5cf6" strokeWidth="1"/>
        
        <line x1="980" y1="330" x2="690" y2="460" stroke="#ef4444" strokeWidth="1"/>
        <line x1="980" y1="330" x2="690" y2="530" stroke="#ef4444" strokeWidth="1"/>
        <line x1="980" y1="330" x2="490" y2="530" stroke="#ef4444" strokeWidth="1"/>
        
        <line x1="980" y1="480" x2="590" y2="600" stroke="#ec4899" strokeWidth="1"/>
        <line x1="980" y1="480" x2="690" y2="530" stroke="#06b6d4" strokeWidth="1"/>
      </svg>
    </DiagramContainer>
  );
}

// =====================================================
// 8. ER DIAGRAM
// =====================================================
function ERDiagram() {
  return (
    <DiagramContainer title="Entity Relationship Diagram" description="Database schema showing entities and their relationships for the hostel management system.">
      <svg viewBox="0 0 1200 800" style={{ width: '100%', height: 'auto' }}>
        {/* Title */}
        <text x="600" y="40" textAnchor="middle" fill="#c9a227" fontSize="22" fontWeight="bold">
          Entity Relationship Diagram
        </text>

        {/* Entity: Users */}
        <g transform="translate(50, 80)">
          <rect x="0" y="0" width="200" height="200" rx="10" fill="#3b82f6" filter="url(#shadow)"/>
          <rect x="0" y="0" width="200" height="35" rx="10" fill="#2563eb"/>
          <text x="100" y="25" textAnchor="middle" fill="#fff" fontSize="14" fontWeight="bold">USERS</text>
          {['UserID (PK)', 'Email', 'Name', 'Role', 'Department', 'Phone', 'IsActive'].map((attr, i) => (
            <text key={i} x="15" y={55 + i * 22} fill="#e8e6e3" fontSize="11">• {attr}</text>
          ))}
        </g>

        {/* Entity: Bookings */}
        <g transform="translate(500, 80)">
          <rect x="0" y="0" width="220" height="260" rx="10" fill="#22c55e" filter="url(#shadow)"/>
          <rect x="0" y="0" width="220" height="35" rx="10" fill="#16a34a"/>
          <text x="110" y="25" textAnchor="middle" fill="#fff" fontSize="14" fontWeight="bold">BOOKINGS</text>
          {['BookingID (PK)', 'BookingNumber', 'GuestID (FK)', 'RoomID (FK)', 'InvitedByUserID (FK)', 'CheckInDate', 'CheckOutDate', 'Purpose', 'Status', 'PaymentStatus', 'TotalAmount'].map((attr, i) => (
            <text key={i} x="15" y={55 + i * 20} fill="#e8e6e3" fontSize="10">• {attr}</text>
          ))}
        </g>

        {/* Entity: Guests */}
        <g transform="translate(50, 320)">
          <rect x="0" y="0" width="200" height="200" rx="10" fill="#f59e0b" filter="url(#shadow)"/>
          <rect x="0" y="0" width="200" height="35" rx="10" fill="#d97706"/>
          <text x="100" y="25" textAnchor="middle" fill="#1e3a5f" fontSize="14" fontWeight="bold">GUESTS</text>
          {['GuestID (PK)', 'Name', 'Email', 'Phone', 'IDProofType', 'IDProofNumber', 'Organization', 'Address'].map((attr, i) => (
            <text key={i} x="15" y={55 + i * 20} fill="#1e3a5f" fontSize="10">• {attr}</text>
          ))}
        </g>

        {/* Entity: Rooms */}
        <g transform="translate(950, 80)">
          <rect x="0" y="0" width="200" height="220" rx="10" fill="#8b5cf6" filter="url(#shadow)"/>
          <rect x="0" y="0" width="200" height="35" rx="10" fill="#7c3aed"/>
          <text x="100" y="25" textAnchor="middle" fill="#fff" fontSize="14" fontWeight="bold">ROOMS</text>
          {['RoomID (PK)', 'RoomNumber', 'HostelID (FK)', 'RoomType', 'Capacity', 'Tariff', 'Status', 'Floor', 'Amenities'].map((attr, i) => (
            <text key={i} x="15" y={55 + i * 20} fill="#e8e6e3" fontSize="10">• {attr}</text>
          ))}
        </g>

        {/* Entity: Hostels */}
        <g transform="translate(950, 340)">
          <rect x="0" y="0" width="200" height="180" rx="10" fill="#06b6d4" filter="url(#shadow)"/>
          <rect x="0" y="0" width="200" height="35" rx="10" fill="#0891b2"/>
          <text x="100" y="25" textAnchor="middle" fill="#fff" fontSize="14" fontWeight="bold">HOSTELS</text>
          {['HostelID (PK)', 'Name', 'Type', 'WardenID (FK)', 'TotalRooms', 'Address', 'Contact'].map((attr, i) => (
            <text key={i} x="15" y={55 + i * 20} fill="#e8e6e3" fontSize="10">• {attr}</text>
          ))}
        </g>

        {/* Entity: Payments */}
        <g transform="translate(500, 380)">
          <rect x="0" y="0" width="200" height="180" rx="10" fill="#ef4444" filter="url(#shadow)"/>
          <rect x="0" y="0" width="200" height="35" rx="10" fill="#dc2626"/>
          <text x="100" y="25" textAnchor="middle" fill="#fff" fontSize="14" fontWeight="bold">PAYMENTS</text>
          {['PaymentID (PK)', 'BookingID (FK)', 'Amount', 'PaymentMethod', 'TransactionID', 'Status', 'PaymentDate'].map((attr, i) => (
            <text key={i} x="15" y={55 + i * 20} fill="#e8e6e3" fontSize="10">• {attr}</text>
          ))}
        </g>

        {/* Entity: Approvals */}
        <g transform="translate(300, 600)">
          <rect x="0" y="0" width="200" height="160" rx="10" fill="#ec4899" filter="url(#shadow)"/>
          <rect x="0" y="0" width="200" height="35" rx="10" fill="#db2777"/>
          <text x="100" y="25" textAnchor="middle" fill="#fff" fontSize="14" fontWeight="bold">APPROVALS</text>
          {['ApprovalID (PK)', 'BookingID (FK)', 'ApproverID (FK)', 'Level', 'Status', 'Comments', 'ActionDate'].map((attr, i) => (
            <text key={i} x="15" y={55 + i * 18} fill="#e8e6e3" fontSize="10">• {attr}</text>
          ))}
        </g>

        {/* Entity: RoomTariffs */}
        <g transform="translate(700, 600)">
          <rect x="0" y="0" width="200" height="140" rx="10" fill="#84cc16" filter="url(#shadow)"/>
          <rect x="0" y="0" width="200" height="35" rx="10" fill="#65a30d"/>
          <text x="100" y="25" textAnchor="middle" fill="#1e3a5f" fontSize="14" fontWeight="bold">TARIFFS</text>
          {['TariffID (PK)', 'RoomType', 'DailyRate', 'ValidFrom', 'ValidTo', 'IsActive'].map((attr, i) => (
            <text key={i} x="15" y={55 + i * 18} fill="#1e3a5f" fontSize="10">• {attr}</text>
          ))}
        </g>

        {/* Relationships */}
        {/* Users -> Bookings (InvitedBy) */}
        <line x1="250" y1="180" x2="500" y2="180" stroke="#c9a227" strokeWidth="2"/>
        <text x="375" y="170" textAnchor="middle" fill="#c9a227" fontSize="10">invites</text>
        <text x="260" y="190" fill="#c9a227" fontSize="9">1</text>
        <text x="490" y="190" fill="#c9a227" fontSize="9">N</text>

        {/* Guests -> Bookings */}
        <line x1="250" y1="400" x2="500" y2="300" stroke="#c9a227" strokeWidth="2"/>
        <text x="350" y="340" textAnchor="middle" fill="#c9a227" fontSize="10">makes</text>
        <text x="260" y="390" fill="#c9a227" fontSize="9">1</text>
        <text x="490" y="310" fill="#c9a227" fontSize="9">N</text>

        {/* Bookings -> Rooms */}
        <line x1="720" y1="200" x2="950" y2="180" stroke="#c9a227" strokeWidth="2"/>
        <text x="835" y="180" textAnchor="middle" fill="#c9a227" fontSize="10">allocates</text>
        <text x="730" y="210" fill="#c9a227" fontSize="9">N</text>
        <text x="940" y="190" fill="#c9a227" fontSize="9">1</text>

        {/* Rooms -> Hostels */}
        <line x1="1050" y1="300" x2="1050" y2="340" stroke="#c9a227" strokeWidth="2"/>
        <text x="1070" y="320" fill="#c9a227" fontSize="10">belongs</text>
        <text x="1040" y="310" fill="#c9a227" fontSize="9">N</text>
        <text x="1040" y="350" fill="#c9a227" fontSize="9">1</text>

        {/* Bookings -> Payments */}
        <line x1="610" y1="340" x2="600" y2="380" stroke="#c9a227" strokeWidth="2"/>
        <text x="620" y="360" fill="#c9a227" fontSize="10">has</text>
        <text x="615" y="350" fill="#c9a227" fontSize="9">1</text>
        <text x="595" y="390" fill="#c9a227" fontSize="9">N</text>

        {/* Bookings -> Approvals */}
        <line x1="500" y1="340" x2="400" y2="600" stroke="#c9a227" strokeWidth="2"/>
        <text x="430" y="470" fill="#c9a227" fontSize="10">requires</text>
        <text x="490" y="350" fill="#c9a227" fontSize="9">1</text>
        <text x="410" y="590" fill="#c9a227" fontSize="9">N</text>

        {/* Users -> Hostels (Warden) */}
        <path d="M 150 280 L 150 570 L 950 440" stroke="#c9a227" strokeWidth="2" fill="none" strokeDasharray="5,5"/>
        <text x="550" y="520" fill="#c9a227" fontSize="10">manages</text>
      </svg>
    </DiagramContainer>
  );
}

// =====================================================
// 9. SEQUENCE DIAGRAMS
// =====================================================
function SequenceDiagrams() {
  return (
    <DiagramContainer title="Sequence Diagrams" description="Interaction sequences for key system operations.">
      <div style={{ display: 'flex', flexDirection: 'column', gap: 40 }}>
        {/* Booking Sequence */}
        <svg viewBox="0 0 1100 500" style={{ width: '100%', height: 'auto', background: 'rgba(0,0,0,0.2)', borderRadius: 15 }}>
          <text x="550" y="35" textAnchor="middle" fill="#c9a227" fontSize="18" fontWeight="bold">
            Booking Request Sequence
          </text>

          {/* Lifelines */}
          {[
            { x: 100, label: 'Guest', color: '#3b82f6' },
            { x: 280, label: 'Web Portal', color: '#8b5cf6' },
            { x: 460, label: 'API Gateway', color: '#22c55e' },
            { x: 640, label: 'Booking Service', color: '#f59e0b' },
            { x: 820, label: 'Database', color: '#ef4444' },
            { x: 1000, label: 'Notification', color: '#06b6d4' }
          ].map((ll, i) => (
            <g key={i}>
              <rect x={ll.x - 40} y="50" width="80" height="35" rx="5" fill={ll.color}/>
              <text x={ll.x} y="73" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="bold">{ll.label}</text>
              <line x1={ll.x} y1="85" x2={ll.x} y2="480" stroke={ll.color} strokeWidth="2" strokeDasharray="5,5"/>
            </g>
          ))}

          {/* Messages */}
          {[
            { from: 100, to: 280, y: 110, label: '1. Submit Booking Form', color: '#3b82f6' },
            { from: 280, to: 460, y: 140, label: '2. POST /api/bookings', color: '#8b5cf6' },
            { from: 460, to: 640, y: 170, label: '3. Create Booking', color: '#22c55e' },
            { from: 640, to: 820, y: 200, label: '4. Check Room Availability', color: '#f59e0b' },
            { from: 820, to: 640, y: 230, label: '5. Return Available Rooms', color: '#ef4444', reverse: true },
            { from: 640, to: 820, y: 260, label: '6. Save Booking (Pending)', color: '#f59e0b' },
            { from: 820, to: 640, y: 290, label: '7. Booking ID', color: '#ef4444', reverse: true },
            { from: 640, to: 1000, y: 320, label: '8. Trigger Notifications', color: '#f59e0b' },
            { from: 1000, to: 640, y: 350, label: '9. Email/SMS Sent', color: '#06b6d4', reverse: true },
            { from: 640, to: 460, y: 380, label: '10. Booking Response', color: '#f59e0b', reverse: true },
            { from: 460, to: 280, y: 410, label: '11. JSON Response', color: '#22c55e', reverse: true },
            { from: 280, to: 100, y: 440, label: '12. Show Confirmation', color: '#8b5cf6', reverse: true }
          ].map((msg, i) => (
            <g key={i}>
              <line 
                x1={msg.from} 
                y1={msg.y} 
                x2={msg.to} 
                y2={msg.y} 
                stroke={msg.color} 
                strokeWidth="2"
                markerEnd="url(#arrow)"
              />
              <text 
                x={(msg.from + msg.to) / 2} 
                y={msg.y - 5} 
                textAnchor="middle" 
                fill="#e8e6e3" 
                fontSize="9"
              >
                {msg.label}
              </text>
            </g>
          ))}
        </svg>

        {/* Payment Sequence */}
        <svg viewBox="0 0 1100 400" style={{ width: '100%', height: 'auto', background: 'rgba(0,0,0,0.2)', borderRadius: 15 }}>
          <text x="550" y="35" textAnchor="middle" fill="#c9a227" fontSize="18" fontWeight="bold">
            Payment Processing Sequence
          </text>

          {/* Lifelines */}
          {[
            { x: 100, label: 'Guest', color: '#3b82f6' },
            { x: 280, label: 'Payment Page', color: '#8b5cf6' },
            { x: 460, label: 'Payment Service', color: '#22c55e' },
            { x: 640, label: 'Payment Gateway', color: '#f59e0b' },
            { x: 820, label: 'Database', color: '#ef4444' },
            { x: 1000, label: 'Notification', color: '#06b6d4' }
          ].map((ll, i) => (
            <g key={i}>
              <rect x={ll.x - 40} y="50" width="80" height="35" rx="5" fill={ll.color}/>
              <text x={ll.x} y="73" textAnchor="middle" fill="#fff" fontSize="10" fontWeight="bold">{ll.label}</text>
              <line x1={ll.x} y1="85" x2={ll.x} y2="380" stroke={ll.color} strokeWidth="2" strokeDasharray="5,5"/>
            </g>
          ))}

          {/* Messages */}
          {[
            { from: 100, to: 280, y: 110, label: '1. Click Payment Link' },
            { from: 280, to: 460, y: 140, label: '2. Initiate Payment' },
            { from: 460, to: 640, y: 170, label: '3. Redirect to Gateway' },
            { from: 640, to: 460, y: 200, label: '4. Payment Callback', reverse: true },
            { from: 460, to: 820, y: 230, label: '5. Update Payment Status' },
            { from: 460, to: 820, y: 260, label: '6. Update Booking Status' },
            { from: 460, to: 1000, y: 290, label: '7. Send Confirmation' },
            { from: 460, to: 280, y: 320, label: '8. Show Receipt', reverse: true },
            { from: 280, to: 100, y: 350, label: '9. Display Success', reverse: true }
          ].map((msg, i) => (
            <g key={i}>
              <line 
                x1={msg.from} 
                y1={msg.y} 
                x2={msg.to} 
                y2={msg.y} 
                stroke="#c9a227" 
                strokeWidth="2"
                markerEnd="url(#arrow)"
              />
              <text 
                x={(msg.from + msg.to) / 2} 
                y={msg.y - 5} 
                textAnchor="middle" 
                fill="#e8e6e3" 
                fontSize="9"
              >
                {msg.label}
              </text>
            </g>
          ))}
        </svg>
      </div>
    </DiagramContainer>
  );
}

// =====================================================
// HELPER COMPONENTS
// =====================================================
function DiagramContainer({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <div style={{
      background: 'rgba(0,0,0,0.2)',
      borderRadius: 20,
      padding: 30,
      border: '1px solid rgba(201, 162, 39, 0.2)'
    }}>
      <h2 style={{ 
        color: '#fff', 
        fontSize: 24, 
        marginBottom: 8,
        borderBottom: '2px solid #c9a227',
        paddingBottom: 10
      }}>
        {title}
      </h2>
      <p style={{ 
        color: 'rgba(232, 230, 227, 0.7)', 
        marginBottom: 24,
        fontSize: 14
      }}>
        {description}
      </p>
      {children}
    </div>
  );
}
