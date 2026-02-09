import React from 'react';
import { motion } from 'framer-motion';
import {
  Card, CardContent, PageHeader, Icons
} from '../../components/ui';

interface Permission {
  action: string;
  admin: boolean;
  warden: boolean;
  caretaker: boolean;
  studentsNITC: boolean;
  nonNITC: boolean;
  centresFaculties: boolean;
}

const PERMISSIONS: Permission[] = [
  {
    action: 'Create / Modify Hostel Policies',
    admin: true,
    warden: false,
    caretaker: false,
    studentsNITC: false,
    nonNITC: false,
    centresFaculties: false,
  },
  {
    action: 'Add / Remove Hostels',
    admin: true,
    warden: false,
    caretaker: false,
    studentsNITC: false,
    nonNITC: false,
    centresFaculties: false,
  },
  {
    action: 'Enable / Disable Guest Booking',
    admin: true,
    warden: false,
    caretaker: false,
    studentsNITC: false,
    nonNITC: false,
    centresFaculties: false,
  },
  {
    action: 'View All Bookings (Hostel-wide)',
    admin: true,
    warden: false,
    caretaker: false,
    studentsNITC: false,
    nonNITC: false,
    centresFaculties: false,
  },
  {
    action: 'View Hostel-Specific Bookings',
    admin: true,
    warden: true,
    caretaker: true,
    studentsNITC: false,
    nonNITC: false,
    centresFaculties: true,
  },
  {
    action: 'Approve / Reject Guest Booking for specific hostel',
    admin: true,
    warden: true,
    caretaker: false,
    studentsNITC: false,
    nonNITC: false,
    centresFaculties: false,
  },
  {
    action: 'Modify Booking Dates / Details',
    admin: true,
    warden: true,
    caretaker: false,
    studentsNITC: false,
    nonNITC: false,
    centresFaculties: true,
  },
  {
    action: 'Assign Rooms to Guests',
    admin: true,
    warden: true,
    caretaker: true,
    studentsNITC: false,
    nonNITC: false,
    centresFaculties: false,
  },
  {
    action: 'Check-in / Check-out Confirmation',
    admin: true,
    warden: true,
    caretaker: true,
    studentsNITC: true,
    nonNITC: true,
    centresFaculties: true,
  },
  {
    action: 'Update Room Availability Status',
    admin: true,
    warden: true,
    caretaker: true,
    studentsNITC: false,
    nonNITC: false,
    centresFaculties: false,
  },
  {
    action: 'Generate Reports (Usage / Revenue)',
    admin: true,
    warden: true,
    caretaker: true,
    studentsNITC: false,
    nonNITC: false,
    centresFaculties: false,
  },
  {
    action: 'User Management (Add/Remove Staff)',
    admin: true,
    warden: false,
    caretaker: false,
    studentsNITC: false,
    nonNITC: false,
    centresFaculties: false,
  },
  {
    action: 'Bulk bookings',
    admin: true,
    warden: false,
    caretaker: false,
    studentsNITC: false,
    nonNITC: false,
    centresFaculties: true,
  },
];

const PermissionCell: React.FC<{ allowed: boolean }> = ({ allowed }) => {
  return allowed ? (
    <div className="flex items-center justify-center py-3">
      <div className="bg-emerald-100 dark:bg-emerald-900/30 text-emerald-600 dark:text-emerald-400 rounded-md p-1">
        <Icons.Check className="w-5 h-5" strokeWidth={3} />
      </div>
    </div>
  ) : (
    <div className="flex items-center justify-center py-3">
      <div className="bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400 rounded-md p-1">
        <Icons.X className="w-5 h-5" strokeWidth={3} />
      </div>
    </div>
  );
};

