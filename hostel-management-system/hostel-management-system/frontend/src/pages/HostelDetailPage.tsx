import React, { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  Card, CardContent, Button, Spinner, Badge, Icons
} from '../components/ui';
import type { HostelDetails, HostelFloor, HostelBuilding, HostelContact, HostelAmenity, HostelNotice, HostelPolicy } from '../types/hostel';
import { authFetch } from '../utils/authFetch';

// Build contacts list from API hostel response (warden, caretaker, convener, wardens array)
const buildContactsList = (h: any): HostelContact[] => {
  const contacts: HostelContact[] = [];
  const seen = new Set<string>();

  // Add wardens from junction table first (more complete data)
  if (h.wardens && Array.isArray(h.wardens)) {
    h.wardens.forEach((w: any) => {
      if (w.id && !seen.has(w.id)) {
        seen.add(w.id);
        contacts.push({
          id: w.id, name: w.fullName || '', type: w.role || 'Warden',
          phone: w.phone || '', email: w.email || '', isPrimary: w.isPrimary || false,
          designation: w.designation || '', photoUrl: w.profileImageUrl || '',
        });
      }
    });
  }

  // Add primary warden if not already in list
  if (h.warden && h.warden.id && !seen.has(h.warden.id)) {
    seen.add(h.warden.id);
    contacts.push({
      id: h.warden.id, name: h.warden.fullName || '', type: 'Warden',
      phone: h.warden.phone || '', email: h.warden.email || '', isPrimary: true,
      designation: h.warden.designation || '', photoUrl: h.warden.profileImageUrl || '',
    });
  }

  // Add caretaker
  if (h.caretaker && h.caretaker.id && !seen.has(h.caretaker.id)) {
    seen.add(h.caretaker.id);
    contacts.push({
      id: h.caretaker.id, name: h.caretaker.fullName || '', type: 'Caretaker',
      phone: h.caretaker.phone || '', email: h.caretaker.email || '', isPrimary: false,
      designation: h.caretaker.designation || '', photoUrl: h.caretaker.profileImageUrl || '',
    });
  }

  // Add convener
  if (h.convener && h.convener.id && !seen.has(h.convener.id)) {
    seen.add(h.convener.id);
    contacts.push({
      id: h.convener.id, name: h.convener.fullName || '', type: 'Convener',
      phone: h.convener.phone || '', email: h.convener.email || '', isPrimary: false,
      designation: h.convener.designation || '', photoUrl: h.convener.profileImageUrl || '',
    });
  }

  // Fallback: if no contacts from users, use hostel contact fields
  if (contacts.length === 0 && (h.contactEmail || h.contactemail)) {
    contacts.push({
      id: '1', name: 'Hostel Office', type: 'Office',
      phone: h.contactPhone || h.contactphone || '', email: h.contactEmail || h.contactemail || '',
      isPrimary: true,
    });
  }

  return contacts;
};

// Map hostel names to their messes (from NITC Mess Facilities document)
const hostelMessMap: Record<string, string[]> = {
  'a hostel': ['A Mess'],
  'b hostel': ['B Mess'],
  'c hostel': ['C Mess'],
  'd hostel': ['D Mess'],
  'e hostel': ['E Mess'],
  'f hostel': ['F Mess'],
  'g hostel': ['G Mess'],
  'pg hostel ii': ['PG2 Mess'],
  'pg hostel i': ['PG2 Mess'],
  'mega boys hostel 1': ['MBH1 Mess 1', 'MBH1 Mess 2'],
  'mega boys hostel 2': ['MBH2 Mess 1', 'MBH2 Mess 2'],
  'ladies hostel': ['LH1 Mess'],
  'mega hostel ladies': ['MLH1 Mess', 'MLH2 Mess'],
  'girls hostel': ['MLH1 Mess'],
  'mba hostel': ['MBA Mess'],
};

const getHostelMesses = (hostelName: string): string[] => {
  if (!hostelName) return [];
  const lower = hostelName.toLowerCase();
  for (const [key, messes] of Object.entries(hostelMessMap)) {
    if (lower.includes(key)) return messes;
  }
  return [];
};

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

const HostelDetailPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [hostel, setHostel] = useState<HostelDetails | null>(null);

  useEffect(() => {
    if (id) {
      loadHostel();
    }
  }, [id]);

  const loadHostel = async () => {
    if (!id) return;
    setIsLoading(true);
    try {
      // Fetch hostel, buildings, floors data in parallel
      const [hostelResponse, floorsResponse, buildingsResponse, noticesResponse, amenitiesResponse, policiesResponse] = await Promise.all([
        authFetch(`/api/v1/hostels/${id}`),
        authFetch(`/api/v1/hostels/${id}/floors`),
        authFetch(`/api/v1/hostels/${id}/buildings-with-floors`),
        authFetch(`/api/v1/hostels/${id}/notices`),
        authFetch(`/api/v1/amenities/hostel/${id}`),
        authFetch(`/api/v1/hostels/${id}/policies`),
      ]);
      
      if (hostelResponse.ok) {
        const jsonData = await hostelResponse.json();
        const h = jsonData?.data || jsonData;
        
        // Get floors data
        let floorsCount = 0;
        let floorsArr: HostelFloor[] = [];
        if (floorsResponse.ok) {
          const floorsJson = await floorsResponse.json();
          const floorsData = Array.isArray(floorsJson) ? floorsJson : (floorsJson?.data || []);
          floorsCount = floorsData.length;
          floorsArr = floorsData.map((f: any) => ({
            id: f.id,
            hostelId: f.hostelId,
            floorNumber: f.floorNumber,
            floorName: f.floorName,
            displayOrder: f.displayOrder ?? 0,
            isActive: f.isActive ?? true,
          }));
        }

        // Get buildings data
        let buildingsArr: HostelBuilding[] = [];
        if (buildingsResponse.ok) {
          const buildingsJson = await buildingsResponse.json();
          const buildingsData = Array.isArray(buildingsJson) ? buildingsJson : (buildingsJson?.data || []);
          buildingsArr = buildingsData.map((b: any) => ({
            id: b.id, hostelId: b.hostelId, buildingName: b.buildingName,
            buildingCode: b.buildingCode, description: b.description,
            buildingType: b.buildingType, yearEstablished: b.yearEstablished,
            totalRooms: Number(b.totalRooms || b.totalrooms) || 0, totalBeds: Number(b.totalBeds || b.totalbeds) || 0,
            floorCount: b.floorCount || 0, displayOrder: b.displayOrder ?? 0,
            isActive: b.isActive ?? true,
            floors: (b.floors || []).map((f: any) => ({
              id: f.id, buildingId: f.buildingId, floorNumber: f.floorNumber,
              floorName: f.floorName, roomCount: Number(f.roomCount) || 0, bedCount: Number(f.bedCount) || 0,
              displayOrder: f.displayOrder ?? 0, isActive: f.isActive ?? true,
            })),
          }));
        }

        const mappedHostel: HostelDetails = {
          hostelId: h.id || h.hostelid || h.hostelId,
          hostelCode: h.code || h.hostelcode || h.hostelCode || h.name?.replace(/\s+/g, '-').toUpperCase(),
          hostelName: h.name || h.hostelname || h.hostelName,
          buildingName: h.buildingname || h.buildingName || h.name || h.hostelname,
          gender: h.type || h.hosteltype || h.hostelType || 'Boys',
          shortDescription: h.description?.substring(0, 100) || 'Hostel accommodation',
          fullDescription: h.description || 'Hostel accommodation with modern facilities.',
          studentTypes: ['UG', 'PG'],
          heroImage: h.imageUrl || h.imageurl || '',
          isActive: h.isActive ?? h.isactive ?? true,
          isFeatured: false,
          buildingType: 'RCC Concrete',
          numberOfFloors: floorsCount,
          yearEstablished: 1965,
          address: h.address || 'NIT Campus, Kozhikode - 673601',
          totalRooms: Number(h.totalRooms || h.totalrooms) || 0,
          totalBeds: Number(h.totalBeds || h.totalbeds) || 0,
          singleRooms: 0,
          doubleRooms: 0,
          tripleRooms: 0,
          buildings: buildingsArr,
          buildingCount: h.buildingCount || buildingsArr.length,
          floors: floorsArr,
          contacts: buildContactsList(h),
          amenities: [],
          gallery: [],
          notices: [],
          policies: [],
          messes: getHostelMesses(h.name || h.hostelname || h.hostelName),
        };

        // Fetch amenities
        if (amenitiesResponse.ok) {
          const amenitiesJson = await amenitiesResponse.json();
          const amenitiesData = amenitiesJson?.data || amenitiesJson || [];
          mappedHostel.amenities = (Array.isArray(amenitiesData) ? amenitiesData : []).map((cat: any) => ({
            category: cat.category,
            items: (cat.amenities || []).map((a: any) => a.name),
          }));
        }

        // Fetch notices
        if (noticesResponse.ok) {
          const noticesJson = await noticesResponse.json();
          const noticesData = noticesJson?.data || noticesJson || [];
          mappedHostel.notices = (Array.isArray(noticesData) ? noticesData : []).map((n: any) => ({
            id: n.id,
            title: n.title || '',
            content: n.content || '',
            type: n.type || 'General',
            isPinned: n.isPinned ?? false,
            publishDate: n.publishDate || new Date().toISOString().split('T')[0],
            expiryDate: n.expiryDate || undefined,
            imageUrl: n.imageUrl || undefined,
          }));
        }

        // Fetch policies
        if (policiesResponse.ok) {
          const policiesJson = await policiesResponse.json();
          const policiesData = policiesJson?.data || policiesJson || [];
          mappedHostel.policies = (Array.isArray(policiesData) ? policiesData : []).map((p: any) => ({
            id: p.id,
            title: p.title || '',
            content: p.content || '',
            type: p.type || 'General',
            isActive: p.isActive ?? true,
            effectiveDate: p.effectiveDate || new Date().toISOString().split('T')[0],
            expiryDate: p.expiryDate || undefined,
          }));
        }

        setHostel(mappedHostel);
      } else {
        navigate('/hostels');
      }
    } catch (error) {
      console.error('Failed to load hostel:', error);
      navigate('/hostels');
    } finally {
      setIsLoading(false);
    }
  };

  const tabs = [
    { id: 'overview', label: 'Overview', icon: <Icons.Home className="w-4 h-4" /> },
    { id: 'approvers', label: 'Approvers', icon: <Icons.CheckCircle className="w-4 h-4" /> },
    { id: 'buildings', label: 'Buildings & Floors', icon: <Icons.Building className="w-4 h-4" /> },
    { id: 'contacts', label: 'Contacts', icon: <Icons.Users className="w-4 h-4" /> },
    { id: 'amenities', label: 'Amenities', icon: <Icons.Star className="w-4 h-4" /> },
    { id: 'gallery', label: 'Gallery', icon: <Icons.Image className="w-4 h-4" /> },
    { id: 'notices', label: 'Notices', icon: <Icons.Bell className="w-4 h-4" /> },
    { id: 'policies', label: 'Policies', icon: <Icons.ScrollText className="w-4 h-4" /> },
  ];

  const getGenderColor = (gender: string) => {
    switch (gender) {
      case 'Boys': return 'from-blue-500 to-blue-700';
      case 'Girls': return 'from-pink-500 to-pink-700';
      case 'Guest': return 'from-purple-500 to-purple-700';
      default: return 'from-neutral-500 to-neutral-700';
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!hostel) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh]">
        <Icons.Building className="w-16 h-16 text-neutral-300 mb-4" />
        <h2 className="text-xl font-semibold text-neutral-900 dark:text-white mb-2">Hostel Not Found</h2>
        <p className="text-neutral-500 mb-4">The hostel you're looking for doesn't exist.</p>
        <Button variant="primary" onClick={() => navigate('/hostels')}>
          Back to Hostels
        </Button>
      </div>
    );
  }

  return (
    <motion.div variants={containerVariants} initial="hidden" animate="visible" className="space-y-6">
      {/* Breadcrumbs */}
      <motion.nav variants={itemVariants} className="flex items-center gap-2 text-sm">
        <Link to="/hostels" className="text-neutral-500 hover:text-primary-600 transition-colors flex items-center gap-1">
          <Icons.Building className="w-4 h-4" />
          Hostels
        </Link>
        <Icons.ChevronRight className="w-4 h-4 text-neutral-400" />
        <span className="text-neutral-900 dark:text-white font-medium">{hostel.hostelName}</span>
      </motion.nav>

      {/* Back Button and Header */}
      <motion.div variants={itemVariants} className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <button 
            onClick={() => navigate('/hostels')}
            className="p-2 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded-lg transition-colors"
          >
            <Icons.ArrowLeft className="w-5 h-5 text-neutral-600 dark:text-neutral-400" />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-neutral-900 dark:text-white">{hostel.hostelName}</h1>
            <p className="text-neutral-500">{hostel.hostelCode}</p>
          </div>
        </div>
      </motion.div>

      {/* Hero Banner */}
      <motion.div variants={itemVariants}>
        <div className={`h-48 ${!hostel.imageUrl ? `bg-gradient-to-br ${getGenderColor(hostel.gender)}` : ''} rounded-2xl relative overflow-hidden`}>
          {hostel.imageUrl && (
            <img 
              src={hostel.imageUrl} 
              alt={hostel.name}
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
          <div className="absolute bottom-6 left-6 right-6">
            <div className="flex items-center gap-2 mb-3">
              <span className="px-3 py-1 bg-white/20 backdrop-blur-sm rounded-full text-sm font-medium text-white">{hostel.gender}</span>
              <span className="px-3 py-1 bg-white/20 backdrop-blur-sm rounded-full text-sm font-medium text-white">{hostel.buildingType}</span>
              {hostel.yearEstablished && (
                <span className="px-3 py-1 bg-white/20 backdrop-blur-sm rounded-full text-sm font-medium text-white">Est. {hostel.yearEstablished}</span>
              )}
              <Badge variant={hostel.isActive ? 'success' : 'error'} className="ml-2">
                {hostel.isActive ? 'Active' : 'Inactive'}
              </Badge>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Building and Floors */}
      <motion.div variants={itemVariants} className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
        {(() => {
          const buildingList = hostel.buildings.length > 0 ? hostel.buildings : [
            {
              id: hostel.hostelId,
              buildingName: hostel.buildingName || hostel.hostelName,
              buildingCode: hostel.hostelCode,
              totalRooms: hostel.totalRooms,
              totalBeds: hostel.totalBeds,
              floorCount: hostel.numberOfFloors || hostel.floors.length || 1,
              displayOrder: 0,
              isActive: hostel.isActive,
              floors: hostel.floors,
            } as HostelBuilding,
          ];

          return buildingList.map((building) => {
            const floorCount = building.floors.length || building.floorCount || hostel.numberOfFloors || 1;

            const floors = building.floors.length > 0
              ? [...building.floors].sort((a, b) => (b.displayOrder ?? b.floorNumber) - (a.displayOrder ?? a.floorNumber))
              : Array.from({ length: floorCount }, (_, i) => ({
                  id: `${building.id}-floor-${i}`,
                  floorNumber: i,
                  floorName: i === 0 ? 'Ground Floor' : `Floor ${i}`,
                  roomCount: 0,
                  bedCount: 0,
                  displayOrder: i,
                  isActive: true,
                })).sort((a, b) => (b.displayOrder ?? b.floorNumber) - (a.displayOrder ?? a.floorNumber));

            return (
              <Card key={building.id} className="overflow-hidden">
                <CardContent className="p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-full bg-teal-100 dark:bg-teal-900/30 flex items-center justify-center">
                        <Icons.Building className="w-5 h-5 text-teal-600 dark:text-teal-400" />
                      </div>
                      <div>
                        <p className="text-lg font-semibold text-neutral-900 dark:text-white">{building.buildingName}</p>
                        <p className="text-sm text-neutral-500">{building.buildingCode || hostel.hostelCode}</p>
                      </div>
                    </div>
                  </div>

                  <div className="relative pl-4 space-y-2">
                    <div className="absolute left-1 top-0 bottom-0 w-1 rounded-full bg-neutral-200 dark:bg-neutral-700" />
                    {floors.map((floor) => {
                      const floorNumber = floor.floorNumber ?? 0;
                      const lowerName = (floor.floorName || '').toLowerCase();
                      const isGround = floorNumber === 0 || lowerName.includes('ground');
                      const floorTitle = floor.floorName || (isGround ? 'Ground Floor' : `Floor ${floorNumber}`);
                      const floorLevel = isGround ? 'Ground' : `Level ${floorNumber}`;

                      return (
                        <div
                          key={floor.id}
                          className="relative rounded-lg border border-neutral-200 dark:border-neutral-700 p-3 bg-white dark:bg-neutral-800 cursor-pointer hover:border-blue-400 hover:bg-blue-50/50 dark:hover:bg-blue-900/10 transition-colors group"
                          onClick={() => {
                            const params = new URLSearchParams({
                              hostelId: String(hostel.hostelId),
                              floorNumber: String(floorNumber),
                              buildingId: String(building.id),
                              hostelName: hostel.hostelName,
                              view: 'icons',
                            });
                            navigate(`/rooms?${params.toString()}`);
                          }}
                        >
                          <div className="absolute -left-3 top-6 w-5 h-5 rounded-full bg-white dark:bg-neutral-800 border-2 border-blue-500" />
                          <div className="flex items-center justify-between mb-1">
                          <div className="flex items-center gap-2">
                              <div className="w-7 h-7 rounded-full bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center">
                              <Icons.Layers className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                            </div>
                            <div>
                              <p className="text-sm font-semibold text-neutral-900 dark:text-white">{floorTitle}</p>
                              <p className="text-xs text-neutral-500">{floorLevel}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-2">
                            {(floor.roomCount ?? 0) > 0 && (
                              <span className="text-sm font-bold text-neutral-900 dark:text-white">{floor.roomCount} Rooms</span>
                            )}
                            {(floor.bedCount ?? 0) > 0 && (
                              <span className="text-xs text-neutral-500">{floor.bedCount} Beds</span>
                            )}
                            <Icons.ChevronRight className="w-4 h-4 text-neutral-400 opacity-0 group-hover:opacity-100 transition-opacity" />
                          </div>
                        </div>
                      </div>
                    );
                    })}
                  </div>

                  <div className="grid grid-cols-3 gap-3 mt-4 pt-3 border-t border-neutral-200 dark:border-neutral-700">
                    <div className="text-center">
                      <p className="text-lg font-bold text-neutral-900 dark:text-white">{floorCount}</p>
                      <p className="text-xs text-neutral-500">Floors</p>
                    </div>
                    <div className="text-center">
                      <p className="text-lg font-bold text-neutral-900 dark:text-white">{building.totalRooms}</p>
                      <p className="text-xs text-neutral-500">Rooms</p>
                    </div>
                    <div className="text-center">
                      <p className="text-lg font-bold text-neutral-900 dark:text-white">{building.totalBeds}</p>
                      <p className="text-xs text-neutral-500">Beds</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          });
        })()}
      </motion.div>

      {/* Tabs and Content */}
      <motion.div variants={itemVariants}>
        <Card>
          <div className="border-b border-neutral-200 dark:border-neutral-700">
            <div className="flex overflow-x-auto">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-2 px-5 py-4 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                    activeTab === tab.id
                      ? 'border-primary-500 text-primary-600 dark:text-primary-400 bg-primary-50 dark:bg-primary-900/20'
                      : 'border-transparent text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300 hover:bg-neutral-50 dark:hover:bg-neutral-800'
                  }`}
                >
                  {tab.icon}
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <CardContent className="p-6">
            {activeTab !== 'approvers' && (() => {
              const tabMapping: Record<string, string> = {
                overview: 'basic',
                buildings: 'buildings',
                contacts: 'contacts',
                amenities: 'amenities',
                gallery: 'gallery',
                notices: 'notices',
                policies: 'policies',
              };
              const editTab = tabMapping[activeTab];
              return editTab ? (
                <div className="flex justify-end mb-4">
                  <Button variant="outline" size="sm" onClick={() => navigate(`/hostels/${id}/edit?tab=${editTab}`)}>
                    <Icons.Edit className="w-4 h-4 mr-2" />
                    Edit
                  </Button>
                </div>
              ) : null;
            })()}
            {activeTab === 'overview' && <OverviewTab hostel={hostel} />}
            {activeTab === 'approvers' && <ApproversTab hostelId={hostel.hostelId} />}
            {activeTab === 'buildings' && <BuildingsAndFloorsTab hostelId={hostel.hostelId} hostelName={hostel.hostelName} />}
            {activeTab === 'contacts' && <ContactsTab contacts={hostel.contacts} messes={hostel.messes} />}
            {activeTab === 'amenities' && <AmenitiesTab amenities={hostel.amenities} />}
            {activeTab === 'gallery' && <GalleryTab hostelId={hostel.hostelId} heroImage={hostel.heroImage} hostelName={hostel.hostelName} />}
            {activeTab === 'notices' && <NoticesTab notices={hostel.notices} />}
            {activeTab === 'policies' && <PoliciesTab policies={hostel.policies || []} />}
          </CardContent>
        </Card>
      </motion.div>
    </motion.div>
  );
};

// Overview Tab
const OverviewTab: React.FC<{ hostel: HostelDetails }> = ({ hostel }) => (
  <div className="space-y-6">
    <div>
      <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-2">About</h3>
      <div 
        className="text-neutral-600 dark:text-neutral-400 prose prose-sm dark:prose-invert max-w-none
          [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:mt-4 [&_h2]:mb-2
          [&_h3]:text-base [&_h3]:font-semibold [&_h3]:mt-3 [&_h3]:mb-1
          [&_ul]:list-disc [&_ul]:pl-5 [&_ul]:my-2
          [&_ol]:list-decimal [&_ol]:pl-5 [&_ol]:my-2
          [&_li]:my-1
          [&_a]:text-primary-600 [&_a]:underline
          [&_p]:my-2"
        dangerouslySetInnerHTML={{ __html: hostel.fullDescription || '' }}
      />
    </div>

    <div className="grid md:grid-cols-2 gap-6">
      <div>
        <h4 className="text-sm font-semibold text-neutral-500 uppercase tracking-wider mb-3">Building Details</h4>
        <div className="space-y-2">
          <div className="flex justify-between py-2 border-b border-neutral-100 dark:border-neutral-800">
            <span className="text-neutral-500">Building Type</span>
            <span className="font-medium text-neutral-900 dark:text-white">{hostel.buildingType}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-neutral-100 dark:border-neutral-800">
            <span className="text-neutral-500">Year Established</span>
            <span className="font-medium text-neutral-900 dark:text-white">{hostel.yearEstablished || 'N/A'}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-neutral-100 dark:border-neutral-800">
            <span className="text-neutral-500">Number of Buildings</span>
            <span className="font-medium text-neutral-900 dark:text-white">{hostel.buildingCount}</span>
          </div>
        </div>
      </div>

      <div>
        <h4 className="text-sm font-semibold text-neutral-500 uppercase tracking-wider mb-3">Student Information</h4>
        <div className="space-y-2">
          <div className="flex justify-between py-2 border-b border-neutral-100 dark:border-neutral-800">
            <span className="text-neutral-500">Gender</span>
            <span className="font-medium text-neutral-900 dark:text-white">{hostel.gender}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-neutral-100 dark:border-neutral-800">
            <span className="text-neutral-500">Student Types</span>
            <span className="font-medium text-neutral-900 dark:text-white">{hostel.studentTypes?.join(', ') || 'N/A'}</span>
          </div>
          <div className="flex justify-between py-2 border-b border-neutral-100 dark:border-neutral-800">
            <span className="text-neutral-500">Status</span>
            <Badge variant={hostel.isActive ? 'success' : 'error'}>{hostel.isActive ? 'Active' : 'Inactive'}</Badge>
          </div>
        </div>
      </div>
    </div>

    <div>
      <h4 className="text-sm font-semibold text-neutral-500 uppercase tracking-wider mb-3">Address</h4>
      <div className="flex items-start gap-2 text-neutral-600 dark:text-neutral-400">
        <Icons.MapPin className="w-5 h-5 mt-0.5 flex-shrink-0" />
        <span>{hostel.address}</span>
      </div>
    </div>
  </div>
);

// Buildings & Floors Tab
const BuildingsAndFloorsTab: React.FC<{ hostelId?: string; hostelName?: string }> = ({ hostelId, hostelName }) => {
  const navigate = useNavigate();
  const [buildings, setBuildings] = useState<HostelBuilding[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  useEffect(() => {
    const fetchBuildings = async () => {
      if (!hostelId) { setIsLoading(false); return; }
      setIsLoading(true);
      try {
        const response = await authFetch(`/api/v1/hostels/${hostelId}/buildings-with-floors`);
        if (response.ok) {
          const jsonData = await response.json();
          const data = Array.isArray(jsonData) ? jsonData : (jsonData?.data || []);
          setBuildings(data);
          // Auto-expand if only 1 building
          if (data.length === 1) setExpandedId(data[0].id);
        }
      } catch (error) {
        console.error('Failed to fetch buildings:', error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchBuildings();
  }, [hostelId]);

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <div className="w-8 h-8 border-4 border-primary-500/30 border-t-primary-500 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (buildings.length === 0) {
    return (
      <div className="text-center py-12">
        <Icons.Building className="w-12 h-12 mx-auto text-neutral-300 dark:text-neutral-600 mb-4" />
        <p className="text-neutral-500">No buildings configured</p>
        <p className="text-sm text-neutral-400 mt-2">Add buildings from the edit page to see details here.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {buildings.map((building: any) => {
        const isExpanded = expandedId === building.id;
        const floors = building.floors || [];
        return (
          <div key={building.id} className="border border-neutral-200 dark:border-neutral-700 rounded-xl overflow-hidden">
            <button
              onClick={() => setExpandedId(isExpanded ? null : building.id)}
              className="w-full flex items-center gap-3 p-4 hover:bg-neutral-50 dark:hover:bg-neutral-800/50 transition-colors text-left"
            >
              <div className="w-10 h-10 rounded-lg bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center flex-shrink-0">
                <Icons.Building className="w-5 h-5 text-primary-700 dark:text-primary-400" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="font-semibold text-neutral-900 dark:text-white">{building.buildingName}</span>
                  <span className="px-2 py-0.5 text-xs font-medium bg-neutral-100 dark:bg-neutral-700 text-neutral-600 dark:text-neutral-400 rounded-full">{building.buildingCode}</span>
                </div>
                <div className="flex gap-3 mt-1 text-sm text-neutral-500">
                  <span>{floors.length} floor{floors.length !== 1 ? 's' : ''}</span>
                  {building.totalRooms > 0 && <span>{building.totalRooms} rooms</span>}
                  {building.totalBeds > 0 && <span>{building.totalBeds} beds</span>}
                </div>
                {building.roomTypeInfo && (
                  <p className="mt-1 text-xs text-neutral-400">{building.roomTypeInfo}</p>
                )}
              </div>
              <Icons.ChevronDown className={`w-5 h-5 text-neutral-400 transition-transform ${isExpanded ? 'rotate-180' : ''}`} />
            </button>
            {isExpanded && (
              <div className="border-t border-neutral-200 dark:border-neutral-700 p-4 bg-neutral-50/50 dark:bg-neutral-800/30">
                {floors.length === 0 ? (
                  <p className="text-sm text-neutral-400 text-center py-4">No floors configured for this building</p>
                ) : (
                  <div className="space-y-2">
                    {[...floors].sort((a: any, b: any) => b.floorNumber - a.floorNumber).map((floor: any) => (
                      <div
                        key={floor.id}
                        className="flex items-center gap-3 p-3 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-xl cursor-pointer hover:border-primary-400 hover:bg-primary-50/50 dark:hover:bg-primary-900/10 transition-colors group"
                        onClick={() => {
                          const params = new URLSearchParams({
                            hostelId: String(hostelId),
                            floorNumber: String(floor.floorNumber),
                            buildingId: String(building.id),
                            hostelName: hostelName || '',
                            view: 'icons',
                          });
                          navigate(`/rooms?${params.toString()}`);
                        }}
                      >
                        <div className="w-10 h-10 rounded-lg bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center flex-shrink-0">
                          <span className="text-sm font-bold text-primary-700 dark:text-primary-400">{floor.floorNumber}</span>
                        </div>
                        <div className="flex-1 min-w-0">
                          <span className="font-medium text-neutral-900 dark:text-white">{floor.floorName}</span>
                          {floor.roomCount > 0 && building.roomTypeInfo && (
                            <p className="text-xs text-neutral-400 mt-0.5">{building.roomTypeInfo}</p>
                          )}
                        </div>
                        {floor.roomCount > 0 && (
                          <span className="text-sm text-neutral-500 whitespace-nowrap">{floor.roomCount} rooms</span>
                        )}
                        <Icons.ChevronRight className="w-4 h-4 text-neutral-400 opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};

// Contacts Tab
const ContactsTab: React.FC<{ contacts: HostelContact[]; messes?: string[] }> = ({ contacts, messes }) => {
  return (
    <div className="space-y-8">
      {/* Contacts */}
      {(!contacts || contacts.length === 0) ? (
        <div className="text-center py-12">
          <Icons.Users className="w-12 h-12 mx-auto text-neutral-300 dark:text-neutral-600 mb-4" />
          <p className="text-neutral-500">No contact information available</p>
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {contacts.map((contact) => (
            <Card key={contact.id}>
              <CardContent className="p-4">
                <div className="flex items-start gap-3">
                  {contact.photoUrl ? (
                    <img
                      src={contact.photoUrl}
                      alt={contact.name}
                      className="w-14 h-14 rounded-full object-cover border-2 border-primary-200 dark:border-primary-800"
                    />
                  ) : (
                    <div className="w-14 h-14 rounded-full bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center flex-shrink-0">
                      <Icons.User className="w-7 h-7 text-primary-600" />
                    </div>
                  )}
                  <div className="flex-1">
                    <h4 className="font-semibold text-neutral-900 dark:text-white">{contact.name}</h4>
                    <p className="text-sm text-primary-600">{contact.type}{contact.designation ? ` - ${contact.designation}` : ''}</p>
                    {contact.phone && (
                      <div className="flex items-center gap-2 mt-2 text-sm text-neutral-600 dark:text-neutral-400">
                        <Icons.Phone className="w-4 h-4" />
                        <span>Mobile: {contact.phone}</span>
                      </div>
                    )}
                    {contact.landlinePhone && (
                      <div className="flex items-center gap-2 mt-1 text-sm text-neutral-600 dark:text-neutral-400">
                        <Icons.Phone className="w-4 h-4" />
                        <span>Landline: {contact.landlinePhone}</span>
                      </div>
                    )}
                    {contact.email && (
                      <div className="flex items-center gap-2 mt-1 text-sm text-neutral-600 dark:text-neutral-400">
                        <Icons.Mail className="w-4 h-4" />
                        {contact.email}
                      </div>
                    )}
                  </div>
                  {contact.isPrimary && (
                    <Badge variant="success">Primary</Badge>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Messes */}
      {messes && messes.length > 0 && (
        <div>
          <h4 className="text-sm font-semibold text-neutral-500 uppercase tracking-wider mb-3">Messes in this Hostel</h4>
          <div className="flex flex-wrap gap-2">
            {messes.map((mess) => (
              <span key={mess} className="inline-flex items-center gap-2 px-4 py-2 bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg text-sm font-medium text-amber-800 dark:text-amber-300">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth={2} viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1" /></svg>
                {mess}
              </span>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

// Amenities Tab
const AmenitiesTab: React.FC<{ amenities: HostelAmenity[] }> = ({ amenities }) => {
  if (!amenities || amenities.length === 0) {
    return (
      <div className="text-center py-12">
        <Icons.Star className="w-12 h-12 mx-auto text-neutral-300 dark:text-neutral-600 mb-4" />
        <p className="text-neutral-500">No amenities listed</p>
      </div>
    );
  }

  return (
    <div className="grid md:grid-cols-2 gap-6">
      {amenities.map((category, idx) => (
        <div key={idx}>
          <h4 className="text-sm font-semibold text-neutral-500 uppercase tracking-wider mb-3">{category.category}</h4>
          <div className="flex flex-wrap gap-2">
            {category.items.map((item, i) => (
              <span key={i} className="px-3 py-1.5 bg-neutral-100 dark:bg-neutral-800 rounded-full text-sm text-neutral-700 dark:text-neutral-300">
                {item}
              </span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

// Gallery Tab
const GalleryTab: React.FC<{ hostelId?: string; heroImage?: string; hostelName?: string }> = ({ hostelId, heroImage, hostelName }) => {
  const [images, setImages] = useState<{ id: string; caption: string; imageUrl: string }[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  useEffect(() => {
    const fetchGallery = async () => {
      if (!hostelId) {
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      try {
        const response = await authFetch(`/api/v1/hostels/${hostelId}/gallery`);
        if (response.ok) {
          const jsonData = await response.json();
          const data = Array.isArray(jsonData) ? jsonData : (jsonData?.data || []);
          if (data.length > 0) {
            setImages(data);
          } else if (heroImage) {
            setImages([{ id: 'hero', caption: hostelName || 'Hero Image', imageUrl: heroImage }]);
          }
        } else if (heroImage) {
          setImages([{ id: 'hero', caption: hostelName || 'Hero Image', imageUrl: heroImage }]);
        }
      } catch (error) {
        console.error('Failed to fetch gallery:', error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchGallery();
  }, [hostelId, heroImage, hostelName]);

  const openLightbox = (index: number) => setSelectedIndex(index);
  const closeLightbox = () => setSelectedIndex(null);
  const goToPrevious = () => setSelectedIndex(prev => prev !== null && prev > 0 ? prev - 1 : images.length - 1);
  const goToNext = () => setSelectedIndex(prev => prev !== null && prev < images.length - 1 ? prev + 1 : 0);

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (selectedIndex === null) return;
      if (e.key === 'ArrowLeft') goToPrevious();
      if (e.key === 'ArrowRight') goToNext();
      if (e.key === 'Escape') closeLightbox();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedIndex, images.length]);

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <div className="w-8 h-8 border-4 border-primary-500/30 border-t-primary-500 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (images.length === 0) {
    return (
      <div className="text-center py-12">
        <Icons.Image className="w-12 h-12 mx-auto text-neutral-300 dark:text-neutral-600 mb-4" />
        <p className="text-neutral-500">No gallery images available</p>
      </div>
    );
  }

  return (
    <>
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {images.map((image, index) => (
          <div
            key={image.id}
            className="relative rounded-xl overflow-hidden group aspect-video bg-neutral-100 dark:bg-neutral-800 cursor-pointer"
            onClick={() => openLightbox(index)}
          >
            <img
              src={image.imageUrl}
              alt={image.caption || 'Gallery image'}
              className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
              onError={(e) => { (e.target as HTMLImageElement).style.display = 'none'; (e.target as HTMLImageElement).nextElementSibling?.classList.remove('hidden'); }}
            />
            <div className="hidden absolute inset-0 flex flex-col items-center justify-center text-neutral-400 dark:text-neutral-500">
              <Icons.Image className="w-10 h-10 mb-2 opacity-50" />
              <span className="text-xs">{image.caption || 'Unavailable'}</span>
            </div>
            <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center">
              <Icons.ZoomIn className="w-8 h-8 text-white opacity-0 group-hover:opacity-100 transition-opacity" />
            </div>
          </div>
        ))}
      </div>

      {/* Lightbox Modal */}
      {selectedIndex !== null && (
        <div 
          className="fixed inset-0 z-50 bg-black/90 flex items-center justify-center"
          onClick={closeLightbox}
        >
          {/* Close button */}
          <button 
            className="absolute top-4 right-4 p-2 text-white/70 hover:text-white transition-colors z-10"
            onClick={closeLightbox}
          >
            <Icons.X className="w-8 h-8" />
          </button>

          {/* Previous button */}
          <button 
            className="absolute left-4 top-1/2 -translate-y-1/2 p-3 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors z-10"
            onClick={(e) => { e.stopPropagation(); goToPrevious(); }}
          >
            <Icons.ChevronLeft className="w-8 h-8" />
          </button>

          {/* Image */}
          <div className="max-w-[90vw] max-h-[85vh] relative" onClick={(e) => e.stopPropagation()}>
            <img
              src={images[selectedIndex].imageUrl}
              alt={images[selectedIndex].caption || 'Gallery image'}
              className="max-w-full max-h-[85vh] object-contain rounded-lg"
            />
            {images[selectedIndex].caption && (
              <p className="text-white text-center mt-4 text-lg">{images[selectedIndex].caption}</p>
            )}
          </div>

          {/* Next button */}
          <button 
            className="absolute right-4 top-1/2 -translate-y-1/2 p-3 bg-white/10 hover:bg-white/20 rounded-full text-white transition-colors z-10"
            onClick={(e) => { e.stopPropagation(); goToNext(); }}
          >
            <Icons.ChevronRight className="w-8 h-8" />
          </button>

          {/* Image counter */}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 text-white/70 text-sm">
            {selectedIndex + 1} / {images.length}
          </div>
        </div>
      )}
    </>
  );
};

// Notices Tab
const NoticesTab: React.FC<{ notices: HostelNotice[] }> = ({ notices }) => {
  const [pdfViewerUrl, setPdfViewerUrl] = useState<string | null>(null);

  if (!notices || notices.length === 0) {
    return (
      <div className="text-center py-12">
        <Icons.Bell className="w-12 h-12 mx-auto text-neutral-300 dark:text-neutral-600 mb-4" />
        <p className="text-neutral-500">No active notices</p>
      </div>
    );
  }

  return (
    <>
      <div className="space-y-4">
        {[...notices].sort((a, b) => new Date(b.publishDate).getTime() - new Date(a.publishDate).getTime()).map((notice) => (
          <Card key={notice.id}>
            <CardContent className="p-4">
              <div className="flex items-start gap-3">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${
                  notice.type === 'Urgent' ? 'bg-red-100 text-red-600' :
                  notice.type === 'Important' ? 'bg-amber-100 text-amber-600' :
                  'bg-blue-100 text-blue-600'
                }`}>
                  <Icons.Bell className="w-5 h-5" />
                </div>
                <div className="flex-1">
                  <div className="flex items-center gap-2">
                    <h4 className="font-semibold text-neutral-900 dark:text-white">{notice.title}</h4>
                    <span className="text-xs text-neutral-500">{notice.publishDate}</span>
                  </div>
                  <div className="text-sm text-neutral-600 dark:text-neutral-400 mt-1 prose prose-sm dark:prose-invert max-w-none [&_p]:my-1 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5" dangerouslySetInnerHTML={{ __html: notice.content || '' }} />
                </div>
                {notice.imageUrl && (
                  <div className="flex-shrink-0 ml-3">
                    {notice.imageUrl.startsWith('data:application/pdf') ? (
                      <div className="flex flex-col items-center gap-2 p-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 w-32">
                        <Icons.FileText className="w-12 h-12 text-red-500" />
                        <span className="text-xs font-semibold text-red-700 dark:text-red-400">PDF Attachment</span>
                        <div className="flex gap-2 mt-1">
                          <button onClick={() => setPdfViewerUrl(notice.imageUrl!)} className="p-2 rounded-lg bg-white dark:bg-neutral-800 border border-red-200 dark:border-red-700 hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors" title="View PDF">
                            <Icons.Eye className="w-4 h-4 text-red-600 dark:text-red-400" />
                          </button>
                          <a href={notice.imageUrl} download="notice-attachment.pdf" className="p-2 rounded-lg bg-white dark:bg-neutral-800 border border-red-200 dark:border-red-700 hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors" title="Download PDF">
                            <Icons.Download className="w-4 h-4 text-red-600 dark:text-red-400" />
                          </a>
                        </div>
                      </div>
                    ) : (
                      <img src={notice.imageUrl} alt="Notice attachment" className="w-28 h-28 rounded-lg object-cover border border-neutral-200 dark:border-neutral-700" />
                    )}
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* PDF Viewer Modal */}
      {pdfViewerUrl && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4" onClick={() => setPdfViewerUrl(null)}>
          <div className="bg-white dark:bg-neutral-900 rounded-2xl w-full max-w-4xl h-[85vh] flex flex-col overflow-hidden shadow-2xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-5 py-3 border-b border-neutral-200 dark:border-neutral-700">
              <div className="flex items-center gap-2">
                <Icons.FileText className="w-5 h-5 text-red-500" />
                <span className="font-semibold text-neutral-900 dark:text-white">PDF Viewer</span>
              </div>
              <div className="flex items-center gap-2">
                <a href={pdfViewerUrl} download="notice-attachment.pdf" className="p-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors" title="Download PDF">
                  <Icons.Download className="w-5 h-5 text-neutral-600 dark:text-neutral-400" />
                </a>
                <button onClick={() => setPdfViewerUrl(null)} className="p-2 rounded-lg hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors" title="Close">
                  <Icons.X className="w-5 h-5 text-neutral-600 dark:text-neutral-400" />
                </button>
              </div>
            </div>
            <div className="flex-1">
              <iframe src={pdfViewerUrl} className="w-full h-full border-0" title="PDF Viewer" />
            </div>
          </div>
        </div>
      )}
    </>
  );
};

