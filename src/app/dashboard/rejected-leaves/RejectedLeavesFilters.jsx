'use client';

import { useRouter, usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { formatCalendarDate } from '@/lib/leaveDateUtils';
import LeaveTypeColumnFilter from '../all-leaves/LeaveTypeColumnFilter';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const DEFAULT_YEAR = '2026';
const DEFAULT_MONTH = String(new Date().getMonth() + 1);

function formatDateTime(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, '0');
  const min = String(date.getMinutes()).padStart(2, '0');
  return `${dd}/${mm}/${yyyy} ${hh}:${min}`;
}

export default function RejectedLeavesFilters({ leaves = [] }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const [year, setYear] = useState(searchParams.get('year') || DEFAULT_YEAR);
  const monthParam = searchParams.get('month');
  const [month, setMonth] = useState(monthParam === null ? DEFAULT_MONTH : monthParam === 'all' ? '' : monthParam);
  const [exporting, setExporting] = useState(false);

  const debounceRef = useRef(null);

  const updateParams = (nextYear, nextMonth) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    debounceRef.current = setTimeout(() => {
      const paramsObj = new URLSearchParams(searchParams.toString());
      if (nextYear) paramsObj.set('year', nextYear); else paramsObj.delete('year');
      paramsObj.set('month', nextMonth || 'all');

      const query = paramsObj.toString();
      router.replace(query ? `${pathname}?${query}` : pathname);
    }, 400);
  };

  const handleYearChange = (e) => {
    const value = e.target.value;
    setYear(value);
    updateParams(value, month);
  };

  const handleMonthChange = (e) => {
    const value = e.target.value;
    setMonth(value);
    updateParams(year, value);
  };

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  async function handleDownloadExcel() {
    if (!leaves.length) return;

    setExporting(true);
    try {
      const XLSX = await import('xlsx');

      const rows = leaves.map((leave) => ({
        'Applicant ID': leave.ApplicantId || '-',
        'Applicant Name': leave.ApplicantName || '-',
        Department: leave.Department || '-',
        Section: leave.Section || '-',
        'Start Date': formatCalendarDate(leave.StartDate),
        'End Date': formatCalendarDate(leave.EndDate),
        'From Time': leave.FromTime || '-',
        'To Time': leave.ToTime || '-',
        'HOD Status': leave.HodStatus || '-',
        'CCC Status': leave.CccStatus || '-',
        'Leave Type': leave.LeaveType || '-',
        Reason: leave.Reason || '-',
        'Rejected By': leave.RejectedBy || '-',
        'Rejected Reason': leave.RejectionReason || '-',
        'Rejected At': formatDateTime(leave.RejectedAt),
      }));

      const worksheet = XLSX.utils.json_to_sheet(rows);
      worksheet['!cols'] = [
        { wch: 12 }, { wch: 20 }, { wch: 14 }, { wch: 12 },
        { wch: 12 }, { wch: 12 }, { wch: 10 }, { wch: 10 },
        { wch: 12 }, { wch: 12 }, { wch: 14 }, { wch: 30 },
        { wch: 16 }, { wch: 30 }, { wch: 18 },
      ];

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, 'Rejected Leaves');

      const monthLabel = month ? MONTH_NAMES[parseInt(month, 10) - 1] : 'AllMonths';
      const yearLabel = year || DEFAULT_YEAR;
      const leaveTypeParam = searchParams.get('leaveType');
      const leaveTypeLabel = leaveTypeParam ? `_${leaveTypeParam.replace('/', '-')}` : '';
      const fileName = `Rejected_Leaves_${yearLabel}_${monthLabel}${leaveTypeLabel}.xlsx`;

      XLSX.writeFile(workbook, fileName);
    } catch (err) {
      console.error('Failed to export rejected leaves to Excel:', err);
    } finally {
      setExporting(false);
    }
  }

  return (
    <div className="allLeavesFilters">
      <div className="filterGroup">
        <label htmlFor="year">Year</label>
        <input
          id="year"
          name="year"
          type="text"
          inputMode="numeric"
          maxLength={4}
          placeholder="e.g. 2026"
          value={year}
          onChange={handleYearChange}
        />
      </div>

      <div className="filterGroup">
        <label htmlFor="month">Month</label>
        <select id="month" name="month" value={month} onChange={handleMonthChange}>
          <option value="">All Months</option>
          {MONTH_NAMES.map((name, i) => (
            <option key={name} value={i + 1}>
              {name}
            </option>
          ))}
        </select>
      </div>

      <div className="filterGroup">
        <label htmlFor="leaveType">Leave Type</label>
        <LeaveTypeColumnFilter />
      </div>

      <button
        type="button"
        className="allLeavesDownloadButton"
        onClick={handleDownloadExcel}
        disabled={exporting || leaves.length === 0}
      >
        {exporting ? 'Exporting...' : 'Download Excel'}
      </button>
    </div>
  );
}
