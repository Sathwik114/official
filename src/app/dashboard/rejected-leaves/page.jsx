import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import * as jose from 'jose';
import { isHrUser } from '@/lib/leaveApprovalConfig';
import { getAllRejectedLeaves } from '@/lib/leaveDb';
import { getEmployeeDetailsForIds } from '@/lib/payrollDb';
import { getLeaveDocumentTranIds } from '@/lib/leaveDocumentStorage';
import { getCalendarDateParts } from '@/lib/leaveDateUtils';
import RejectedLeavesFilters from './RejectedLeavesFilters';
import RejectedLeavesTable from './RejectedLeavesTable';
import './rejected-leaves.css';


function matchesLeaveType(leaveType, filter) {
  if (!filter) return true;
  if (!leaveType) return false;
  const lt = leaveType.trim().toUpperCase();

  switch (filter) {
    case 'EL':
      return lt === 'EL' || lt === 'P/EL' || lt === 'EL/P';
    case 'LWP':
      return lt === 'LWP' || lt === 'P/LWP' || lt === 'LWP/P';
    case 'SL':
      return lt === 'SL';
    case 'OD':
      return lt === 'OD';
    case 'COFF':
      return lt === 'COFF' || lt === 'COFF/P' || lt === 'P/COFF' || lt.replace(/\s+/g, '') === 'COFF/P' || lt.replace(/\s+/g, '') === 'P/COFF';
    case 'P/7H':
      return lt === 'P/7H';
    default:
      return lt === filter.toUpperCase();
  }
}
export default async function RejectedLeavesPage({ searchParams }) {
  const cookieStore = await cookies();
  const token = cookieStore.get('auth_token')?.value;
  let currentUserId = '';

  if (token) {
    try {
      const secret = new TextEncoder().encode(process.env.JWT_SECRET);
      const { payload } = await jose.jwtVerify(token, secret);
      currentUserId = String(payload.username || payload.name || '').trim();
    } catch (err) {
      console.error('JWT Error:', err);
    }
  }

  if (!(await isHrUser(currentUserId))) {
    redirect('/dashboard');
  }

  const params = await searchParams;
  const now = new Date();
  const selectedYear = params?.year || '2026';
  const monthParam = params?.month;
  const selectedMonth =
    monthParam === undefined ? String(now.getMonth() + 1)
    : monthParam === 'all' ? ''
    : monthParam;

  if (!params?.year || monthParam === undefined) {
    const canonicalParams = new URLSearchParams();
    for (const [key, value] of Object.entries(params || {})) {
      if (Array.isArray(value)) {
        value.forEach((item) => canonicalParams.append(key, String(item)));
      } else if (value !== undefined) {
        canonicalParams.set(key, String(value));
      }
    }
    canonicalParams.set('year', String(selectedYear));
    canonicalParams.set('month', monthParam === undefined ? String(now.getMonth() + 1) : String(monthParam));
    redirect(`/dashboard/rejected-leaves?${canonicalParams.toString()}`);
  }

  let leaves = [];
  let loadError = '';
  try {
    leaves = await getAllRejectedLeaves();

    try {
      const attachmentTranIds = new Set(
        await getLeaveDocumentTranIds(leaves.map((leave) => leave.TranId))
      );
      leaves = leaves.map((leave) => ({
        ...leave,
        HasAttachment: Boolean(leave.HasAttachment) || attachmentTranIds.has(String(leave.TranId || '').trim()),
      }));
    } catch (error) {
      console.error('Failed to check attachments for rejected leave requests:', error);
      leaves = leaves.map((leave) => ({ ...leave, HasAttachment: Boolean(leave.HasAttachment) }));
    }

    try {
      const idsForLookup = [
        ...leaves.map((leave) => leave.ApplicantId),
        ...leaves.map((leave) => leave.RejectedBy),
      ];
      const employeeDetails = await getEmployeeDetailsForIds(idsForLookup);
      const employeeDetailsById = new Map(
        employeeDetails.map((employee) => [
          String(employee.ApplicantId || '').trim(),
          employee,
        ])
      );

      leaves = leaves.map((leave) => {
        const employee = employeeDetailsById.get(
          String(leave.ApplicantId || '').trim()
        );
        const rejectedById = String(leave.RejectedBy || '').trim();
        const rejectedByNameMap = { '100002': 'CCC', '100209': 'Linus' };
        const rejectedByEmployee = rejectedById ? employeeDetailsById.get(rejectedById) : null;
        const rejectedByDisplay = rejectedByNameMap[rejectedById] || rejectedByEmployee?.ApplicantName || leave.RejectedBy;

        return {
          ...leave,
          ApplicantName: employee?.ApplicantName || leave.ApplicantName,
          Department: employee?.Department || leave.Department,
          Section: employee?.Section || leave.Section,
          RejectedBy: rejectedByDisplay,
        };
      });
    } catch (error) {
      console.error('Failed to load employee details for rejected leave requests:', error);
    }
  } catch (error) {
    console.error('Failed to load rejected leave requests:', error);
    loadError = error?.message || 'Failed to load rejected leave requests.';
    leaves = [];
  }

  const selectedLeaveType = params?.leaveType || '';

  const filteredLeaves = leaves.filter((leave) => {
    const date = getCalendarDateParts(leave.StartDate);
    if (!date) return true;

    if (selectedYear && String(date.year) !== String(selectedYear)) {
      return false;
    }
    if (selectedMonth && String(date.month) !== String(selectedMonth)) {
      return false;
    }
    if (!matchesLeaveType(leave.LeaveType, selectedLeaveType)) {
      return false;
    }
    return true;
  });

  return (
    <div className="allLeavesContainer">
      <div className="allLeavesHeader">
        <h1 className="allLeavesTitle">Rejected Leave Requests</h1>
        <RejectedLeavesFilters leaves={filteredLeaves} />
      </div>

      {loadError ? (
        <p className="allLeavesEmpty">Failed to load rejected leaves: {loadError}</p>
      ) : null}
      <RejectedLeavesTable leaves={filteredLeaves} />
    </div>
  );
}
