'use client';

import { useState } from 'react';
import { getCalendarDateParts } from '@/lib/leaveDateUtils';

function formatDate(value) {
  const dateParts = getCalendarDateParts(value);
  if (!dateParts) return '-';

  const day = String(dateParts.day).padStart(2, '0');
  const month = String(dateParts.month).padStart(2, '0');
  return `${day}/${month}/${dateParts.year}`;
}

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

function getLeaveRowKey(leave, index) {
  return [
    leave.Id || 'no-id',
    leave.LeaveRequestId || 'no-leave-request-id',
    leave.ApplicantId || 'no-applicant',
    leave.LeaveType || 'no-type',
    leave.StartDate || 'no-start',
    leave.EndDate || 'no-end',
    leave.RejectedAt || 'no-rejected-at',
    index,
  ].join('-');
}

export default function RejectedLeavesTable({ leaves }) {
  const [selectedLeaveKey, setSelectedLeaveKey] = useState(null);

  return (
    <div className="allLeavesTableWrapper">
      <table className="allLeavesTable rejectedLeavesTable">
        <thead>
          <tr>
            <th>S.No</th>
            <th>Emp ID</th>
            <th>Emp Name</th>
            <th>Dept</th>
            <th>Section</th>
            <th>Start Date</th>
            <th>End Date</th>
            <th>From Time</th>
            <th>To Time</th>
            <th>V/P Status</th>
            <th>P Status</th>
            <th>Leave Type</th>
            <th>Attachment</th>
            <th>Reason</th>
            <th>Rejected By</th>
            <th>Rejected Reason</th>
            <th>Rejected At</th>
          </tr>
        </thead>
        <tbody>
          {leaves.length === 0 ? (
            <tr>
              <td colSpan={17} className="allLeavesEmptyCell">
                No rejected leave requests found.
              </td>
            </tr>
          ) : (
            leaves.map((leave, index) => {
              const leaveKey = getLeaveRowKey(leave, index);
              const isSelected = selectedLeaveKey === leaveKey;
              const rowNumber = index + 1;
              const rowClassName = isSelected ? 'allLeavesSelectedRow' : undefined;

              return (
                <tr
                  key={leaveKey}
                  className={rowClassName}
                  onClick={() => setSelectedLeaveKey(leaveKey)}
                  onKeyDown={(event) => {
                    if (event.key === 'Enter' || event.key === ' ') {
                      event.preventDefault();
                      setSelectedLeaveKey(leaveKey);
                    }
                  }}
                  tabIndex={0}
                >
                  <td>{rowNumber}</td>
                  <td>{leave.ApplicantId || '-'}</td>
                  <td>{leave.ApplicantName || '-'}</td>
                  <td>{leave.Department || '-'}</td>
                  <td>{leave.Section || '-'}</td>
                  <td>{formatDate(leave.StartDate)}</td>
                  <td>{formatDate(leave.EndDate)}</td>
                  <td>{leave.FromTime || '-'}</td>
                  <td>{leave.ToTime || '-'}</td>
                  <td>{leave.HodStatus || '-'}</td>
                  <td>{leave.CccStatus || '-'}</td>
                  <td>{leave.LeaveType || '-'}</td>
                  <td>
                    {leave.HasAttachment && leave.TranId ? (
                      <a
                        href={`/api/leave/attachment/${encodeURIComponent(leave.TranId)}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="viewFormLink"
                        onClick={(event) => event.stopPropagation()}
                      >
                        View Form
                      </a>
                    ) : leave.HasAttachment ? (
                      'Attached'
                    ) : (
                      '-'
                    )}
                  </td>
                  <td className="allLeavesReasonCell">
                    <span className="allLeavesReasonText">{leave.Reason || '-'}</span>
                  </td>
                  <td>{leave.RejectedBy || '-'}</td>
                  <td className="allLeavesReasonCell">
                    <span className="allLeavesReasonText">{leave.RejectionReason || '-'}</span>
                  </td>
                  <td>{formatDateTime(leave.RejectedAt)}</td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}