const ApprovalConfigPage: React.FC = () => {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="space-y-6"
    >
      <PageHeader
        title="Authorization & Permissions Matrix"
        description="Role-based access control system showing permissions for all user roles"
      />

      <Card className="border-l-4 border-l-blue-500 bg-blue-50 dark:bg-blue-900/20">
        <CardContent className="p-4">
          <div className="flex items-start gap-3">
            <Icons.Info className="w-5 h-5 text-blue-600 dark:text-blue-400 flex-shrink-0 mt-0.5" />
            <div className="flex-1 text-sm text-slate-700 dark:text-slate-300">
              <p className="font-medium text-blue-600 dark:text-blue-400 mb-1">Role-Based Authorization System</p>
              <p>This matrix displays the permissions and access controls for each role in the hostel management system. 
              Permissions are enforced through ASP.NET Core Authorization policies on the backend with role-based decorators on all endpoints.</p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-800 border-b-2 border-slate-300 dark:border-slate-600">
                  <th className="px-6 py-4 text-left text-sm font-bold text-slate-900 dark:text-white border-r border-slate-300 dark:border-slate-600 min-w-80">
                    Action / Permission
                  </th>
                  <th className="px-4 py-4 text-center text-sm font-bold text-slate-900 dark:text-white border-r border-slate-300 dark:border-slate-600 min-w-24">
                    Admin
                  </th>
                  <th className="px-4 py-4 text-center text-sm font-bold text-slate-900 dark:text-white border-r border-slate-300 dark:border-slate-600 min-w-24">
                    Warden
                  </th>
                  <th className="px-4 py-4 text-center text-sm font-bold text-slate-900 dark:text-white border-r border-slate-300 dark:border-slate-600 min-w-24">
                    Caretaker
                  </th>
                  <th className="px-4 py-4 text-center text-sm font-bold text-slate-900 dark:text-white border-r border-slate-300 dark:border-slate-600 min-w-24">
                    Students-NITC
                  </th>
                  <th className="px-4 py-4 text-center text-sm font-bold text-slate-900 dark:text-white border-r border-slate-300 dark:border-slate-600 min-w-24">
                    Non-NITC
                  </th>
                  <th className="px-4 py-4 text-center text-sm font-bold text-slate-900 dark:text-white min-w-32">
                    Centres/Concerned Faculties
                  </th>
                </tr>
              </thead>
              <tbody>
                {PERMISSIONS.map((permission, idx) => (
                  <motion.tr
                    key={idx}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: idx * 0.05 }}
                    className={`border-b border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors ${
                      idx % 2 === 0 ? 'bg-white dark:bg-slate-900' : 'bg-slate-50 dark:bg-slate-800/50'
                    }`}
                  >
                    <td className="px-6 py-4 text-sm font-medium text-slate-900 dark:text-white border-r border-slate-200 dark:border-slate-700">
                      {permission.action}
                    </td>
                    <td className="px-4 py-0 text-center border-r border-slate-200 dark:border-slate-700">
                      <PermissionCell allowed={permission.admin} />
                    </td>
                    <td className="px-4 py-0 text-center border-r border-slate-200 dark:border-slate-700">
                      <PermissionCell allowed={permission.warden} />
                    </td>
                    <td className="px-4 py-0 text-center border-r border-slate-200 dark:border-slate-700">
                      <PermissionCell allowed={permission.caretaker} />
                    </td>
                    <td className="px-4 py-0 text-center border-r border-slate-200 dark:border-slate-700">
                      <PermissionCell allowed={permission.studentsNITC} />
                    </td>
                    <td className="px-4 py-0 text-center border-r border-slate-200 dark:border-slate-700">
                      <PermissionCell allowed={permission.nonNITC} />
                    </td>
                    <td className="px-4 py-0 text-center">
                      <PermissionCell allowed={permission.centresFaculties} />
                    </td>
                  </motion.tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card className="bg-gradient-to-r from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 border-l-4 border-l-amber-500">
        <CardContent className="p-6">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4 flex items-center gap-2">
            <Icons.AlertCircle className="w-5 h-5 text-amber-600" />
            Key Authorization Policies
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
            <div>
              <h4 className="font-medium text-slate-900 dark:text-white mb-3">Admin-Only Policies</h4>
              <ul className="space-y-2 text-slate-700 dark:text-slate-300">
                <li className="flex items-start gap-2">
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold mt-1">•</span>
                  CanManageHostelPolicies
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold mt-1">•</span>
                  CanManageHostels
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold mt-1">•</span>
                  CanToggleGuestBooking
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold mt-1">•</span>
                  CanViewAllBookings
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold mt-1">•</span>
                  CanManageUsers
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-emerald-600 dark:text-emerald-400 font-bold mt-1">•</span>
                  CanBulkBook
                </li>
              </ul>
            </div>
            <div>
              <h4 className="font-medium text-slate-900 dark:text-white mb-3">Role-Based Operational Policies</h4>
              <ul className="space-y-2 text-slate-700 dark:text-slate-300">
                <li className="flex items-start gap-2">
                  <span className="text-blue-600 dark:text-blue-400 font-bold mt-1">•</span>
                  <span><span className="font-medium">CanApproveBookings</span> - Admin & Warden only</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-blue-600 dark:text-blue-400 font-bold mt-1">•</span>
                  <span><span className="font-medium">CanModifyBookings</span> - Admin & Warden only</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-blue-600 dark:text-blue-400 font-bold mt-1">•</span>
                  <span><span className="font-medium">CanViewHostelBookings</span> - All operational staff</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-blue-600 dark:text-blue-400 font-bold mt-1">•</span>
                  <span><span className="font-medium">CanAssignRooms</span> - Admin, Warden, Caretaker</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-blue-600 dark:text-blue-400 font-bold mt-1">•</span>
                  <span><span className="font-medium">CanManageCheckInOut</span> - All operational staff</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-blue-600 dark:text-blue-400 font-bold mt-1">•</span>
                  <span><span className="font-medium">CanGenerateReports</span> - All operational staff</span>
                </li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>
    </motion.div>
  );
};

export default ApprovalConfigPage;
