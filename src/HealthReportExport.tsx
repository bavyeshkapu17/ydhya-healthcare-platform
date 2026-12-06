
import React, { useEffect, useState } from 'react';
import {
  Activity,
  CalendarDays,
  ClipboardList,
  Download,
  FileText,
  HeartPulse,
  Pill,
  RefreshCw,
  ShieldCheck,
  Droplets,
  Moon,
  Footprints,
  TrendingUp,
  Clock3,
  CheckCircle2,
  AlertCircle,
  Trash2,
  Eye,
} from 'lucide-react';
import { supabase } from './lib/supabase';
import './HealthReportExport.css';

type ReportData = {
  generatedAt: string;
  wellness: any[];
  medicines: any[];
  appointments: any[];
  records: any[];
};

type ReportHistoryItem = {
  id: string;
  report_title: string;
  report_data: ReportData;
  generated_at: string;
};

const formatDate = (value?: string) => {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString('en-IN');
};

const average = (values: number[]) => {
  const valid = values.filter(Number.isFinite);
  if (!valid.length) return '—';
  return (
    valid.reduce((sum, value) => sum + value, 0) / valid.length
  ).toFixed(1);
};

const escapeHtml = (value: unknown) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');

const HealthReportExport: React.FC = () => {
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const [history, setHistory] = useState<ReportHistoryItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState('');
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [selectedHistoryId, setSelectedHistoryId] = useState<string | null>(null);

  // Load saved reports
  const loadHistory = async () => {
    setHistoryLoading(true);
    setHistoryError('');

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!user) throw new Error('Please log in to view report history.');

      const { data, error: fetchError } = await supabase
        .from('ydhya_health_report_history')
        .select('id, report_title, report_data, generated_at')
        .eq('user_id', user.id)
        .order('generated_at', { ascending: false });

      if (fetchError) throw fetchError;

      setHistory((data || []) as ReportHistoryItem[]);
    } catch (err: any) {
      console.error('Report history error:', err);
      setHistoryError(err.message || 'Unable to load report history.');
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    loadHistory();
  }, []);

  // Generate and save a new report
  const generateReport = async () => {
    setLoading(true);
    setError('');

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!user) throw new Error('Please log in to generate your report.');

      const [
        wellnessResult,
        medicineResult,
        appointmentResult,
        recordsResult,
      ] = await Promise.all([
        supabase
          .from('ydhya_wellness_entries')
          .select('*')
          .eq('user_id', user.id)
          .order('entry_date', { ascending: false }),

        supabase
          .from('ydhya_medicine_reminder_logs')
          .select('*')
          .eq('user_id', user.id)
          .order('scheduled_for', { ascending: false }),

        supabase
          .from('appointments')
          .select('*')
          .eq('patient_id', user.id)
          .order('appointment_date', { ascending: false }),

        supabase
          .from('health_records')
          .select('id, created_at')
          .eq('user_id', user.id)
          .order('created_at', { ascending: false }),
      ]);

      const results = [
        wellnessResult,
        medicineResult,
        appointmentResult,
        recordsResult,
      ];

      const failedResult = results.find((result) => result.error);
      if (failedResult?.error) throw failedResult.error;

      const reportSnapshot: ReportData = {
        generatedAt: new Date().toLocaleString('en-IN'),
        wellness: wellnessResult.data || [],
        medicines: medicineResult.data || [],
        appointments: appointmentResult.data || [],
        records: recordsResult.data || [],
      };

      setReport(reportSnapshot);
      setSelectedHistoryId(null);

      // Save a private snapshot in Supabase
      const { data: savedReport, error: saveError } = await supabase
        .from('ydhya_health_report_history')
        .insert({
          user_id: user.id,
          report_title: 'Health Report',
          report_data: reportSnapshot,
        })
        .select('id, report_title, report_data, generated_at')
        .single();

      if (saveError) {
        console.error('Report save error:', saveError);
        setError(
          'Your report was generated, but could not be saved to history: ' +
          saveError.message
        );
      } else if (savedReport) {
        setHistory((previous) => [
          savedReport as ReportHistoryItem,
          ...previous,
        ]);
      }
    } catch (err: any) {
      console.error('Health report error:', err);
      setError(err.message || 'Unable to generate the health report.');
    } finally {
      setLoading(false);
    }
  };

  // View an existing report
  const viewHistoryReport = (item: ReportHistoryItem) => {
    setReport(item.report_data);
    setSelectedHistoryId(item.id);
    setError('');

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  };

  // Delete an individual saved report
  const deleteHistoryReport = async (id: string) => {
    const confirmed = window.confirm(
      'Are you sure you want to permanently delete this saved report?'
    );

    if (!confirmed) return;

    setDeletingId(id);
    setHistoryError('');

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError) throw authError;
      if (!user) throw new Error('Please log in.');

      const { error: deleteError } = await supabase
        .from('ydhya_health_report_history')
        .delete()
        .eq('id', id)
        .eq('user_id', user.id);

      if (deleteError) throw deleteError;

      setHistory((previous) =>
        previous.filter((item) => item.id !== id)
      );

      if (selectedHistoryId === id) {
        setSelectedHistoryId(null);
        setReport(null);
      }
    } catch (err: any) {
      console.error('Delete report error:', err);
      setHistoryError(err.message || 'Unable to delete the report.');
    } finally {
      setDeletingId(null);
    }
  };

  // Export any report, including historical snapshots
  const downloadPDF = (data: ReportData | null = report) => {
    if (!data) return;

    const printWindow = window.open('', '_blank');

    if (!printWindow) {
      setError('Pop-ups are blocked. Allow pop-ups and try again.');
      return;
    }

    const wellness = data.wellness || [];
    const medicines = data.medicines || [];
    const appointments = data.appointments || [];
    const records = data.records || [];

    const waterAverage = average(
      wellness.map((item) => Number(item.water_ml))
    );

    const sleepAverage = average(
      wellness.map((item) => Number(item.sleep_hours))
    );

    const activityAverage = average(
      wellness.map((item) => Number(item.activity_minutes))
    );

    const completedMedicines = medicines.filter(
      (item) => item.status === 'completed'
    ).length;

    const skippedMedicines = medicines.filter(
      (item) => item.status === 'skipped'
    ).length;

    const tableRows = (
      items: any[],
      columns: { render: (item: any) => unknown }[]
    ) =>
      items.length
        ? items
            .map(
              (item) =>
                `<tr>${columns
                  .map(
                    (column) =>
                      `<td>${escapeHtml(column.render(item))}</td>`
                  )
                  .join('')}</tr>`
            )
            .join('')
        : `<tr><td colspan="${columns.length}">No entries available</td></tr>`;

    const html = `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8" />
        <title>YDHYA Health Report</title>
        <style>
          @page { size: A4 portrait; margin: 7mm; }
          * { box-sizing: border-box; }
          body {
            margin: 0;
            font-family: Arial, sans-serif;
            color: #183044;
            font-size: 8px;
            line-height: 1.2;
          }
          header {
            border-bottom: 2px solid #159b91;
            padding-bottom: 5px;
            margin-bottom: 6px;
          }
          .brand {
            color: #07877f;
            font-size: 19px;
            font-weight: 800;
            letter-spacing: 1px;
          }
          .subtitle { color: #526777; font-size: 8px; }
          .generated { color: #526777; font-size: 7px; margin-top: 3px; }
          h2 { font-size: 9px; color: #087f78; margin: 6px 0 3px; }
          .summary {
            display: grid;
            grid-template-columns: repeat(4, 1fr);
            gap: 4px;
            margin: 5px 0;
          }
          .metric {
            border: 1px solid #dce8e9;
            border-radius: 4px;
            padding: 5px;
            background: #f5fbfa;
          }
          .metric strong {
            display: block;
            font-size: 12px;
            color: #087f78;
          }
          .metric span { font-size: 7px; color: #526777; }
          section {
            margin-bottom: 5px;
            break-inside: avoid;
            page-break-inside: avoid;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            font-size: 7px;
            table-layout: fixed;
          }
          th, td {
            border: 1px solid #dce5e9;
            padding: 3px 4px;
            text-align: left;
            overflow-wrap: anywhere;
          }
          th { background: #eaf4f4; }
          .note {
            background: #f2f7f8;
            border-left: 2px solid #159b91;
            padding: 5px;
            font-size: 7px;
            margin-top: 5px;
          }
          footer {
            border-top: 1px solid #dce5e9;
            padding-top: 4px;
            margin-top: 5px;
            font-size: 6.5px;
            text-align: center;
          }
          @media print {
            section, table, tr {
              break-inside: avoid;
              page-break-inside: avoid;
            }
          }
        </style>
      </head>
      <body>
        <header>
          <div class="brand">YDHYA</div>
          <div class="subtitle">Personal Health Summary Report</div>
          <div class="generated">
            Generated: ${escapeHtml(data.generatedAt)}
          </div>
        </header>

        <section>
          <h2>Health Overview</h2>
          <div class="summary">
            <div class="metric">
              <strong>${wellness.length}</strong>
              <span>Wellness Entries</span>
            </div>
            <div class="metric">
              <strong>${records.length}</strong>
              <span>Medical Records</span>
            </div>
            <div class="metric">
              <strong>${appointments.length}</strong>
              <span>Appointments</span>
            </div>
            <div class="metric">
              <strong>${medicines.length}</strong>
              <span>Medicine Logs</span>
            </div>
          </div>
        </section>

        <section>
          <h2>Wellness Statistics</h2>
          <table>
            <tr>
              <th>Average Water (ml)</th>
              <th>Average Sleep (hrs)</th>
              <th>Average Activity (min)</th>
            </tr>
            <tr>
              <td>${escapeHtml(waterAverage)}</td>
              <td>${escapeHtml(sleepAverage)}</td>
              <td>${escapeHtml(activityAverage)}</td>
            </tr>
          </table>
        </section>

        <section>
          <h2>Recent Wellness Entries</h2>
          <table>
            <tr>
              <th>Date</th><th>Water (ml)</th><th>Sleep (hrs)</th><th>Activity (min)</th>
            </tr>
            ${tableRows(wellness.slice(0, 5), [
              { render: (item) => formatDate(item.entry_date) },
              { render: (item) => item.water_ml ?? '—' },
              { render: (item) => item.sleep_hours ?? '—' },
              { render: (item) => item.activity_minutes ?? '—' },
            ])}
          </table>
        </section>

        <section>
          <h2>Medicine Reminder Summary</h2>
          <p>
            Completed: <strong>${completedMedicines}</strong>
            &nbsp; | &nbsp; Skipped: <strong>${skippedMedicines}</strong>
          </p>
          <table>
            <tr><th>Scheduled Date</th><th>Status</th></tr>
            ${tableRows(medicines.slice(0, 5), [
              { render: (item) => formatDate(item.scheduled_for) },
              { render: (item) => item.status || '—' },
            ])}
          </table>
        </section>

        <section>
          <h2>Recent Appointments</h2>
          <table>
            <tr><th>Date</th><th>Time</th><th>Status</th></tr>
            ${tableRows(appointments.slice(0, 5), [
              { render: (item) => formatDate(item.appointment_date) },
              { render: (item) => item.start_time || '—' },
              { render: (item) => item.status || '—' },
            ])}
          </table>
        </section>

        <div class="note">
          <strong>Important:</strong> This report summarizes information
          recorded in YDHYA. It is not a medical diagnosis or a substitute
          for advice from a qualified healthcare professional.
        </div>

        <footer>
          YDHYA HealthTech | Personal and Confidential Health Summary
        </footer>
      </body>
      </html>
    `;

    printWindow.document.open();
    printWindow.document.write(html);
    printWindow.document.close();

    printWindow.onload = () => {
      printWindow.focus();
      printWindow.print();
    };
  };

  const waterAverage = report
    ? average(report.wellness.map((item) => Number(item.water_ml)))
    : '—';

  const sleepAverage = report
    ? average(report.wellness.map((item) => Number(item.sleep_hours)))
    : '—';

  const activityAverage = report
    ? average(report.wellness.map((item) => Number(item.activity_minutes)))
    : '—';

  const completedMedicines = report
    ? report.medicines.filter((item) => item.status === 'completed').length
    : 0;

  const skippedMedicines = report
    ? report.medicines.filter((item) => item.status === 'skipped').length
    : 0;

  return (
    <div className="hre-page">
      <div className="hre-topbar">
        <div className="hre-title-area">
          <div className="hre-title-icon">
            <FileText size={25} />
          </div>
          <div>
            <span className="hre-eyebrow">YDHYA HEALTHCARE</span>
            <h1>Health Reports</h1>
            <p>Your personal health information, organized in one place.</p>
          </div>
        </div>

        <div className="hre-status">
          <span className="hre-status-dot" />
          Personal health dashboard
        </div>
      </div>

      <div className="hre-content">
        <div className="hre-welcome">
          <div>
            <span className="hre-section-label">HEALTH OVERVIEW</span>
            <h2>Your health, clearly presented.</h2>
            <p>
              Generate a consolidated summary of your wellness,
              medicines, appointments and medical records.
            </p>
          </div>

          <div className="hre-welcome-icon">
            <HeartPulse size={62} strokeWidth={1.3} />
          </div>
        </div>

        <div className="hre-action-bar">
          <div className="hre-action-info">
            <div className="hre-action-icon">
              <ClipboardList size={21} />
            </div>
            <div>
              <h3>Personal Health Report</h3>
              <p>
                {report
                  ? `Last generated: ${report.generatedAt}`
                  : 'Generate your latest health summary.'}
              </p>
            </div>
          </div>

          <div className="hre-buttons">
            <button
              className="hre-button hre-button-secondary"
              onClick={generateReport}
              disabled={loading}
            >
              <RefreshCw
                size={17}
                className={loading ? 'hre-spin' : ''}
              />
              {loading ? 'Generating...' : report ? 'Refresh Report' : 'Generate Report'}
            </button>

            {report && (
              <button
                className="hre-button hre-button-primary"
                onClick={() => downloadPDF(report)}
              >
                <Download size={17} />
                Export PDF
              </button>
            )}
          </div>
        </div>

        {error && (
          <div className="hre-error">
            <AlertCircle size={19} />
            {error}
          </div>
        )}

        {loading && (
          <div className="hre-loading">
            <div className="hre-loader" />
            <h3>Preparing your health report</h3>
            <p>Collecting your available health information securely...</p>
          </div>
        )}

        {!report && !loading && (
          <div className="hre-empty-state">
            <div className="hre-empty-icon">
              <FileText size={35} />
            </div>
            <h3>Your health report starts here</h3>
            <p>
              Generate your report to view wellness statistics,
              medicine activity, appointments and medical records.
            </p>
            <button
              className="hre-button hre-button-primary"
              onClick={generateReport}
            >
              <Activity size={17} />
              Generate My Report
            </button>
          </div>
        )}

        {report && (
          <>
            <div className="hre-section-heading">
              <div>
                <span className="hre-section-label">YOUR DATA</span>
                <h2>
                  {selectedHistoryId
                    ? 'Previously saved health report'
                    : 'Health at a glance'}
                </h2>
              </div>
              <span className="hre-updated">
                <CheckCircle2 size={15} />
                Report ready
              </span>
            </div>

            <div className="hre-stats-grid">
              <div className="hre-stat-card">
                <div className="hre-stat-top">
                  <div className="hre-stat-icon hre-teal">
                    <Activity size={21} />
                  </div>
                  <span className="hre-stat-caption">WELLNESS</span>
                </div>
                <h3>{report.wellness.length}</h3>
                <p>Wellness entries</p>
                <div className="hre-stat-footer">
                  Your recorded wellness history
                </div>
              </div>

              <div className="hre-stat-card">
                <div className="hre-stat-top">
                  <div className="hre-stat-icon hre-blue">
                    <FileText size={21} />
                  </div>
                  <span className="hre-stat-caption">RECORDS</span>
                </div>
                <h3>{report.records.length}</h3>
                <p>Medical records</p>
                <div className="hre-stat-footer">
                  Stored medical documents
                </div>
              </div>

              <div className="hre-stat-card">
                <div className="hre-stat-top">
                  <div className="hre-stat-icon hre-purple">
                    <CalendarDays size={21} />
                  </div>
                  <span className="hre-stat-caption">CARE</span>
                </div>
                <h3>{report.appointments.length}</h3>
                <p>Appointments</p>
                <div className="hre-stat-footer">
                  Recorded appointments
                </div>
              </div>

              <div className="hre-stat-card">
                <div className="hre-stat-top">
                  <div className="hre-stat-icon hre-orange">
                    <Pill size={21} />
                  </div>
                  <span className="hre-stat-caption">MEDICINES</span>
                </div>
                <h3>{report.medicines.length}</h3>
                <p>Medicine logs</p>
                <div className="hre-stat-footer">
                  Recorded reminder activity
                </div>
              </div>
            </div>

            <div className="hre-section-heading hre-second-heading">
              <div>
                <span className="hre-section-label">WELLNESS INSIGHTS</span>
                <h2>Your wellness statistics</h2>
              </div>
              <span className="hre-muted">
                Based on recorded entries
              </span>
            </div>

            <div className="hre-wellness-grid">
              <div className="hre-wellness-card">
                <div className="hre-wellness-icon hre-water">
                  <Droplets size={22} />
                </div>
                <div>
                  <span>AVERAGE WATER</span>
                  <h3>{waterAverage}<small> ml</small></h3>
                  <p>Recorded water intake</p>
                </div>
              </div>

              <div className="hre-wellness-card">
                <div className="hre-wellness-icon hre-sleep">
                  <Moon size={22} />
                </div>
                <div>
                  <span>AVERAGE SLEEP</span>
                  <h3>{sleepAverage}<small> hrs</small></h3>
                  <p>Recorded sleep duration</p>
                </div>
              </div>

              <div className="hre-wellness-card">
                <div className="hre-wellness-icon hre-activity">
                  <Footprints size={22} />
                </div>
                <div>
                  <span>AVERAGE ACTIVITY</span>
                  <h3>{activityAverage}<small> min</small></h3>
                  <p>Recorded activity duration</p>
                </div>
              </div>
            </div>

            <div className="hre-detail-grid">
              <div className="hre-panel">
                <div className="hre-panel-heading">
                  <div className="hre-panel-icon hre-orange">
                    <Pill size={19} />
                  </div>
                  <div>
                    <h3>Medicine activity</h3>
                    <p>Your recorded reminder logs</p>
                  </div>
                </div>

                <div className="hre-medicine-summary">
                  <div>
                    <span className="hre-summary-number hre-success">
                      {completedMedicines}
                    </span>
                    <span>Completed</span>
                  </div>
                  <div>
                    <span className="hre-summary-number hre-warning">
                      {skippedMedicines}
                    </span>
                    <span>Skipped</span>
                  </div>
                  <div>
                    <span className="hre-summary-number">
                      {report.medicines.length}
                    </span>
                    <span>Total logs</span>
                  </div>
                </div>

                <div className="hre-panel-footer">
                  <ShieldCheck size={16} />
                  Based on saved medicine reminder logs
                </div>
              </div>

              <div className="hre-panel">
                <div className="hre-panel-heading">
                  <div className="hre-panel-icon hre-purple">
                    <CalendarDays size={19} />
                  </div>
                  <div>
                    <h3>Appointment activity</h3>
                    <p>Your recorded care history</p>
                  </div>
                </div>

                <div className="hre-appointment-summary">
                  <div className="hre-appointment-number">
                    {report.appointments.length}
                  </div>
                  <div>
                    <strong>Recorded appointments</strong>
                    <p>
                      {report.appointments.length
                        ? `Latest: ${formatDate(report.appointments[0].appointment_date)}`
                        : 'No appointments recorded yet.'}
                    </p>
                  </div>
                </div>

                <div className="hre-panel-footer">
                  <Clock3 size={16} />
                  Based on your appointment history
                </div>
              </div>
            </div>

            <div className="hre-bottom-banner">
              <div className="hre-bottom-icon">
                <TrendingUp size={23} />
              </div>
              <div>
                <h3>Your health information, all together.</h3>
                <p>
                  Export a compact summary for your personal records
                  or to discuss with a healthcare professional.
                </p>
              </div>
              <button
                className="hre-button hre-button-primary"
                onClick={() => downloadPDF(report)}
              >
                <Download size={17} />
                Download Report
              </button>
            </div>

            <div className="hre-disclaimer">
              <ShieldCheck size={16} />
              <span>
                This report summarizes information recorded in YDHYA.
                It is not a medical diagnosis or a substitute for
                professional medical advice.
              </span>
            </div>
          </>
        )}

        {/* SAVED REPORT HISTORY */}
        <div className="hre-history-section">
          <div className="hre-history-heading">
            <div>
              <span className="hre-section-label">YOUR SAVED REPORTS</span>
              <h2>Report History</h2>
              <p>View and download your previously generated reports.</p>
            </div>

            <button
              className="hre-history-refresh"
              onClick={loadHistory}
              disabled={historyLoading}
            >
              <RefreshCw
                size={15}
                className={historyLoading ? 'hre-spin' : ''}
              />
              Refresh
            </button>
          </div>

          {historyError && (
            <div className="hre-history-error">
              <AlertCircle size={16} />
              {historyError}
            </div>
          )}

          {historyLoading ? (
            <div className="hre-history-empty">
              <div className="hre-loader" />
              <p>Loading your saved reports...</p>
            </div>
          ) : history.length === 0 ? (
            <div className="hre-history-empty">
              <FileText size={30} />
              <h3>No previous reports yet</h3>
              <p>
                Generate a health report and it will appear here.
              </p>
            </div>
          ) : (
            <div className="hre-history-list">
              {history.map((item) => (
                <div className="hre-history-card" key={item.id}>
                  <div className="hre-history-file">
                    <div className="hre-history-file-icon">
                      <FileText size={22} />
                    </div>

                    <div>
                      <h3>{item.report_title}</h3>
                      <p>
                        Generated: {formatDate(item.generated_at)}{' '}
                        {new Date(item.generated_at).toLocaleTimeString(
                          'en-IN',
                          { hour: '2-digit', minute: '2-digit' }
                        )}
                      </p>
                    </div>
                  </div>

                  <div className="hre-history-actions">
                    <button
                      className="hre-history-view"
                      onClick={() => viewHistoryReport(item)}
                      title="View saved report"
                    >
                      <Eye size={15} />
                      View
                    </button>

                    <button
                      className="hre-history-download"
                      onClick={() => downloadPDF(item.report_data)}
                      title="Download saved report"
                    >
                      <Download size={15} />
                      PDF
                    </button>

                    <button
                      className="hre-history-delete"
                      onClick={() => deleteHistoryReport(item.id)}
                      disabled={deletingId === item.id}
                      title="Delete saved report"
                    >
                      <Trash2 size={15} />
                      {deletingId === item.id ? 'Deleting...' : 'Delete'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default HealthReportExport;
