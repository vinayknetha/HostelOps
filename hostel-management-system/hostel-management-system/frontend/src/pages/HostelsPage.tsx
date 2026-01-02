import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Card, CardContent, Button, PageHeader, Spinner, Badge, Icons
} from '../components/ui';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

interface Hostel {
  hostelid: string;
  hostelcode: string;
  hostelname: string;
  hosteltype: string;
  description: string;
  address: string;
  totalrooms: number;
  totalbeds: number;
  contactphone: string;
  contactemail: string;
  isactive: boolean;
}

const mockHostels: Hostel[] = [
  { hostelid: '1', hostelcode: 'A-HOSTEL', hostelname: 'A Hostel', hosteltype: 'Boys', description: 'Constructed in 1960s with additional wing added in 2004. Triple sharing accommodation with 15 CCTV cameras and WiFi.', address: 'NIT Campus, Kozhikode', totalrooms: 155, totalbeds: 465, contactphone: '0495-2286200', contactemail: 'warden_ahostel@nitc.ac.in', isactive: true },
  { hostelid: '2', hostelcode: 'B-HOSTEL', hostelname: 'B Hostel', hosteltype: 'Boys', description: 'Undergraduate boys hostel with single/double occupancy rooms.', address: 'NIT Campus, Kozhikode', totalrooms: 200, totalbeds: 400, contactphone: '0495-2286201', contactemail: 'warden_bhostel@nitc.ac.in', isactive: true },
  { hostelid: '3', hostelcode: 'C-HOSTEL', hostelname: 'C Hostel', hosteltype: 'Boys', description: 'Undergraduate boys hostel with essential facilities.', address: 'NIT Campus, Kozhikode', totalrooms: 180, totalbeds: 360, contactphone: '0495-2286202', contactemail: 'warden_chostel@nitc.ac.in', isactive: true },
  { hostelid: '4', hostelcode: 'D-HOSTEL', hostelname: 'D Hostel', hosteltype: 'Boys', description: 'Triple/quadruple occupancy rooms for undergraduate students.', address: 'NIT Campus, Kozhikode', totalrooms: 150, totalbeds: 600, contactphone: '0495-2286203', contactemail: 'warden_dhostel@nitc.ac.in', isactive: true },
  { hostelid: '5', hostelcode: 'E-HOSTEL', hostelname: 'E Hostel', hosteltype: 'Boys', description: 'Triple/quadruple occupancy with recreational facilities.', address: 'NIT Campus, Kozhikode', totalrooms: 160, totalbeds: 640, contactphone: '0495-2286204', contactemail: 'warden_ehostel@nitc.ac.in', isactive: true },
  { hostelid: '6', hostelcode: 'PG-I', hostelname: 'PG Hostel I', hosteltype: 'Boys', description: 'Postgraduate hostel with single/double rooms and research environment.', address: 'NIT Campus, Kozhikode', totalrooms: 200, totalbeds: 300, contactphone: '0495-2286205', contactemail: 'warden_pghostel1@nitc.ac.in', isactive: true },
  { hostelid: '7', hostelcode: 'PG-II', hostelname: 'PG Hostel II', hosteltype: 'Boys', description: 'Modern PG hostel for postgraduate and research scholars.', address: 'NIT Campus, Kozhikode', totalrooms: 180, totalbeds: 270, contactphone: '0495-2286206', contactemail: 'warden_pghostel2@nitc.ac.in', isactive: true },
  { hostelid: '8', hostelcode: 'MBH-1', hostelname: 'Mega Boys Hostel 1 (MBH 1)', hosteltype: 'Boys', description: 'Constructed in 2013 with 6 clusters and 3 elevators. Single occupancy with 481 rooms.', address: 'NIT Campus, Kozhikode', totalrooms: 481, totalbeds: 481, contactphone: '0495-2286207', contactemail: 'warden_mbh1@nitc.ac.in', isactive: true },
  { hostelid: '9', hostelcode: 'MBH-2', hostelname: 'Mega Boys Hostel 2 (MBH 2)', hosteltype: 'Boys', description: 'Part of Mega Hostel complex with outdoor gym, synthetic courts, and sports complex.', address: 'NIT Campus, Kozhikode', totalrooms: 480, totalbeds: 480, contactphone: '0495-2286208', contactemail: 'warden_mbh2@nitc.ac.in', isactive: true },
  { hostelid: '10', hostelcode: 'GHL', hostelname: 'Guest Hostel (GHL)', hosteltype: 'Boys', description: 'Temporary accommodation for male guests and visitors.', address: 'NIT Campus, Kozhikode', totalrooms: 50, totalbeds: 100, contactphone: '0495-2286209', contactemail: 'warden_ghl@nitc.ac.in', isactive: true },
  { hostelid: '11', hostelcode: 'RSH', hostelname: 'Research Scholars Hostel', hosteltype: 'Boys', description: 'Single occupancy for PhD scholars with 24/7 facilities.', address: 'NIT Campus, Kozhikode', totalrooms: 100, totalbeds: 100, contactphone: '0495-2286210', contactemail: 'warden_rsh@nitc.ac.in', isactive: true },
  { hostelid: '12', hostelcode: 'LH', hostelname: 'Ladies Hostel', hosteltype: 'Girls', description: 'Founded June 10, 1983 with 4 blocks. Features fitness centre, counseling, library, and 7 guest rooms.', address: 'NIT Campus, Kozhikode', totalrooms: 200, totalbeds: 500, contactphone: '0495-2286220', contactemail: 'wardenlh@nitc.ac.in', isactive: true },
  { hostelid: '13', hostelcode: 'GH', hostelname: 'Girls Hostel', hosteltype: 'Girls', description: 'Modern accommodation with gym, library, indoor sports, and night canteen.', address: 'NIT Campus, Kozhikode', totalrooms: 200, totalbeds: 600, contactphone: '0495-2286221', contactemail: 'warden_gh@nitc.ac.in', isactive: true },
  { hostelid: '14', hostelcode: 'MHL', hostelname: 'Mega Hostel Ladies (MHL)', hosteltype: 'Girls', description: 'State-of-the-art girls hostel with single/double rooms and elevators.', address: 'NIT Campus, Kozhikode', totalrooms: 450, totalbeds: 900, contactphone: '0495-2286222', contactemail: 'warden_mhl@nitc.ac.in', isactive: true },
  { hostelid: '15', hostelcode: 'ATITHI', hostelname: 'Guest House Atithi', hosteltype: 'Guest', description: '18 guest rooms in West Campus. Features AC, WiFi, conference hall (50), dining hall (64). For Institute guests, alumni, parents.', address: 'West Campus, NIT Calicut, Kozhikode', totalrooms: 18, totalbeds: 36, contactphone: '0495-2286177', contactemail: 'guesthouse@nitc.ac.in', isactive: true },
];

