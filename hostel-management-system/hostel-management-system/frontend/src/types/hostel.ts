export interface HostelBasic {
  hostelid: string;
  hostelcode: string;
  hostelname: string;
  hosteltype: 'Boys' | 'Girls' | 'Guest' | 'Mixed';
  description: string;
  address: string;
  imageurl?: string;
  totalrooms: number;
  totalbeds: number;
  contactphone: string;
  contactemail: string;
  isactive: boolean;
}

export interface HostelContact {
  id: string;
  name: string;
  type: string;
  phone: string;
  email: string;
  department?: string;
  designation?: string;
  isPrimary: boolean;
  photoUrl?: string;
  landlinePhone?: string;
}

export interface HostelFloor {
  id: string;
  hostelId?: string;
  buildingId?: string;
  floorNumber: number;
  floorName: string;
  roomCount?: number;
  bedCount?: number;
  displayOrder: number;
  isActive: boolean;
}

export interface HostelBuilding {
  id: string;
  hostelId?: string;
  buildingName: string;
  buildingCode: string;
  description?: string;
  buildingType?: string;
  yearEstablished?: number;
  totalRooms: number;
  totalBeds: number;
  floorCount: number;
  displayOrder: number;
  isActive: boolean;
  floors: HostelFloor[];
}

export interface HostelAmenity {
  category: 'Room' | 'Common' | 'Sports' | 'Food' | 'Security' | 'Technology' | 'Health' | 'Services' | 'Outdoor';
  items: string[];
}

export interface HostelGalleryImage {
  id: string;
  url: string;
  title: string;
  category: 'Exterior' | 'Interior' | 'Rooms' | 'Common Areas' | 'Facilities' | 'Events';
}

export interface HostelNotice {
  id: string;
  title: string;
  content: string;
  type: 'General' | 'Important' | 'Urgent';
  isPinned: boolean;
  publishDate: string;
  expiryDate?: string;
  imageUrl?: string;
}

export interface HostelPolicy {
  id: string;
  title: string;
  content: string;
  type: 'General' | 'CheckIn' | 'CheckOut' | 'Payment' | 'Conduct' | 'Safety' | 'Facilities';
  isActive: boolean;
  effectiveDate: string;
  expiryDate?: string;
}

export interface HostelDetails {
  hostelId: string;
  hostelCode: string;
  hostelName: string;
  name?: string;
  buildingName?: string;
  gender: 'Boys' | 'Girls' | 'Mixed' | 'Guest';
  shortDescription: string;
  fullDescription: string;
  studentTypes: string[];
  heroImage?: string;
  imageUrl?: string;
  isActive: boolean;
  isFeatured: boolean;

  buildingType?: string;
  numberOfFloors: number;
  yearEstablished?: number;
  address: string;
  
  totalRooms: number;
  totalBeds: number;
  singleRooms: number;
  doubleRooms: number;
  tripleRooms: number;
  
  buildings: HostelBuilding[];
  buildingCount: number;
  floors: HostelFloor[];
  contacts: HostelContact[];
  amenities: HostelAmenity[];
  gallery: HostelGalleryImage[];
  notices: HostelNotice[];
  policies?: HostelPolicy[];
  messes?: string[];
}

export const defaultHostelDetails: Partial<HostelDetails> = {
  gender: 'Boys',
  isActive: true,
  isFeatured: false,
  buildingType: 'RCC Concrete',
  numberOfFloors: 4,
  studentTypes: ['UG', 'PG'],
  buildings: [],
  buildingCount: 0,
  floors: [],
  contacts: [],
  amenities: [],
  gallery: [],
  notices: [],
  policies: [],
};

export const amenityCategories: HostelAmenity['category'][] = [
  'Room', 'Common', 'Sports', 'Food', 'Security', 'Technology', 'Health', 'Services', 'Outdoor'
];

export const defaultAmenities: Record<HostelAmenity['category'], string[]> = {
  Room: ['Bed', 'Mattress', 'Study Table', 'Chair', 'Cupboard', 'Fan', 'Light', 'Power Socket'],
  Common: ['TV Room', 'Reading Room', 'Common Room', 'Newspaper', 'Water Cooler', 'Washing Machine'],
  Sports: ['Indoor Games', 'Badminton Court', 'Table Tennis', 'Carrom', 'Chess', 'Gym'],
  Food: ['Mess', 'Canteen', 'Night Canteen', 'Water Purifier', 'Microwave'],
  Security: ['CCTV', '24/7 Security', 'Biometric Entry', 'Fire Extinguisher', 'Emergency Exit'],
  Technology: ['WiFi', 'LAN Connection', 'Computer Lab', 'Printer'],
  Health: ['First Aid', 'Sick Room', 'Ambulance Access', 'Doctor on Call'],
  Services: ['Laundry', 'Ironing', 'Housekeeping', 'Maintenance'],
  Outdoor: ['Garden', 'Parking', 'Cycle Stand', 'Lawn'],
};
