import { useEffect, useState } from 'react'
import { useAuthn } from './hooks/useAuthn'
import './App.css'

type Page = 'dashboard' | 'clock-in' | 'clock-out' | 'history' | 'reports' | 'profile'

interface AttendanceRecord {
  id: string
  date: string
  clockIn: string
  clockOut: string | null
  hours: string
  status: 'Present' | 'Absent' | 'Late'
}

const NAV_ITEMS: { id: Page; label: string }[] = [
  { id: 'dashboard', label: 'Dashboard' },
  { id: 'clock-in', label: 'Clock in' },
  { id: 'clock-out', label: 'Clock out' },
  { id: 'history', label: 'My history' },
  { id: 'reports', label: 'Reports' },
  { id: 'profile', label: 'Profile' },
]

function formatTime(date: Date): string {
  return date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
}

function formatDate(date: Date): string {
  return date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function readStoredHistory(): AttendanceRecord[] {
  const stored = localStorage.getItem('attendance-history')
  if (!stored) {
    return []
  }
  try {
    return JSON.parse(stored) as AttendanceRecord[]
  } catch {
    return []
  }
}

function readStoredClock(key: string): Date | null {
  const stored = localStorage.getItem(key)
  return stored ? new Date(stored) : null
}

function App() {
  const [activePage, setActivePage] = useState<Page>('dashboard')
  const [clockIn, setClockIn] = useState<Date | null>(() =>
    readStoredClock('clock-in'),
  )
  const [clockOut, setClockOut] = useState<Date | null>(() =>
    readStoredClock('clock-out'),
  )
  const [history, setHistory] = useState<AttendanceRecord[]>(readStoredHistory)
  const [clockNotice, setClockNotice] = useState<string | null>(null)

  const { isSupported, isBusy, error, authenticate, reset } = useAuthn()

  useEffect(() => {
    localStorage.setItem('attendance-history', JSON.stringify(history))
  }, [history])

  useEffect(() => {
    if (clockIn) {
      localStorage.setItem('clock-in', clockIn.toISOString())
    }
    if (clockOut) {
      localStorage.setItem('clock-out', clockOut.toISOString())
    }
  }, [clockIn, clockOut])

  useEffect(() => {
    reset()
  }, [activePage, reset])

  const hoursWorked =
    clockIn && clockOut
      ? ((clockOut.getTime() - clockIn.getTime()) / 3_600_000).toFixed(1)
      : null

  async function handleClockIn() {
    const credential = await authenticate()
    if (!credential) {
      return
    }
    const now = new Date()
    setClockIn(now)
    setClockOut(null)
    setHistory((previous) => [
      {
        id: crypto.randomUUID(),
        date: formatDate(now),
        clockIn: formatTime(now),
        clockOut: null,
        hours: 'Pending',
        status: 'Present',
      },
      ...previous,
    ])
    setClockNotice('Clocked in successfully!')
    setActivePage('dashboard')
  }

  async function handleClockOut() {
    const credential = await authenticate()
    if (!credential) {
      return
    }
    const now = new Date()
    setClockOut(now)
    setHistory((previous) => {
      const latest = previous[0]
      if (latest && latest.clockOut === null) {
        const clockInTime = new Date(`${latest.date} ${latest.clockIn}`)
        const hours = (
          (now.getTime() - clockInTime.getTime()) /
          3_600_000
        ).toFixed(1)
        return [
          { ...latest, clockOut: formatTime(now), hours: `${hours} Hrs` },
          ...previous.slice(1),
        ]
      }
      return previous
    })
    setClockNotice('Clocked out successfully!')
    setActivePage('dashboard')
  }

  const sideItems = NAV_ITEMS.map((item) => (
    <li
      key={item.id}
      className={item.id === activePage ? 'active' : undefined}
      onClick={() => setActivePage(item.id)}
    >
      {item.label}
    </li>
  ))

  const recentActivityRows = history.slice(0, 3).map((record) => (
    <tr key={record.id}>
      <td>{record.date}</td>
      <td>
        {record.clockIn} - {record.clockOut ?? '—'}
      </td>
      <td className={record.status === 'Present' ? 'badge-present' : 'badge-absent'}>
        {record.status}
      </td>
    </tr>
  ))

  const historyRows = history.map((record) => (
    <tr key={record.id}>
      <td>{record.date}</td>
      <td>{record.clockIn}</td>
      <td>{record.clockOut ?? '—'}</td>
      <td>{record.hours}</td>
      <td className={record.status === 'Present' ? 'badge-present' : 'badge-absent'}>
        {record.status}
      </td>
    </tr>
  ))

  return (
    <div className="app-container">
      <nav className="sidebar">
        <ul className="sidebar-menu">{sideItems}</ul>
        <div className="logout-btn" onClick={() => window.alert('Logging out...')}>
          <img src="log out.png" alt="Log Out" />
          <span>Log out</span>
        </div>
      </nav>

      <div className="main-wrapper">
        <header>
          <img src="LOGO.jpg" alt="PrimeOak Solutions" className="header-logo" />
          <div className="header-user">
            <img src="user icon.webp" alt="User Icon" />
            <span>Boitumelo Magashula</span>
          </div>
        </header>

        <main className="content">
          {activePage === 'dashboard' && (
            <div className="page active">
              <h1 className="page-title">Employee Dashboard</h1>
              <p className="page-subtitle">Welcome back, Boitumelo</p>

              {clockNotice && <p className="status-message">{clockNotice}</p>}

              <div className="cards-grid">
                <div className="card">
                  <img src="clock.png" alt="Clock" className="card-icon" />
                  <div>
                    <div className="card-title">Clocked in</div>
                    <div className="card-value green">
                      {clockIn ? formatTime(clockIn) : '--:--'}
                    </div>
                  </div>
                </div>
                <div className="card">
                  <img src="hours worked.png" alt="Hours Worked" className="card-icon" />
                  <div>
                    <div className="card-title">Hours worked</div>
                    <div className="card-value">{hoursWorked ?? '0'} Hrs</div>
                  </div>
                </div>
                <div className="card">
                  <img src="calendar.png" alt="Calendar" className="card-icon" />
                  <div>
                    <div className="card-title">Leave days</div>
                    <div className="card-value">11</div>
                  </div>
                </div>
              </div>

              <h3 style={{ marginBottom: 15 }}>Recent activity</h3>
              <div className="table-container recent-activity">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Time</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>{recentActivityRows}</tbody>
                </table>
              </div>
            </div>
          )}

          {activePage === 'clock-in' && (
            <div className="page active">
              <h1 className="page-title">Clock in</h1>
              <p className="page-subtitle">Touch the sensor to start your day</p>

              <div className="clock-box">
                <h3>Touch sensor to clock in</h3>
                <div
                  className={`fingerprint-icon${isBusy ? ' disabled' : ''}`}
                  onClick={() => void handleClockIn()}
                  title="Touch the fingerprint sensor to clock in"
                >
                  <img src="fingerprint.png" alt="Fingerprint Sensor" />
                </div>
                {isBusy && <p className="status-message">Touch the fingerprint sensor to verify…</p>}
                {!isSupported && (
                  <p className="status-message error">
                    Fingerprint authentication is not supported in this browser. Use a
                    secure context (HTTPS or localhost).
                  </p>
                )}
                {error && <p className="status-message error">{error}</p>}
              </div>
            </div>
          )}

          {activePage === 'clock-out' && (
            <div className="page active">
              <h1 className="page-title">Clock out</h1>
              <p className="page-subtitle">Touch the sensor to end your day</p>

              <div className="clock-box">
                <h3>Touch sensor to clock out</h3>
                <div
                  className={`fingerprint-icon${isBusy ? ' disabled' : ''}`}
                  onClick={() => void handleClockOut()}
                  title="Touch the fingerprint sensor to clock out"
                >
                  <img src="fingerprint.png" alt="Fingerprint Sensor" />
                </div>
                {isBusy && <p className="status-message">Touch the fingerprint sensor to verify…</p>}
                {!isSupported && (
                  <p className="status-message error">
                    Fingerprint authentication is not supported in this browser. Use a
                    secure context (HTTPS or localhost).
                  </p>
                )}
                {error && <p className="status-message error">{error}</p>}
              </div>
            </div>
          )}

          {activePage === 'history' && (
            <div className="page active">
              <h1 className="page-title">My history</h1>
              <p className="page-subtitle">Your attendance record</p>

              <div className="table-container">
                <table>
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Clock in</th>
                      <th>Clock out</th>
                      <th>Hours</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>{historyRows}</tbody>
                </table>
              </div>
            </div>
          )}

          {activePage === 'reports' && (
            <div className="page active">
              <h1 className="page-title">Report</h1>
              <p className="page-subtitle">
                Let HR know if you're running late, off sick, or away for another reason.
              </p>

              <div className="form-container">
                <form
                  onSubmit={(event) => {
                    event.preventDefault()
                    window.alert('Report submitted successfully!')
                  }}
                >
                  <div className="form-grid">
                    <div className="form-group full">
                      <label htmlFor="reason">Reason</label>
                      <select id="reason" className="form-control">
                        <option value="">Select reason</option>
                        <option value="late">Running Late</option>
                        <option value="sick">Off Sick</option>
                        <option value="other">Other Reason</option>
                      </select>
                    </div>

                    <div className="form-group full">
                      <label htmlFor="date">Date</label>
                      <input type="date" id="date" className="form-control" />
                    </div>

                    <div className="form-group">
                      <label htmlFor="note">Note (optional)</label>
                      <textarea
                        id="note"
                        className="form-control"
                        placeholder="Add additional details..."
                      />
                    </div>

                    <div className="form-actions">
                      <button type="submit" className="btn">
                        Submit
                      </button>
                    </div>
                  </div>
                </form>
              </div>
            </div>
          )}

          {activePage === 'profile' && (
            <div className="page active">
              <h1 className="page-title">Profile settings</h1>
              <p className="page-subtitle">Update your personal details</p>

              <div className="profile-layout">
                <div className="profile-header">
                  <img src="user icon.webp" alt="User Icon" />
                  <div>
                    <h3 style={{ fontSize: 18 }}>Boitumelo Magashula</h3>
                    <span style={{ fontSize: 13, color: '#6b7280' }}>Employee</span>
                  </div>
                </div>

                <div className="profile-card">
                  <div className="profile-info">
                    <div>
                      <label>First Name</label>
                      <span>Boitumelo</span>
                    </div>
                    <div>
                      <label>Last Name</label>
                      <span>Magashula</span>
                    </div>
                    <div>
                      <label>Employee ID</label>
                      <span>00002222</span>
                    </div>
                    <div>
                      <label>Role</label>
                      <span>Employee</span>
                    </div>
                    <div className="profile-info-full">
                      <label>Email Address</label>
                      <span>bfMag@gmail.com</span>
                    </div>
                  </div>

                  <button className="btn btn-medium">Edit Profile</button>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  )
}

export default App