const HostelsPage: React.FC = () => {
  const [hostels, setHostels] = useState<Hostel[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [selectedHostel, setSelectedHostel] = useState<Hostel | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  useEffect(() => {
    loadHostels();
  }, []);

  const loadHostels = async () => {
    setIsLoading(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 500));
      setHostels(mockHostels);
    } catch (error) {
      console.error('Failed to load hostels:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const filteredHostels = hostels.filter(hostel => {
    const matchesSearch = hostel.hostelname.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         hostel.hostelcode.toLowerCase().includes(searchTerm.toLowerCase()) ||
                         hostel.description.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesType = filterType === 'all' || hostel.hosteltype === filterType;
    return matchesSearch && matchesType;
  });

  const getTypeColor = (type: string) => {
    switch (type) {
      case 'Boys': return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400';
      case 'Girls': return 'bg-pink-100 text-pink-800 dark:bg-pink-900/30 dark:text-pink-400';
      case 'Guest': return 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400';
      default: return 'bg-neutral-100 text-neutral-800 dark:bg-neutral-900/30 dark:text-neutral-400';
    }
  };

  const getTypeIcon = (type: string) => {
    switch (type) {
      case 'Boys': return <Icons.User className="w-5 h-5" />;
      case 'Girls': return <Icons.User className="w-5 h-5" />;
      case 'Guest': return <Icons.Home className="w-5 h-5" />;
      default: return <Icons.Building className="w-5 h-5" />;
    }
  };

  const totalBeds = filteredHostels.reduce((sum, h) => sum + h.totalbeds, 0);
  const totalRooms = filteredHostels.reduce((sum, h) => sum + h.totalrooms, 0);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-6">
      <PageHeader
        title="Hostels"
        description="Manage all hostels and their facilities"
        actions={
          <Button variant="primary" leftIcon={<Icons.Plus className="w-4 h-4" />}>
            Add Hostel
          </Button>
        }
      />

      <motion.div variants={itemVariants} className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-blue-50 to-indigo-50 dark:from-blue-900/20 dark:to-indigo-900/20 border-blue-200 dark:border-blue-800">
          <CardContent className="py-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-100 dark:bg-blue-900/50 rounded-lg flex items-center justify-center">
                <Icons.Building className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-blue-700 dark:text-blue-400">{filteredHostels.length}</p>
                <p className="text-sm text-blue-600 dark:text-blue-500">Total Hostels</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-green-50 to-emerald-50 dark:from-green-900/20 dark:to-emerald-900/20 border-green-200 dark:border-green-800">
          <CardContent className="py-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-green-100 dark:bg-green-900/50 rounded-lg flex items-center justify-center">
                <Icons.DoorOpen className="w-5 h-5 text-green-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-green-700 dark:text-green-400">{totalRooms.toLocaleString()}</p>
                <p className="text-sm text-green-600 dark:text-green-500">Total Rooms</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-purple-50 to-violet-50 dark:from-purple-900/20 dark:to-violet-900/20 border-purple-200 dark:border-purple-800">
          <CardContent className="py-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-purple-100 dark:bg-purple-900/50 rounded-lg flex items-center justify-center">
                <Icons.Bed className="w-5 h-5 text-purple-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-purple-700 dark:text-purple-400">{totalBeds.toLocaleString()}</p>
                <p className="text-sm text-purple-600 dark:text-purple-500">Total Beds</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="bg-gradient-to-br from-amber-50 to-orange-50 dark:from-amber-900/20 dark:to-orange-900/20 border-amber-200 dark:border-amber-800">
          <CardContent className="py-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-amber-100 dark:bg-amber-900/50 rounded-lg flex items-center justify-center">
                <Icons.Users className="w-5 h-5 text-amber-600" />
              </div>
              <div>
                <p className="text-2xl font-bold text-amber-700 dark:text-amber-400">~6,800</p>
                <p className="text-sm text-amber-600 dark:text-amber-500">Student Capacity</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      <motion.div variants={itemVariants}>
        <Card>
          <CardContent className="p-4">
            <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
              <div className="flex-1 w-full md:w-auto">
                <div className="relative">
                  <Icons.Search className="absolute left-3 top-1/2 transform -translate-y-1/2 w-5 h-5 text-neutral-400" />
                  <input
                    type="text"
                    placeholder="Search hostels..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  />
                </div>
              </div>
              
              <div className="flex items-center gap-3">
                <select
                  value={filterType}
                  onChange={(e) => setFilterType(e.target.value)}
                  className="px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500"
                >
                  <option value="all">All Types</option>
                  <option value="Boys">Boys Hostels</option>
                  <option value="Girls">Girls Hostels</option>
                  <option value="Guest">Guest House</option>
                </select>

                <div className="flex rounded-xl border border-neutral-300 dark:border-neutral-600 overflow-hidden">
                  <button
                    onClick={() => setViewMode('grid')}
                    className={`p-2.5 ${viewMode === 'grid' ? 'bg-primary-500 text-white' : 'bg-white dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400'}`}
                  >
                    <Icons.Grid className="w-5 h-5" />
                  </button>
                  <button
                    onClick={() => setViewMode('list')}
                    className={`p-2.5 ${viewMode === 'list' ? 'bg-primary-500 text-white' : 'bg-white dark:bg-neutral-800 text-neutral-600 dark:text-neutral-400'}`}
                  >
                    <Icons.List className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      {viewMode === 'grid' ? (
        <motion.div variants={itemVariants} className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredHostels.map((hostel) => (
            <motion.div
              key={hostel.hostelid}
              whileHover={{ y: -4 }}
              transition={{ duration: 0.2 }}
            >
              <Card className="h-full hover:shadow-lg transition-shadow cursor-pointer" onClick={() => setSelectedHostel(hostel)}>
                <CardContent className="p-6">
                  <div className="flex items-start justify-between mb-4">
                    <div className="flex items-center gap-3">
                      <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${getTypeColor(hostel.hosteltype)}`}>
                        {getTypeIcon(hostel.hosteltype)}
                      </div>
                      <div>
                        <h3 className="font-semibold text-neutral-900 dark:text-white">{hostel.hostelname}</h3>
                        <p className="text-sm text-neutral-500">{hostel.hostelcode}</p>
                      </div>
                    </div>
                    <Badge variant={hostel.isactive ? 'success' : 'error'}>
                      {hostel.isactive ? 'Active' : 'Inactive'}
                    </Badge>
                  </div>

                  <p className="text-sm text-neutral-600 dark:text-neutral-400 mb-4 line-clamp-2">
                    {hostel.description}
                  </p>

                  <div className="grid grid-cols-2 gap-4 mb-4">
                    <div className="flex items-center gap-2 text-sm">
                      <Icons.DoorOpen className="w-4 h-4 text-neutral-400" />
                      <span className="text-neutral-600 dark:text-neutral-400">{hostel.totalrooms} Rooms</span>
                    </div>
                    <div className="flex items-center gap-2 text-sm">
                      <Icons.Bed className="w-4 h-4 text-neutral-400" />
                      <span className="text-neutral-600 dark:text-neutral-400">{hostel.totalbeds} Beds</span>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-neutral-200 dark:border-neutral-700">
                    <div className="flex items-center gap-2 text-sm text-neutral-500">
                      <Icons.Phone className="w-4 h-4" />
                      <span>{hostel.contactphone}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </motion.div>
      ) : (
        <motion.div variants={itemVariants}>
          <Card>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-neutral-50 dark:bg-neutral-800">
                  <tr>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-neutral-500 uppercase tracking-wider">Hostel</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-neutral-500 uppercase tracking-wider">Type</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-neutral-500 uppercase tracking-wider">Rooms</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-neutral-500 uppercase tracking-wider">Beds</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-neutral-500 uppercase tracking-wider">Contact</th>
                    <th className="px-6 py-4 text-left text-xs font-semibold text-neutral-500 uppercase tracking-wider">Status</th>
                    <th className="px-6 py-4 text-right text-xs font-semibold text-neutral-500 uppercase tracking-wider">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200 dark:divide-neutral-700">
                  {filteredHostels.map((hostel) => (
                    <tr key={hostel.hostelid} className="hover:bg-neutral-50 dark:hover:bg-neutral-800/50">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${getTypeColor(hostel.hosteltype)}`}>
                            {getTypeIcon(hostel.hosteltype)}
                          </div>
                          <div>
                            <p className="font-medium text-neutral-900 dark:text-white">{hostel.hostelname}</p>
                            <p className="text-sm text-neutral-500">{hostel.hostelcode}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${getTypeColor(hostel.hosteltype)}`}>
                          {hostel.hosteltype}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-neutral-600 dark:text-neutral-400">{hostel.totalrooms}</td>
                      <td className="px-6 py-4 text-neutral-600 dark:text-neutral-400">{hostel.totalbeds}</td>
                      <td className="px-6 py-4">
                        <div className="text-sm">
                          <p className="text-neutral-900 dark:text-white">{hostel.contactphone}</p>
                          <p className="text-neutral-500 truncate max-w-[200px]">{hostel.contactemail}</p>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant={hostel.isactive ? 'success' : 'error'}>
                          {hostel.isactive ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Button variant="ghost" size="sm" onClick={() => setSelectedHostel(hostel)}>
                          <Icons.Eye className="w-4 h-4" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </motion.div>
      )}

      <AnimatePresence>
        {selectedHostel && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
            onClick={() => setSelectedHostel(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white dark:bg-neutral-900 rounded-2xl shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="p-6 border-b border-neutral-200 dark:border-neutral-700">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className={`w-14 h-14 rounded-xl flex items-center justify-center ${getTypeColor(selectedHostel.hosteltype)}`}>
                      {getTypeIcon(selectedHostel.hosteltype)}
                    </div>
                    <div>
                      <h2 className="text-xl font-bold text-neutral-900 dark:text-white">{selectedHostel.hostelname}</h2>
                      <p className="text-neutral-500">{selectedHostel.hostelcode}</p>
                    </div>
                  </div>
                  <button onClick={() => setSelectedHostel(null)} className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg">
                    <Icons.X className="w-5 h-5 text-neutral-500" />
                  </button>
                </div>
              </div>

              <div className="p-6 space-y-6">
                <div>
                  <h3 className="text-sm font-semibold text-neutral-500 uppercase tracking-wider mb-2">Description</h3>
                  <p className="text-neutral-700 dark:text-neutral-300">{selectedHostel.description}</p>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="p-4 bg-neutral-50 dark:bg-neutral-800 rounded-xl">
                    <div className="flex items-center gap-2 mb-1">
                      <Icons.DoorOpen className="w-4 h-4 text-primary-500" />
                      <span className="text-sm text-neutral-500">Total Rooms</span>
                    </div>
                    <p className="text-2xl font-bold text-neutral-900 dark:text-white">{selectedHostel.totalrooms}</p>
                  </div>
                  <div className="p-4 bg-neutral-50 dark:bg-neutral-800 rounded-xl">
                    <div className="flex items-center gap-2 mb-1">
                      <Icons.Bed className="w-4 h-4 text-primary-500" />
                      <span className="text-sm text-neutral-500">Total Beds</span>
                    </div>
                    <p className="text-2xl font-bold text-neutral-900 dark:text-white">{selectedHostel.totalbeds}</p>
                  </div>
                </div>

                <div>
                  <h3 className="text-sm font-semibold text-neutral-500 uppercase tracking-wider mb-3">Contact Information</h3>
                  <div className="space-y-3">
                    <div className="flex items-center gap-3">
                      <Icons.Phone className="w-5 h-5 text-neutral-400" />
                      <span className="text-neutral-700 dark:text-neutral-300">{selectedHostel.contactphone}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Icons.Mail className="w-5 h-5 text-neutral-400" />
                      <span className="text-neutral-700 dark:text-neutral-300">{selectedHostel.contactemail}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Icons.MapPin className="w-5 h-5 text-neutral-400" />
                      <span className="text-neutral-700 dark:text-neutral-300">{selectedHostel.address}</span>
                    </div>
                  </div>
                </div>

                <div className="flex gap-3 pt-4 border-t border-neutral-200 dark:border-neutral-700">
                  <Button variant="primary" className="flex-1">
                    <Icons.Eye className="w-4 h-4 mr-2" />
                    View Rooms
                  </Button>
                  <Button variant="outline" className="flex-1">
                    <Icons.Edit className="w-4 h-4 mr-2" />
                    Edit Details
                  </Button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
};

export default HostelsPage;
