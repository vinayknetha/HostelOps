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
  type: 'Warden' | 'Associate Warden' | 'Caretaker' | 'Office Staff' | 'Security' | 'Maintenance';
  phone: string;
  email: string;
  department?: string;
  designation?: string;
  isPrimary: boolean;
}

export interface HostelFloor {
  id: string;
  floorNumber: number;
  floorName: string;
  singleRooms: number;
  doubleRooms: number;
  tripleRooms: number;
  toilets: number;
  bathrooms: number;
  specialRooms: {
    wardenRoom: boolean;
    rtRoom: boolean;
    sickRoom: boolean;
    guestRoom: boolean;
    readingRoom: boolean;
    commonRoom: boolean;
  };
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

export interface HostelDetails {
  hostelId: string;
  hostelCode: string;
  hostelName: string;
  buildingName?: string;
  gender: 'Boys' | 'Girls' | 'Mixed' | 'Guest';
  shortDescription: string;
  fullDescription: string;
  studentTypes: string[];
  heroImage?: string;
  isActive: boolean;
  isFeatured: boolean;
  
  buildingType: 'RCC Concrete' | 'Steel Frame' | 'Wooden Cottage' | 'Prefab' | 'Mixed';
  numberOfFloors: number;
  yearEstablished?: number;
  address: string;
  
  totalRooms: number;
  totalBeds: number;
  singleRooms: number;
  doubleRooms: number;
  tripleRooms: number;
  
  floors: HostelFloor[];
  contacts: HostelContact[];
  amenities: HostelAmenity[];
  gallery: HostelGalleryImage[];
  notices: HostelNotice[];
}

export const defaultHostelDetails: Partial<HostelDetails> = {
  gender: 'Boys',
  isActive: true,
  isFeatured: false,
  buildingType: 'RCC Concrete',
  numberOfFloors: 4,
  studentTypes: ['UG', 'PG'],
  floors: [],
  contacts: [],
  amenities: [],
  gallery: [],
  notices: [],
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