// Approvers Tab
const ApproversTab: React.FC<{ hostelId?: string }> = ({ hostelId }) => {
  const [approvers, setApprovers] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchApprovers = async () => {
      if (!hostelId) {
        setIsLoading(false);
        return;
      }
      setIsLoading(true);
      try {
        const response = await authFetch(`/api/v1/hostels/${hostelId}/approvers`);
        if (response.ok) {
          const jsonData = await response.json();
          const data = Array.isArray(jsonData) ? jsonData : (jsonData?.data || []);
          setApprovers(data);
        }
      } catch (error) {
        console.error('Failed to fetch approvers:', error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchApprovers();
  }, [hostelId]);

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <div className="w-8 h-8 border-4 border-primary-500/30 border-t-primary-500 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (approvers.length === 0) {
    return (
      <div className="text-center py-12">
        <Icons.CheckCircle className="w-12 h-12 mx-auto text-neutral-300 dark:text-neutral-600 mb-4" />
        <p className="text-neutral-500">No approvers configured</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {approvers.map((approver: any, idx: number) => (
        <Card key={approver.approverid || idx}>
          <CardContent className="p-4">
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-primary-100 dark:bg-primary-900/30 flex items-center justify-center text-primary-600 font-semibold">
                {approver.approvallevel || idx + 1}
              </div>
              <div className="flex-1">
                <h4 className="font-semibold text-neutral-900 dark:text-white">
                  {approver.fullname || `${approver.firstname} ${approver.lastname}`}
                </h4>
                <p className="text-sm text-neutral-500">{approver.email}</p>
              </div>
              <Badge variant="info">Level {approver.approvallevel || idx + 1}</Badge>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};

const policyTypeLabels: Record<string, string> = {
  General: 'General',
  CheckIn: 'Check-In',
  CheckOut: 'Check-Out',
  Payment: 'Payment',
  Conduct: 'Conduct',
  Safety: 'Safety',
  Facilities: 'Facilities',
};

const policyTypeColors: Record<string, string> = {
  General: 'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400',
  CheckIn: 'bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400',
  CheckOut: 'bg-indigo-100 text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400',
  Payment: 'bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400',
  Conduct: 'bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400',
  Safety: 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400',
  Facilities: 'bg-teal-100 text-teal-600 dark:bg-teal-900/30 dark:text-teal-400',
};

const PoliciesTab: React.FC<{ policies: HostelPolicy[] }> = ({ policies }) => {
  if (!policies || policies.length === 0) {
    return (
      <div className="text-center py-12">
        <Icons.ScrollText className="w-12 h-12 mx-auto text-neutral-300 dark:text-neutral-600 mb-4" />
        <p className="text-neutral-500">No policies defined</p>
      </div>
    );
  }

  // Group policies by type
  const grouped = policies.reduce<Record<string, HostelPolicy[]>>((acc, p) => {
    const type = p.type || 'General';
    if (!acc[type]) acc[type] = [];
    acc[type].push(p);
    return acc;
  }, {});

  return (
    <div className="space-y-6">
      {Object.entries(grouped).map(([type, items]) => (
        <div key={type}>
          <h4 className="font-semibold text-neutral-900 dark:text-white mb-3 flex items-center gap-2">
            <span className={`px-2 py-0.5 rounded text-xs font-medium ${policyTypeColors[type] || policyTypeColors.General}`}>
              {policyTypeLabels[type] || type}
            </span>
          </h4>
          <div className="space-y-3">
            {items.map((policy) => (
              <Card key={policy.id}>
                <CardContent className="p-4">
                  <div className="flex items-start gap-3">
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center flex-shrink-0 ${policyTypeColors[policy.type] || policyTypeColors.General}`}>
                      <Icons.ScrollText className="w-5 h-5" />
                    </div>
                    <div className="flex-1">
                      <h4 className="font-semibold text-neutral-900 dark:text-white">{policy.title}</h4>
                      {policy.effectiveDate && (
                        <span className="text-xs text-neutral-500">
                          Effective: {new Date(policy.effectiveDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                          {policy.expiryDate && ` — Expires: ${new Date(policy.expiryDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}`}
                        </span>
                      )}
                      {policy.content && (
                        <div className="text-sm text-neutral-600 dark:text-neutral-400 mt-2 prose prose-sm dark:prose-invert max-w-none [&_p]:my-1 [&_ul]:list-disc [&_ul]:pl-5 [&_ol]:list-decimal [&_ol]:pl-5" dangerouslySetInnerHTML={{ __html: policy.content }} />
                      )}
                    </div>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

export default HostelDetailPage;
