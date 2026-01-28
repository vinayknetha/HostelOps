import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  Card, CardContent, Button, PageHeader, Spinner, Badge, Icons, Avatar
} from '../components/ui';
import type { HostelDetails, HostelFloor, HostelContact, HostelAmenity, HostelNotice } from '../types/hostel';
import { authFetch } from '../utils/authFetch';

const containerVariants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.05 } },
};

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

const mockHostelsData: HostelDetails[] = [
  {
    hostelId: '1', hostelCode: 'A-HOSTEL', hostelName: 'A Hostel', buildingName: 'A Block',
    gender: 'Boys', shortDescription: 'Oldest hostel on campus, established in 1960s',
    fullDescription: 'Constructed in 1960s with additional wing added in 2004. Triple sharing accommodation with 15 CCTV cameras and WiFi connectivity throughout. Features a reading room, TV room, and indoor games facility.',
    studentTypes: ['UG', 'PG'], heroImage: '', isActive: true, isFeatured: true,
    buildingType: 'RCC Concrete', numberOfFloors: 4, yearEstablished: 1965, address: 'NIT Campus, Kozhikode - 673601',
    totalRooms: 155, totalBeds: 465, singleRooms: 0, doubleRooms: 0, tripleRooms: 155,
    floors: [
      { id: '1', floorNumber: 0, floorName: 'Ground Floor', singleRooms: 0, doubleRooms: 0, tripleRooms: 35, toilets: 8, bathrooms: 8, specialRooms: { wardenRoom: true, rtRoom: true, sickRoom: true, guestRoom: false, readingRoom: true, commonRoom: true } },
      { id: '2', floorNumber: 1, floorName: 'First Floor', singleRooms: 0, doubleRooms: 0, tripleRooms: 40, toilets: 8, bathrooms: 8, specialRooms: { wardenRoom: false, rtRoom: false, sickRoom: false, guestRoom: false, readingRoom: false, commonRoom: false } },
      { id: '3', floorNumber: 2, floorName: 'Second Floor', singleRooms: 0, doubleRooms: 0, tripleRooms: 40, toilets: 8, bathrooms: 8, specialRooms: { wardenRoom: false, rtRoom: false, sickRoom: false, guestRoom: false, readingRoom: false, commonRoom: false } },
      { id: '4', floorNumber: 3, floorName: 'Third Floor', singleRooms: 0, doubleRooms: 0, tripleRooms: 40, toilets: 8, bathrooms: 8, specialRooms: { wardenRoom: false, rtRoom: false, sickRoom: false, guestRoom: false, readingRoom: false, commonRoom: false } },
    ],
    contacts: [
      { id: '1', name: 'Dr. K. Vijayakumar', type: 'Warden', phone: '0495-2286200', email: 'warden_ahostel@nitc.ac.in', department: 'Mechanical Engineering', designation: 'Associate Professor', isPrimary: true },
      { id: '2', name: 'Mr. Suresh Kumar', type: 'Caretaker', phone: '0495-2286201', email: 'caretaker_a@nitc.ac.in', isPrimary: false },
    ],
    amenities: [
      { category: 'Room', items: ['Bed', 'Mattress', 'Study Table', 'Chair', 'Cupboard', 'Fan', 'Light'] },
      { category: 'Common', items: ['TV Room', 'Reading Room', 'Common Room', 'Newspaper', 'Water Cooler'] },
      { category: 'Sports', items: ['Indoor Games', 'Carrom', 'Chess', 'Table Tennis'] },
      { category: 'Security', items: ['CCTV (15 cameras)', '24/7 Security', 'Fire Extinguisher'] },
      { category: 'Technology', items: ['WiFi', 'LAN Connection'] },
    ],
    gallery: [],
    notices: [
      { id: '1', title: 'Mess Timings Updated', content: 'New mess timings effective from Monday. Breakfast: 7:00-9:00 AM, Lunch: 12:00-2:00 PM, Dinner: 7:00-9:00 PM', type: 'General', isPinned: true, publishDate: '2025-12-01' },
    ],
  },
  {
    hostelId: '8', hostelCode: 'MBH-1', hostelName: 'Mega Boys Hostel 1', buildingName: 'MBH 1',
    gender: 'Boys', shortDescription: 'Modern hostel with single occupancy rooms',
    fullDescription: 'Constructed in 2013 with 6 clusters and 3 elevators. Single occupancy with 481 rooms. Features outdoor gym, synthetic badminton and volleyball courts, sports complex, indoor shuttle court, and table tennis.',
    studentTypes: ['UG', 'PG', 'PhD'], heroImage: '', isActive: true, isFeatured: true,
    buildingType: 'RCC Concrete', numberOfFloors: 6, yearEstablished: 2013, address: 'NIT Campus, Kozhikode - 673601',
    totalRooms: 481, totalBeds: 481, singleRooms: 481, doubleRooms: 0, tripleRooms: 0,
    floors: [
      { id: '1', floorNumber: 0, floorName: 'Ground Floor', singleRooms: 60, doubleRooms: 0, tripleRooms: 0, toilets: 12, bathrooms: 12, specialRooms: { wardenRoom: true, rtRoom: true, sickRoom: true, guestRoom: true, readingRoom: true, commonRoom: true } },
      { id: '2', floorNumber: 1, floorName: 'First Floor', singleRooms: 85, doubleRooms: 0, tripleRooms: 0, toilets: 12, bathrooms: 12, specialRooms: { wardenRoom: false, rtRoom: false, sickRoom: false, guestRoom: false, readingRoom: false, commonRoom: false } },
      { id: '3', floorNumber: 2, floorName: 'Second Floor', singleRooms: 85, doubleRooms: 0, tripleRooms: 0, toilets: 12, bathrooms: 12, specialRooms: { wardenRoom: false, rtRoom: false, sickRoom: false, guestRoom: false, readingRoom: false, commonRoom: false } },
      { id: '4', floorNumber: 3, floorName: 'Third Floor', singleRooms: 85, doubleRooms: 0, tripleRooms: 0, toilets: 12, bathrooms: 12, specialRooms: { wardenRoom: false, rtRoom: false, sickRoom: false, guestRoom: false, readingRoom: false, commonRoom: false } },
      { id: '5', floorNumber: 4, floorName: 'Fourth Floor', singleRooms: 85, doubleRooms: 0, tripleRooms: 0, toilets: 12, bathrooms: 12, specialRooms: { wardenRoom: false, rtRoom: false, sickRoom: false, guestRoom: false, readingRoom: false, commonRoom: false } },
      { id: '6', floorNumber: 5, floorName: 'Fifth Floor', singleRooms: 81, doubleRooms: 0, tripleRooms: 0, toilets: 12, bathrooms: 12, specialRooms: { wardenRoom: false, rtRoom: false, sickRoom: false, guestRoom: false, readingRoom: false, commonRoom: false } },
    ],
    contacts: [
      { id: '1', name: 'Dr. Rajesh Nair', type: 'Warden', phone: '0495-2286207', email: 'warden_mbh1@nitc.ac.in', department: 'Computer Science', designation: 'Professor', isPrimary: true },
      { id: '2', name: 'Mr. Anil Kumar', type: 'Caretaker', phone: '0495-2286208', email: 'caretaker_mbh1@nitc.ac.in', isPrimary: false },
    ],
    amenities: [
      { category: 'Room', items: ['Single Bed', 'Mattress', 'Study Table', 'Chair', 'Cupboard', 'Fan', 'Light', 'Attached Bathroom'] },
      { category: 'Common', items: ['TV Room', 'Reading Room', 'Common Room', 'Newspaper', 'Water Cooler', 'Washing Machine'] },
      { category: 'Sports', items: ['Outdoor Gym', 'Synthetic Badminton Court', 'Volleyball Court', 'Indoor Shuttle Court', 'Table Tennis', 'Sports Complex'] },
      { category: 'Security', items: ['CCTV', '24/7 Security', 'Biometric Entry', 'Fire Extinguisher', 'Emergency Exit'] },
      { category: 'Technology', items: ['WiFi', 'LAN Connection'] },
      { category: 'Services', items: ['3 Elevators', 'Housekeeping', 'Maintenance'] },
    ],
    gallery: [],
    notices: [],
  },
  {
    hostelId: '12', hostelCode: 'LH', hostelName: 'Ladies Hostel', buildingName: 'Ladies Hostel Block',
    gender: 'Girls', shortDescription: 'Historic girls hostel founded in 1983',
    fullDescription: 'Founded June 10, 1983 with 4 blocks. Features fitness centre, counseling room, library, and 7 guest rooms. Includes reading room, indoor games, and night canteen facility.',
    studentTypes: ['UG', 'PG', 'PhD'], heroImage: '', isActive: true, isFeatured: true,
    buildingType: 'RCC Concrete', numberOfFloors: 4, yearEstablished: 1983, address: 'NIT Campus, Kozhikode - 673601',
    totalRooms: 200, totalBeds: 500, singleRooms: 50, doubleRooms: 100, tripleRooms: 50,
    floors: [
      { id: '1', floorNumber: 0, floorName: 'Ground Floor', singleRooms: 10, doubleRooms: 25, tripleRooms: 12, toilets: 10, bathrooms: 10, specialRooms: { wardenRoom: true, rtRoom: true, sickRoom: true, guestRoom: true, readingRoom: true, commonRoom: true } },
      { id: '2', floorNumber: 1, floorName: 'First Floor', singleRooms: 15, doubleRooms: 25, tripleRooms: 13, toilets: 10, bathrooms: 10, specialRooms: { wardenRoom: false, rtRoom: false, sickRoom: false, guestRoom: true, readingRoom: false, commonRoom: false } },
      { id: '3', floorNumber: 2, floorName: 'Second Floor', singleRooms: 15, doubleRooms: 25, tripleRooms: 13, toilets: 10, bathrooms: 10, specialRooms: { wardenRoom: false, rtRoom: false, sickRoom: false, guestRoom: true, readingRoom: false, commonRoom: false } },
      { id: '4', floorNumber: 3, floorName: 'Third Floor', singleRooms: 10, doubleRooms: 25, tripleRooms: 12, toilets: 10, bathrooms: 10, specialRooms: { wardenRoom: false, rtRoom: false, sickRoom: false, guestRoom: true, readingRoom: false, commonRoom: false } },
    ],
    contacts: [
      { id: '1', name: 'Dr. Priya Menon', type: 'Warden', phone: '0495-2286220', email: 'wardenlh@nitc.ac.in', department: 'Electronics', designation: 'Associate Professor', isPrimary: true },
      { id: '2', name: 'Ms. Lakshmi Devi', type: 'Caretaker', phone: '0495-2286221', email: 'caretaker_lh@nitc.ac.in', isPrimary: false },
    ],
    amenities: [
      { category: 'Room', items: ['Bed', 'Mattress', 'Study Table', 'Chair', 'Cupboard', 'Fan', 'Light'] },
      { category: 'Common', items: ['TV Room', 'Reading Room', 'Library', 'Common Room', 'Newspaper', 'Water Cooler'] },
      { category: 'Sports', items: ['Indoor Games', 'Fitness Centre', 'Yoga Room'] },
      { category: 'Food', items: ['Mess', 'Night Canteen', 'Water Purifier'] },
      { category: 'Security', items: ['CCTV', '24/7 Security', 'Biometric Entry', 'Fire Extinguisher'] },
      { category: 'Health', items: ['Counseling Room', 'Sick Room', 'First Aid'] },
      { category: 'Services', items: ['7 Guest Rooms', 'Housekeeping', 'Laundry'] },
    ],
    gallery: [],
    notices: [
      { id: '1', title: 'Hostel Day Celebrations', content: 'Annual Hostel Day celebrations on December 15th. All residents are invited to participate in cultural events.', type: 'General', isPinned: true, publishDate: '2025-12-01' },
    ],
  },
  {
    hostelId: '15', hostelCode: 'ATITHI', hostelName: 'Guest House Atithi', buildingName: 'Atithi Guest House',
    gender: 'Guest', shortDescription: 'Premium guest accommodation in West Campus',
    fullDescription: '18 guest rooms in West Campus. Features AC, WiFi, conference hall (50 capacity), dining hall (64 capacity). For Institute guests, alumni, parents, and official visitors.',
    studentTypes: [], heroImage: '', isActive: true, isFeatured: true,
    buildingType: 'RCC Concrete', numberOfFloors: 2, yearEstablished: 2000, address: 'West Campus, NIT Calicut, Kozhikode - 673601',
    totalRooms: 18, totalBeds: 36, singleRooms: 6, doubleRooms: 12, tripleRooms: 0,
    floors: [
      { id: '1', floorNumber: 0, floorName: 'Ground Floor', singleRooms: 3, doubleRooms: 6, tripleRooms: 0, toilets: 9, bathrooms: 9, specialRooms: { wardenRoom: false, rtRoom: false, sickRoom: false, guestRoom: false, readingRoom: true, commonRoom: true } },
      { id: '2', floorNumber: 1, floorName: 'First Floor', singleRooms: 3, doubleRooms: 6, tripleRooms: 0, toilets: 9, bathrooms: 9, specialRooms: { wardenRoom: false, rtRoom: false, sickRoom: false, guestRoom: false, readingRoom: false, commonRoom: false } },
    ],
    contacts: [
      { id: '1', name: 'Mr. Ramesh Kumar', type: 'Office Staff', phone: '0495-2286177', email: 'guesthouse@nitc.ac.in', designation: 'Guest House Officer', isPrimary: true },
    ],
    amenities: [
      { category: 'Room', items: ['AC', 'Attached Bathroom', 'TV', 'Bed', 'Wardrobe', 'Writing Desk', 'WiFi'] },
      { category: 'Common', items: ['Conference Hall (50 capacity)', 'Dining Hall (64 capacity)', 'Lounge', 'Reception'] },
      { category: 'Food', items: ['Dining Facility', 'Room Service', 'Breakfast Included'] },
      { category: 'Security', items: ['CCTV', '24/7 Security', 'Reception Desk'] },
      { category: 'Technology', items: ['WiFi', 'Projector (Conference Hall)'] },
      { category: 'Services', items: ['Housekeeping', 'Laundry', 'Parking'] },
    ],
    gallery: [],
    notices: [
      { id: '1', title: 'Booking Information', content: 'Online booking available through the hostel management portal. Advance booking recommended during peak seasons.', type: 'General', isPinned: true, publishDate: '2025-12-01' },
    ],
  },
  {
    hostelId: '2', hostelCode: 'B-HOSTEL', hostelName: 'B Hostel', gender: 'Boys',
    shortDescription: 'Undergraduate boys hostel with modern facilities',
    fullDescription: 'Undergraduate boys hostel with single/double occupancy rooms. Well-maintained infrastructure with common facilities.',
    studentTypes: ['UG'], heroImage: '', isActive: true, isFeatured: false,
    buildingType: 'RCC Concrete', numberOfFloors: 4, yearEstablished: 1970, address: 'NIT Campus, Kozhikode - 673601',
    totalRooms: 200, totalBeds: 400, singleRooms: 0, doubleRooms: 200, tripleRooms: 0,
    floors: [], contacts: [{ id: '1', name: 'Dr. Suresh Babu', type: 'Warden', phone: '0495-2286201', email: 'warden_bhostel@nitc.ac.in', isPrimary: true }],
    amenities: [{ category: 'Room', items: ['Bed', 'Study Table', 'Fan'] }, { category: 'Technology', items: ['WiFi'] }],
    gallery: [], notices: [],
  },
  {
    hostelId: '3', hostelCode: 'C-HOSTEL', hostelName: 'C Hostel', gender: 'Boys',
    shortDescription: 'Undergraduate boys hostel with essential amenities',
    fullDescription: 'Undergraduate boys hostel with essential facilities for comfortable student life.',
    studentTypes: ['UG'], heroImage: '', isActive: true, isFeatured: false,
    buildingType: 'RCC Concrete', numberOfFloors: 4, yearEstablished: 1972, address: 'NIT Campus, Kozhikode - 673601',
    totalRooms: 180, totalBeds: 360, singleRooms: 0, doubleRooms: 180, tripleRooms: 0,
    floors: [], contacts: [{ id: '1', name: 'Dr. Anand Kumar', type: 'Warden', phone: '0495-2286202', email: 'warden_chostel@nitc.ac.in', isPrimary: true }],
    amenities: [{ category: 'Room', items: ['Bed', 'Study Table', 'Fan'] }, { category: 'Technology', items: ['WiFi'] }],
    gallery: [], notices: [],
  },
  {
    hostelId: '4', hostelCode: 'D-HOSTEL', hostelName: 'D Hostel', gender: 'Boys',
    shortDescription: 'Triple/quadruple occupancy for undergraduates',
    fullDescription: 'Triple/quadruple occupancy rooms for undergraduate students with shared facilities.',
    studentTypes: ['UG'], heroImage: '', isActive: true, isFeatured: false,
    buildingType: 'RCC Concrete', numberOfFloors: 4, yearEstablished: 1975, address: 'NIT Campus, Kozhikode - 673601',
    totalRooms: 150, totalBeds: 600, singleRooms: 0, doubleRooms: 0, tripleRooms: 150,
    floors: [], contacts: [{ id: '1', name: 'Dr. Mohan Das', type: 'Warden', phone: '0495-2286203', email: 'warden_dhostel@nitc.ac.in', isPrimary: true }],
    amenities: [{ category: 'Room', items: ['Bed', 'Study Table', 'Fan'] }, { category: 'Technology', items: ['WiFi'] }],
    gallery: [], notices: [],
  },
  {
    hostelId: '5', hostelCode: 'E-HOSTEL', hostelName: 'E Hostel', gender: 'Boys',
    shortDescription: 'Triple/quadruple with recreational facilities',
    fullDescription: 'Triple/quadruple occupancy with recreational facilities and common areas.',
    studentTypes: ['UG'], heroImage: '', isActive: true, isFeatured: false,
    buildingType: 'RCC Concrete', numberOfFloors: 4, yearEstablished: 1978, address: 'NIT Campus, Kozhikode - 673601',
    totalRooms: 160, totalBeds: 640, singleRooms: 0, doubleRooms: 0, tripleRooms: 160,
    floors: [], contacts: [{ id: '1', name: 'Dr. Prasad Nair', type: 'Warden', phone: '0495-2286204', email: 'warden_ehostel@nitc.ac.in', isPrimary: true }],
    amenities: [{ category: 'Room', items: ['Bed', 'Study Table', 'Fan'] }, { category: 'Technology', items: ['WiFi'] }],
    gallery: [], notices: [],
  },
  {
    hostelId: '6', hostelCode: 'PG-I', hostelName: 'PG Hostel I', gender: 'Boys',
    shortDescription: 'Postgraduate hostel with research environment',
    fullDescription: 'Postgraduate hostel with single/double rooms and quiet research environment.',
    studentTypes: ['PG', 'PhD'], heroImage: '', isActive: true, isFeatured: false,
    buildingType: 'RCC Concrete', numberOfFloors: 4, yearEstablished: 1990, address: 'NIT Campus, Kozhikode - 673601',
    totalRooms: 200, totalBeds: 300, singleRooms: 100, doubleRooms: 100, tripleRooms: 0,
    floors: [], contacts: [{ id: '1', name: 'Dr. George Thomas', type: 'Warden', phone: '0495-2286205', email: 'warden_pghostel1@nitc.ac.in', isPrimary: true }],
    amenities: [{ category: 'Room', items: ['Bed', 'Study Table', 'Fan'] }, { category: 'Technology', items: ['WiFi', 'LAN'] }],
    gallery: [], notices: [],
  },
  {
    hostelId: '7', hostelCode: 'PG-II', hostelName: 'PG Hostel II', gender: 'Boys',
    shortDescription: 'Modern PG hostel for research scholars',
    fullDescription: 'Modern PG hostel for postgraduate and research scholars with contemporary facilities.',
    studentTypes: ['PG', 'PhD'], heroImage: '', isActive: true, isFeatured: false,
    buildingType: 'RCC Concrete', numberOfFloors: 4, yearEstablished: 2005, address: 'NIT Campus, Kozhikode - 673601',
    totalRooms: 180, totalBeds: 270, singleRooms: 90, doubleRooms: 90, tripleRooms: 0,
    floors: [], contacts: [{ id: '1', name: 'Dr. Vinod Kumar', type: 'Warden', phone: '0495-2286206', email: 'warden_pghostel2@nitc.ac.in', isPrimary: true }],
    amenities: [{ category: 'Room', items: ['Bed', 'Study Table', 'Fan'] }, { category: 'Technology', items: ['WiFi', 'LAN'] }],
    gallery: [], notices: [],
  },
  {
    hostelId: '9', hostelCode: 'MBH-2', hostelName: 'Mega Boys Hostel 2', gender: 'Boys',
    shortDescription: 'Part of Mega Hostel complex with sports facilities',
    fullDescription: 'Part of Mega Hostel complex with outdoor gym, synthetic courts, and sports complex.',
    studentTypes: ['UG', 'PG'], heroImage: '', isActive: true, isFeatured: false,
    buildingType: 'RCC Concrete', numberOfFloors: 6, yearEstablished: 2015, address: 'NIT Campus, Kozhikode - 673601',
    totalRooms: 480, totalBeds: 480, singleRooms: 480, doubleRooms: 0, tripleRooms: 0,
    floors: [], contacts: [{ id: '1', name: 'Dr. Arun Kumar', type: 'Warden', phone: '0495-2286208', email: 'warden_mbh2@nitc.ac.in', isPrimary: true }],
    amenities: [{ category: 'Room', items: ['Single Bed', 'Study Table', 'Attached Bathroom'] }, { category: 'Sports', items: ['Gym', 'Courts'] }],
    gallery: [], notices: [],
  },
  {
    hostelId: '10', hostelCode: 'GHL', hostelName: 'Guest Hostel', gender: 'Boys',
    shortDescription: 'Temporary accommodation for male visitors',
    fullDescription: 'Temporary accommodation for male guests and visitors to the campus.',
    studentTypes: [], heroImage: '', isActive: true, isFeatured: false,
    buildingType: 'RCC Concrete', numberOfFloors: 2, yearEstablished: 1995, address: 'NIT Campus, Kozhikode - 673601',
    totalRooms: 50, totalBeds: 100, singleRooms: 0, doubleRooms: 50, tripleRooms: 0,
    floors: [], contacts: [{ id: '1', name: 'Mr. Rajan', type: 'Office Staff', phone: '0495-2286209', email: 'warden_ghl@nitc.ac.in', isPrimary: true }],
    amenities: [{ category: 'Room', items: ['Bed', 'Fan', 'Bathroom'] }],
    gallery: [], notices: [],
  },
  {
    hostelId: '11', hostelCode: 'RSH', hostelName: 'Research Scholars Hostel', gender: 'Boys',
    shortDescription: 'Single occupancy for PhD scholars',
    fullDescription: 'Single occupancy for PhD scholars with 24/7 facilities and quiet study environment.',
    studentTypes: ['PhD'], heroImage: '', isActive: true, isFeatured: false,
    buildingType: 'RCC Concrete', numberOfFloors: 4, yearEstablished: 2010, address: 'NIT Campus, Kozhikode - 673601',
    totalRooms: 100, totalBeds: 100, singleRooms: 100, doubleRooms: 0, tripleRooms: 0,
    floors: [], contacts: [{ id: '1', name: 'Dr. Manoj Kumar', type: 'Warden', phone: '0495-2286210', email: 'warden_rsh@nitc.ac.in', isPrimary: true }],
    amenities: [{ category: 'Room', items: ['Single Bed', 'Study Table'] }, { category: 'Technology', items: ['WiFi', 'LAN'] }],
    gallery: [], notices: [],
  },
  {
    hostelId: '13', hostelCode: 'GH', hostelName: 'Girls Hostel', gender: 'Girls',
    shortDescription: 'Modern accommodation with premium facilities',
    fullDescription: 'Modern accommodation with gym, library, indoor sports, and night canteen.',
    studentTypes: ['UG', 'PG'], heroImage: '', isActive: true, isFeatured: false,
    buildingType: 'RCC Concrete', numberOfFloors: 4, yearEstablished: 2000, address: 'NIT Campus, Kozhikode - 673601',
    totalRooms: 200, totalBeds: 600, singleRooms: 0, doubleRooms: 0, tripleRooms: 200,
    floors: [], contacts: [{ id: '1', name: 'Dr. Lakshmi R', type: 'Warden', phone: '0495-2286221', email: 'warden_gh@nitc.ac.in', isPrimary: true }],
    amenities: [{ category: 'Room', items: ['Bed', 'Study Table'] }, { category: 'Sports', items: ['Gym', 'Indoor Games'] }],
    gallery: [], notices: [],
  },
  {
    hostelId: '14', hostelCode: 'MHL', hostelName: 'Mega Hostel Ladies', gender: 'Girls',
    shortDescription: 'State-of-the-art girls hostel with elevators',
    fullDescription: 'State-of-the-art girls hostel with single/double rooms and elevators.',
    studentTypes: ['UG', 'PG', 'PhD'], heroImage: '', isActive: true, isFeatured: false,
    buildingType: 'RCC Concrete', numberOfFloors: 6, yearEstablished: 2018, address: 'NIT Campus, Kozhikode - 673601',
    totalRooms: 450, totalBeds: 900, singleRooms: 0, doubleRooms: 450, tripleRooms: 0,
    floors: [], contacts: [{ id: '1', name: 'Dr. Smitha S', type: 'Warden', phone: '0495-2286222', email: 'warden_mhl@nitc.ac.in', isPrimary: true }],
    amenities: [{ category: 'Room', items: ['Bed', 'Study Table', 'Attached Bathroom'] }, { category: 'Services', items: ['Elevators'] }],
    gallery: [], notices: [],
  },
];

const HostelsPage: React.FC = () => {
  const navigate = useNavigate();
  const [hostels, setHostels] = useState<HostelDetails[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterGender, setFilterGender] = useState<string>('all');
  const [selectedHostel, setSelectedHostel] = useState<HostelDetails | null>(null);
  const [activeTab, setActiveTab] = useState<string>('overview');

  useEffect(() => {
    loadHostels();
  }, []);

  const loadHostels = async () => {
    setIsLoading(true);
    try {
      const response = await authFetch('/api/v1/hostels');
      if (response.ok) {
        const jsonData = await response.json();
        // Handle wrapped responses { success: true, data: [...] }
        const dbHostels = Array.isArray(jsonData) ? jsonData : (jsonData?.data?.items || jsonData?.data || []);
        const mappedHostels: HostelDetails[] = dbHostels.map((h: any) => ({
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
          numberOfFloors: 4,
          yearEstablished: 1965,
          address: h.address || 'NIT Campus, Kozhikode - 673601',
          totalRooms: h.totalRooms || h.totalrooms || 0,
          totalBeds: h.totalBeds || h.totalbeds || 0,
          singleRooms: 0,
          doubleRooms: 0,
          tripleRooms: h.totalRooms || h.totalrooms || 0,
          floors: [],
          contacts: (h.contactEmail || h.contactemail) ? [{ id: '1', name: 'Hostel Warden', type: 'Warden', phone: h.contactPhone || h.contactphone || '', email: h.contactEmail || h.contactemail, isPrimary: true }] : [],
          amenities: [
            { category: 'Room', items: ['Bed', 'Study Table', 'Fan'] },
            { category: 'Technology', items: ['WiFi'] },
          ],
          gallery: [],
          notices: [],
        }));
        setHostels(mappedHostels.length > 0 ? mappedHostels : mockHostelsData);
      } else {
        setHostels(mockHostelsData);
      }
    } catch (error) {
      console.error('Failed to load hostels:', error);
      setHostels(mockHostelsData);
    } finally {
      setIsLoading(false);
    }
  };

  const filteredHostels = hostels.filter(hostel => {
    const searchLower = searchTerm.toLowerCase();
    const matchesSearch = !searchTerm ||
                         (hostel.hostelName?.toLowerCase() || '').includes(searchLower) ||
                         (hostel.hostelCode?.toLowerCase() || '').includes(searchLower) ||
                         (hostel.shortDescription?.toLowerCase() || '').includes(searchLower);
    const matchesGender = filterGender === 'all' || hostel.gender === filterGender;
    return matchesSearch && matchesGender;
  });

  const getGenderColor = (gender: string) => {
    switch (gender) {
      case 'Boys': return 'bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400';
      case 'Girls': return 'bg-pink-100 text-pink-800 dark:bg-pink-900/30 dark:text-pink-400';
      case 'Guest': return 'bg-purple-100 text-purple-800 dark:bg-purple-900/30 dark:text-purple-400';
      case 'Mixed': return 'bg-green-100 text-green-800 dark:bg-green-900/30 dark:text-green-400';
      default: return 'bg-neutral-100 text-neutral-800 dark:bg-neutral-900/30 dark:text-neutral-400';
    }
  };

  const totalBeds = filteredHostels.reduce((sum, h) => sum + h.totalBeds, 0);
  const totalRooms = filteredHostels.reduce((sum, h) => sum + h.totalRooms, 0);

  const openDetailModal = (hostel: HostelDetails) => {
    setSelectedHostel(hostel);
    setActiveTab('overview');
  };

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
        description="Explore all hostels and their facilities at NIT Calicut"
        actions={
          <Button variant="primary" leftIcon={<Icons.Plus className="w-4 h-4" />} onClick={() => navigate('/hostels/new')}>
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
                  value={filterGender}
                  onChange={(e) => setFilterGender(e.target.value)}
                  className="px-4 py-2.5 rounded-xl border border-neutral-300 dark:border-neutral-600 bg-white dark:bg-neutral-800 text-neutral-900 dark:text-white focus:ring-2 focus:ring-primary-500"
                >
                  <option value="all">All Hostels</option>
                  <option value="Boys">Boys Hostels</option>
                  <option value="Girls">Girls Hostels</option>
                  <option value="Guest">Guest House</option>
                </select>
              </div>
            </div>
          </CardContent>
        </Card>
      </motion.div>

      <motion.div variants={itemVariants} className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredHostels.map((hostel, index) => (
          <motion.div
            key={hostel.hostelId || `hostel-${index}`}
            whileHover={{ y: -4 }}
            transition={{ duration: 0.2 }}
          >
            <Card className="h-full hover:shadow-lg transition-shadow cursor-pointer overflow-hidden" onClick={() => openDetailModal(hostel)}>
              <div className="h-32 bg-gradient-to-br from-primary-500 to-primary-700 relative">
                <div className="absolute inset-0 bg-black/20"></div>
                <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between">
                  <div>
                    <span className={`px-2 py-1 rounded-full text-xs font-medium ${getGenderColor(hostel.gender)}`}>
                      {hostel.gender}
                    </span>
                  </div>
                  {hostel.isFeatured && (
                    <span className="px-2 py-1 rounded-full text-xs font-medium bg-amber-100 text-amber-800">
                      Featured
                    </span>
                  )}
                </div>
              </div>
              <CardContent className="p-5">
                <div className="mb-3">
                  <h3 className="font-semibold text-lg text-neutral-900 dark:text-white">{hostel.hostelName}</h3>
                  <p className="text-sm text-neutral-500">{hostel.hostelCode}</p>
                </div>

                <p className="text-sm text-neutral-600 dark:text-neutral-400 mb-4 line-clamp-2">
                  {hostel.shortDescription}
                </p>

                <div className="grid grid-cols-3 gap-2 mb-4">
                  <div className="text-center p-2 bg-neutral-50 dark:bg-neutral-800 rounded-lg">
                    <p className="text-lg font-bold text-neutral-900 dark:text-white">{hostel.numberOfFloors}</p>
                    <p className="text-xs text-neutral-500">Floors</p>
                  </div>
                  <div className="text-center p-2 bg-neutral-50 dark:bg-neutral-800 rounded-lg">
                    <p className="text-lg font-bold text-neutral-900 dark:text-white">{hostel.totalRooms}</p>
                    <p className="text-xs text-neutral-500">Rooms</p>
                  </div>
                  <div className="text-center p-2 bg-neutral-50 dark:bg-neutral-800 rounded-lg">
                    <p className="text-lg font-bold text-neutral-900 dark:text-white">{hostel.totalBeds}</p>
                    <p className="text-xs text-neutral-500">Beds</p>
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-neutral-200 dark:border-neutral-700">
                  <div className="flex items-center gap-2 text-sm text-neutral-500">
                    <Icons.MapPin className="w-4 h-4" />
                    <span className="truncate max-w-[150px]">NIT Campus</span>
                  </div>
                  <Badge variant={hostel.isActive ? 'success' : 'error'}>
                    {hostel.isActive ? 'Active' : 'Inactive'}
                  </Badge>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        ))}
      </motion.div>

      <AnimatePresence>
        {selectedHostel && (
          <HostelDetailModal
            hostel={selectedHostel}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
            onClose={() => setSelectedHostel(null)}
            onEdit={() => navigate(`/hostels/${selectedHostel.hostelId}/edit`)}
          />
        )}
      </AnimatePresence>
    </motion.div>
  );
};

interface HostelDetailModalProps {
  hostel: HostelDetails;
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onClose: () => void;
  onEdit: () => void;
}

const HostelDetailModal: React.FC<HostelDetailModalProps> = ({ hostel, activeTab, setActiveTab, onClose, onEdit }) => {
  const tabs = [
    { id: 'overview', label: 'Overview', icon: <Icons.Home className="w-4 h-4" /> },
    { id: 'approvers', label: 'Approvers', icon: <Icons.CheckCircle className="w-4 h-4" /> },
    { id: 'floors', label: 'Floors & Rooms', icon: <Icons.Building className="w-4 h-4" /> },
    { id: 'contacts', label: 'Contacts', icon: <Icons.Users className="w-4 h-4" /> },
    { id: 'amenities', label: 'Amenities', icon: <Icons.Star className="w-4 h-4" /> },
    { id: 'gallery', label: 'Gallery', icon: <Icons.Image className="w-4 h-4" /> },
    { id: 'notices', label: 'Notices', icon: <Icons.Bell className="w-4 h-4" /> },
  ];

  const getGenderColor = (gender: string) => {
    switch (gender) {
      case 'Boys': return 'bg-blue-500';
      case 'Girls': return 'bg-pink-500';
      case 'Guest': return 'bg-purple-500';
      default: return 'bg-neutral-500';
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
    >
      <motion.div
        initial={{ scale: 0.95, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.95, opacity: 0 }}
        className="bg-white dark:bg-neutral-900 rounded-2xl shadow-xl max-w-4xl w-full max-h-[90vh] overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className={`h-48 ${getGenderColor(hostel.gender)} relative`}>
          <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent"></div>
          <button onClick={onClose} className="absolute top-4 right-4 p-2 bg-white/20 hover:bg-white/30 rounded-full backdrop-blur-sm">
            <Icons.X className="w-5 h-5 text-white" />
          </button>
          <div className="absolute bottom-4 left-6 right-6">
            <div className="flex items-center gap-2 mb-2">
              <span className="px-2 py-1 bg-white/20 backdrop-blur-sm rounded-full text-xs font-medium text-white">{hostel.gender}</span>
              <span className="px-2 py-1 bg-white/20 backdrop-blur-sm rounded-full text-xs font-medium text-white">{hostel.buildingType}</span>
              {hostel.yearEstablished && (
                <span className="px-2 py-1 bg-white/20 backdrop-blur-sm rounded-full text-xs font-medium text-white">Est. {hostel.yearEstablished}</span>
              )}
            </div>
            <h2 className="text-2xl font-bold text-white">{hostel.hostelName}</h2>
            <p className="text-white/80 text-sm">{hostel.hostelCode}</p>
          </div>
        </div>

        <div className="flex gap-4 p-4 bg-neutral-50 dark:bg-neutral-800 border-b border-neutral-200 dark:border-neutral-700">
          <div className="flex-1 text-center">
            <p className="text-2xl font-bold text-neutral-900 dark:text-white">{hostel.numberOfFloors}</p>
            <p className="text-xs text-neutral-500">Floors</p>
          </div>
          <div className="flex-1 text-center border-l border-neutral-200 dark:border-neutral-600">
            <p className="text-2xl font-bold text-neutral-900 dark:text-white">{hostel.totalRooms}</p>
            <p className="text-xs text-neutral-500">Rooms</p>
          </div>
          <div className="flex-1 text-center border-l border-neutral-200 dark:border-neutral-600">
            <p className="text-2xl font-bold text-neutral-900 dark:text-white">{hostel.totalBeds}</p>
            <p className="text-xs text-neutral-500">Beds</p>
          </div>
          <div className="flex-1 text-center border-l border-neutral-200 dark:border-neutral-600">
            <p className="text-2xl font-bold text-blue-600">{hostel.singleRooms}</p>
            <p className="text-xs text-neutral-500">Single</p>
          </div>
          <div className="flex-1 text-center border-l border-neutral-200 dark:border-neutral-600">
            <p className="text-2xl font-bold text-green-600">{hostel.doubleRooms}</p>
            <p className="text-xs text-neutral-500">Double</p>
          </div>
          <div className="flex-1 text-center border-l border-neutral-200 dark:border-neutral-600">
            <p className="text-2xl font-bold text-amber-600">{hostel.tripleRooms}</p>
            <p className="text-xs text-neutral-500">Triple</p>
          </div>
        </div>

        <div className="border-b border-neutral-200 dark:border-neutral-700">
          <div className="flex overflow-x-auto">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-3 text-sm font-medium whitespace-nowrap border-b-2 transition-colors ${
                  activeTab === tab.id
                    ? 'border-primary-500 text-primary-600 dark:text-primary-400'
                    : 'border-transparent text-neutral-500 hover:text-neutral-700 dark:hover:text-neutral-300'
                }`}
              >
                {tab.icon}
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {activeTab === 'overview' && <OverviewTab hostel={hostel} />}
          {activeTab === 'approvers' && <ApproversTab hostelId={hostel.hostelId} />}
          {activeTab === 'floors' && <FloorsTab floors={hostel.floors} />}
          {activeTab === 'contacts' && <ContactsTab contacts={hostel.contacts} />}
          {activeTab === 'amenities' && <AmenitiesTab amenities={hostel.amenities} />}
          {activeTab === 'gallery' && <GalleryTab hostelId={hostel.hostelId} />}
          {activeTab === 'notices' && <NoticesTab notices={hostel.notices} />}
        </div>

        <div className="p-4 border-t border-neutral-200 dark:border-neutral-700 flex gap-3">
          <Button variant="primary" className="flex-1" onClick={onEdit}>
            <Icons.Edit className="w-4 h-4 mr-2" />
            Edit Hostel
          </Button>
          <Button variant="outline" onClick={onClose}>
            Close
          </Button>
        </div>
      </motion.div>
    </motion.div>
  );
};

const OverviewTab: React.FC<{ hostel: HostelDetails }> = ({ hostel }) => (
  <div className="space-y-6">
    <div>
      <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-2">About</h3>
      <p className="text-neutral-600 dark:text-neutral-400">{hostel.fullDescription}</p>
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
            <span className="text-neutral-500">Number of Floors</span>
            <span className="font-medium text-neutral-900 dark:text-white">{hostel.numberOfFloors}</span>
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
            <span className="font-medium text-neutral-900 dark:text-white">{hostel.studentTypes.join(', ') || 'N/A'}</span>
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

const FloorsTab: React.FC<{ floors: HostelFloor[] }> = ({ floors }) => {
  if (floors.length === 0) {
    return (
      <div className="text-center py-12">
        <Icons.Building className="w-12 h-12 mx-auto text-neutral-300 dark:text-neutral-600 mb-4" />
        <p className="text-neutral-500">No floor details available</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {floors.map((floor) => (
        <Card key={floor.id}>
          <CardContent className="p-4">
            <div className="flex items-center justify-between mb-4">
              <h4 className="font-semibold text-neutral-900 dark:text-white">{floor.floorName}</h4>
              <span className="text-sm text-neutral-500">Floor {floor.floorNumber}</span>
            </div>
            <div className="grid grid-cols-3 md:grid-cols-5 gap-4 mb-4">
              <div className="text-center p-2 bg-blue-50 dark:bg-blue-900/20 rounded-lg">
                <p className="text-lg font-bold text-blue-600">{floor.singleRooms}</p>
                <p className="text-xs text-blue-500">Single</p>
              </div>
              <div className="text-center p-2 bg-green-50 dark:bg-green-900/20 rounded-lg">
                <p className="text-lg font-bold text-green-600">{floor.doubleRooms}</p>
                <p className="text-xs text-green-500">Double</p>
              </div>
              <div className="text-center p-2 bg-amber-50 dark:bg-amber-900/20 rounded-lg">
                <p className="text-lg font-bold text-amber-600">{floor.tripleRooms}</p>
                <p className="text-xs text-amber-500">Triple</p>
              </div>
              <div className="text-center p-2 bg-neutral-50 dark:bg-neutral-800 rounded-lg">
                <p className="text-lg font-bold text-neutral-600">{floor.toilets}</p>
                <p className="text-xs text-neutral-500">Toilets</p>
              </div>
              <div className="text-center p-2 bg-neutral-50 dark:bg-neutral-800 rounded-lg">
                <p className="text-lg font-bold text-neutral-600">{floor.bathrooms}</p>
                <p className="text-xs text-neutral-500">Bathrooms</p>
              </div>
            </div>
            {Object.entries(floor.specialRooms).some(([_, v]) => v) && (
              <div className="flex flex-wrap gap-2">
                {floor.specialRooms.wardenRoom && <span className="px-2 py-1 bg-purple-100 text-purple-700 rounded-full text-xs">Warden Room</span>}
                {floor.specialRooms.rtRoom && <span className="px-2 py-1 bg-indigo-100 text-indigo-700 rounded-full text-xs">RT Room</span>}
                {floor.specialRooms.sickRoom && <span className="px-2 py-1 bg-red-100 text-red-700 rounded-full text-xs">Sick Room</span>}
                {floor.specialRooms.guestRoom && <span className="px-2 py-1 bg-orange-100 text-orange-700 rounded-full text-xs">Guest Room</span>}
                {floor.specialRooms.readingRoom && <span className="px-2 py-1 bg-teal-100 text-teal-700 rounded-full text-xs">Reading Room</span>}
                {floor.specialRooms.commonRoom && <span className="px-2 py-1 bg-cyan-100 text-cyan-700 rounded-full text-xs">Common Room</span>}
              </div>
            )}
          </CardContent>
        </Card>
      ))}
    </div>
  );
};

const ContactsTab: React.FC<{ contacts: HostelContact[] }> = ({ contacts }) => {
  if (contacts.length === 0) {
    return (
      <div className="text-center py-12">
        <Icons.Users className="w-12 h-12 mx-auto text-neutral-300 dark:text-neutral-600 mb-4" />
        <p className="text-neutral-500">No contact information available</p>
      </div>
    );
  }

  return (
    <div className="grid md:grid-cols-2 gap-4">
      {contacts.map((contact) => (
        <Card key={contact.id}>
          <CardContent className="p-4">
            <div className="flex items-start gap-4">
              <div className="w-12 h-12 bg-primary-100 dark:bg-primary-900/30 rounded-full flex items-center justify-center flex-shrink-0">
                <Icons.User className="w-6 h-6 text-primary-600" />
              </div>
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <h4 className="font-semibold text-neutral-900 dark:text-white">{contact.name}</h4>
                  {contact.isPrimary && <span className="px-2 py-0.5 bg-primary-100 text-primary-700 rounded-full text-xs">Primary</span>}
                </div>
                <p className="text-sm text-primary-600 font-medium mb-2">{contact.type}</p>
                {contact.designation && <p className="text-sm text-neutral-500 mb-2">{contact.designation}</p>}
                {contact.department && <p className="text-sm text-neutral-500 mb-2">{contact.department}</p>}
                <div className="space-y-1">
                  <div className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400">
                    <Icons.Phone className="w-4 h-4" />
                    <span>{contact.phone}</span>
                  </div>
                  <div className="flex items-center gap-2 text-sm text-neutral-600 dark:text-neutral-400">
                    <Icons.Mail className="w-4 h-4" />
                    <span className="truncate">{contact.email}</span>
                  </div>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};

const AmenitiesTab: React.FC<{ amenities: HostelAmenity[] }> = ({ amenities }) => {
  if (amenities.length === 0) {
    return (
      <div className="text-center py-12">
        <Icons.Star className="w-12 h-12 mx-auto text-neutral-300 dark:text-neutral-600 mb-4" />
        <p className="text-neutral-500">No amenities information available</p>
      </div>
    );
  }

  const categoryIcons: Record<string, React.ReactNode> = {
    Room: <Icons.Bed className="w-5 h-5" />,
    Common: <Icons.Users className="w-5 h-5" />,
    Sports: <Icons.Activity className="w-5 h-5" />,
    Food: <Icons.Coffee className="w-5 h-5" />,
    Security: <Icons.Shield className="w-5 h-5" />,
    Technology: <Icons.Wifi className="w-5 h-5" />,
    Health: <Icons.Heart className="w-5 h-5" />,
    Services: <Icons.Wrench className="w-5 h-5" />,
    Outdoor: <Icons.Sun className="w-5 h-5" />,
  };

  const categoryColors: Record<string, string> = {
    Room: 'bg-blue-100 text-blue-600',
    Common: 'bg-green-100 text-green-600',
    Sports: 'bg-orange-100 text-orange-600',
    Food: 'bg-amber-100 text-amber-600',
    Security: 'bg-red-100 text-red-600',
    Technology: 'bg-purple-100 text-purple-600',
    Health: 'bg-pink-100 text-pink-600',
    Services: 'bg-indigo-100 text-indigo-600',
    Outdoor: 'bg-teal-100 text-teal-600',
  };

  return (
    <div className="grid md:grid-cols-2 gap-4">
      {amenities.map((amenity, idx) => (
        <Card key={idx}>
          <CardContent className="p-4">
            <div className="flex items-center gap-3 mb-3">
              <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${categoryColors[amenity.category] || 'bg-neutral-100 text-neutral-600'}`}>
                {categoryIcons[amenity.category] || <Icons.Star className="w-5 h-5" />}
              </div>
              <h4 className="font-semibold text-neutral-900 dark:text-white">{amenity.category}</h4>
            </div>
            <div className="flex flex-wrap gap-2">
              {amenity.items.map((item, i) => (
                <span key={i} className="px-3 py-1 bg-neutral-100 dark:bg-neutral-800 text-neutral-700 dark:text-neutral-300 rounded-full text-sm">
                  {item}
                </span>
              ))}
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};

const ImageLightbox: React.FC<{ src: string; title: string; onClose: () => void }> = ({ src, title, onClose }) => (
  <div className="fixed inset-0 bg-black/95 z-[100] flex items-center justify-center p-4" onClick={onClose}>
    <button 
      onClick={onClose}
      className="absolute top-4 right-4 w-12 h-12 bg-white/10 hover:bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center text-white transition-colors z-10"
    >
      <Icons.X className="w-6 h-6" />
    </button>
    <div className="max-w-[90vw] max-h-[90vh] relative" onClick={(e) => e.stopPropagation()}>
      <img src={src} alt={title} className="max-w-full max-h-[85vh] object-contain rounded-lg shadow-2xl" />
      {title && (
        <p className="text-white text-center mt-4 text-lg font-medium">{title}</p>
      )}
    </div>
  </div>
);

const GalleryTab: React.FC<{ hostelId?: string }> = ({ hostelId }) => {
  const [images, setImages] = useState<{ imageid: string; title: string; imageurl: string; category: string }[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [lightboxImage, setLightboxImage] = useState<{ src: string; title: string } | null>(null);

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
          // Handle wrapped responses
          const data = Array.isArray(jsonData) ? jsonData : (jsonData?.data || []);
          setImages(data);
        }
      } catch (error) {
        console.error('Failed to fetch gallery:', error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchGallery();
  }, [hostelId]);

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
        <p className="text-sm text-neutral-400 mt-2">Images can be added through the admin edit panel</p>
      </div>
    );
  }

  const getImageUrl = (url: string) => url.startsWith('/objects') ? url : `/objects/${url}`;

  return (
    <>
      {lightboxImage && (
        <ImageLightbox 
          src={lightboxImage.src} 
          title={lightboxImage.title} 
          onClose={() => setLightboxImage(null)} 
        />
      )}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {images.map((image) => (
          <div 
            key={image.imageid} 
            className="relative rounded-xl overflow-hidden group aspect-video bg-neutral-100 dark:bg-neutral-800 cursor-pointer"
            onClick={() => setLightboxImage({ src: getImageUrl(image.imageurl), title: image.title })}
          >
            <img
              src={getImageUrl(image.imageurl)}
              alt={image.title || 'Gallery image'}
              className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <Icons.ZoomIn className="w-8 h-8 text-white" />
              <p className="absolute bottom-2 left-2 right-2 text-white text-sm font-medium truncate">{image.title}</p>
            </div>
          </div>
        ))}
      </div>
    </>
  );
};

interface Approver {
  approverid: string;
  hostelid: string;
  userid: string;
  approvallevel: number;
  firstname: string;
  lastname: string;
  email: string;
  fullname: string;
}

interface AvailableUser {
  userid: string;
  firstname: string;
  lastname: string;
  email: string;
  fullname: string;
}

const APPROVAL_LEVEL_NAMES = [
  { level: 1, name: 'Inviting Staff', description: 'First level - Staff who invite guests' },
  { level: 2, name: 'Reporting Authority', description: 'Second level - Department heads or supervisors' },
  { level: 3, name: 'Hostel Administration', description: 'Final level - Hostel admin approval' },
];

const ApproversTab: React.FC<{ hostelId?: string }> = ({ hostelId }) => {
  const [approvers, setApprovers] = useState<Approver[]>([]);
  const [availableUsers, setAvailableUsers] = useState<AvailableUser[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [addingLevel, setAddingLevel] = useState<number | null>(null);
  const [selectedUserId, setSelectedUserId] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showDropdown, setShowDropdown] = useState<boolean>(false);

  useEffect(() => {
    if (hostelId) {
      fetchApprovers();
      fetchAvailableUsers();
    }
  }, [hostelId]);

  const fetchApprovers = async () => {
    try {
      const response = await authFetch(`/api/v1/hostels/${hostelId}/approvers`);
      const jsonData = await response.json();
      // Handle wrapped responses
      const data = Array.isArray(jsonData) ? jsonData : (jsonData?.data || []);
      setApprovers(data);
    } catch (error) {
      console.error('Failed to fetch approvers:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchAvailableUsers = async () => {
    try {
      const response = await authFetch('/api/v1/users/available-approvers');
      const jsonData = await response.json();
      // Handle wrapped responses
      const data = Array.isArray(jsonData) ? jsonData : (jsonData?.data || []);
      setAvailableUsers(data);
    } catch (error) {
      console.error('Failed to fetch available users:', error);
    }
  };

  const handleAddApprover = async (level: number) => {
    if (!selectedUserId) return;

    try {
      const response = await authFetch(`/api/v1/hostels/${hostelId}/approvers`, {
        method: 'POST',
        body: JSON.stringify({ userId: selectedUserId, approvalLevel: level }),
      });
      
      if (response.ok) {
        fetchApprovers();
        setAddingLevel(null);
        setSelectedUserId('');
        setSearchQuery('');
        setShowDropdown(false);
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to add approver');
      }
    } catch (error) {
      console.error('Failed to add approver:', error);
    }
  };

  const handleRemoveApprover = async (approverId: string) => {
    if (!confirm('Are you sure you want to remove this approver?')) return;

    try {
      const response = await authFetch(`/api/v1/hostels/${hostelId}/approvers/${approverId}`, {
        method: 'DELETE',
      });
      
      if (response.ok) {
        fetchApprovers();
      } else {
        const error = await response.json();
        alert(error.error || 'Failed to remove approver');
      }
    } catch (error) {
      console.error('Failed to remove approver:', error);
    }
  };

  const getApproversByLevel = (level: number) => {
    return approvers.filter(a => a.approvallevel === level);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="text-center mb-6">
        <h3 className="text-lg font-semibold text-neutral-900 dark:text-white mb-2">Approval Workflow</h3>
        <p className="text-sm text-neutral-500">Configure approvers for each level of the booking approval process</p>
      </div>

      {APPROVAL_LEVEL_NAMES.map((levelInfo) => {
        const levelApprovers = getApproversByLevel(levelInfo.level);
        const isAdding = addingLevel === levelInfo.level;
        
        return (
          <Card key={levelInfo.level} className="overflow-hidden">
            <div className={`px-4 py-3 border-b border-neutral-200 dark:border-neutral-700 ${
              levelInfo.level === 1 ? 'bg-blue-50 dark:bg-blue-900/20' :
              levelInfo.level === 2 ? 'bg-amber-50 dark:bg-amber-900/20' :
              'bg-emerald-50 dark:bg-emerald-900/20'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-white font-bold ${
                    levelInfo.level === 1 ? 'bg-blue-500' :
                    levelInfo.level === 2 ? 'bg-amber-500' :
                    'bg-emerald-500'
                  }`}>
                    {levelInfo.level}
                  </div>
                  <div>
                    <h4 className="font-semibold text-neutral-900 dark:text-white">{levelInfo.name}</h4>
                    <p className="text-xs text-neutral-500">{levelInfo.description}</p>
                  </div>
                </div>
                <Badge variant={levelApprovers.length > 0 ? 'success' : 'error'} size="sm">
                  {levelApprovers.length} {levelApprovers.length === 1 ? 'Approver' : 'Approvers'}
                </Badge>
              </div>
            </div>
            
            <CardContent className="p-4">
              {levelApprovers.length === 0 ? (
                <div className="text-center py-4 text-neutral-500">
                  <Icons.User className="w-8 h-8 mx-auto mb-2 opacity-50" />
                  <p className="text-sm">No approvers assigned</p>
                </div>
              ) : (
                <div className="space-y-2 mb-4">
                  {levelApprovers.map((approver) => (
                    <div 
                      key={approver.approverid}
                      className="flex items-center justify-between p-3 bg-neutral-50 dark:bg-neutral-800 rounded-lg"
                    >
                      <div className="flex items-center gap-3">
                        <Avatar name={approver.fullname} size="sm" />
                        <div>
                          <p className="font-medium text-neutral-900 dark:text-white">{approver.fullname}</p>
                          <p className="text-xs text-neutral-500">{approver.email}</p>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-red-500 hover:text-red-700 hover:bg-red-50"
                        onClick={() => handleRemoveApprover(approver.approverid)}
                      >
                        <Icons.Trash className="w-4 h-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
              
              {isAdding ? (
                <div className="p-3 bg-primary-50 dark:bg-primary-900/20 rounded-lg">
                  <div className="relative mb-2">
                    <div className="relative">
                      <Icons.Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
                      <input
                        type="text"
                        placeholder="Search by name or email..."
                        value={searchQuery}
                        onChange={(e) => {
                          setSearchQuery(e.target.value);
                          setShowDropdown(true);
                          setSelectedUserId('');
                        }}
                        onFocus={() => setShowDropdown(true)}
                        className="w-full pl-10 pr-3 py-2 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg text-sm focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                      />
                    </div>
                    
                    {showDropdown && (
                      <div className="absolute z-10 w-full mt-1 bg-white dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 rounded-lg shadow-lg max-h-48 overflow-y-auto">
                        {availableUsers
                          .filter(u => !levelApprovers.some(a => a.userid === u.userid))
                          .filter(u => 
                            searchQuery === '' ||
                            u.fullname.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            u.email.toLowerCase().includes(searchQuery.toLowerCase())
                          )
                          .map((user) => (
                            <button
                              key={user.userid}
                              type="button"
                              onClick={() => {
                                setSelectedUserId(user.userid);
                                setSearchQuery(user.fullname);
                                setShowDropdown(false);
                              }}
                              className={`w-full px-3 py-2 text-left hover:bg-primary-50 dark:hover:bg-primary-900/30 flex items-center gap-3 ${
                                selectedUserId === user.userid ? 'bg-primary-100 dark:bg-primary-900/50' : ''
                              }`}
                            >
                              <Avatar name={user.fullname} size="sm" />
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium text-neutral-900 dark:text-white truncate">{user.fullname}</p>
                                <p className="text-xs text-neutral-500 truncate">{user.email}</p>
                              </div>
                            </button>
                          ))
                        }
                        {availableUsers
                          .filter(u => !levelApprovers.some(a => a.userid === u.userid))
                          .filter(u => 
                            searchQuery === '' ||
                            u.fullname.toLowerCase().includes(searchQuery.toLowerCase()) ||
                            u.email.toLowerCase().includes(searchQuery.toLowerCase())
                          ).length === 0 && (
                          <div className="px-3 py-4 text-center text-sm text-neutral-500">
                            No users found
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <Button 
                      size="sm" 
                      onClick={() => handleAddApprover(levelInfo.level)}
                      disabled={!selectedUserId}
                      className="flex-1"
                    >
                      <Icons.Plus className="w-4 h-4 mr-1" />
                      Add Approver
                    </Button>
                    <Button 
                      variant="ghost" 
                      size="sm" 
                      onClick={() => { 
                        setAddingLevel(null); 
                        setSelectedUserId(''); 
                        setSearchQuery('');
                        setShowDropdown(false);
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              ) : (
                <Button
                  variant="outline"
                  size="sm"
                  className="w-full"
                  onClick={() => setAddingLevel(levelInfo.level)}
                >
                  <Icons.Plus className="w-4 h-4 mr-2" />
                  Add Approver
                </Button>
              )}
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
};

const NoticesTab: React.FC<{ notices: HostelNotice[] }> = ({ notices }) => {
  if (notices.length === 0) {
    return (
      <div className="text-center py-12">
        <Icons.Bell className="w-12 h-12 mx-auto text-neutral-300 dark:text-neutral-600 mb-4" />
        <p className="text-neutral-500">No notices available</p>
      </div>
    );
  }

  const getNoticeColor = (type: string) => {
    switch (type) {
      case 'Urgent': return 'bg-red-100 text-red-700 border-red-200';
      case 'Important': return 'bg-amber-100 text-amber-700 border-amber-200';
      default: return 'bg-blue-100 text-blue-700 border-blue-200';
    }
  };

  return (
    <div className="space-y-4">
      {notices.map((notice) => (
        <Card key={notice.id} className={notice.isPinned ? 'border-2 border-primary-300' : ''}>
          <CardContent className="p-4">
            <div className="flex items-start gap-3">
              {notice.isPinned && <Icons.Pin className="w-5 h-5 text-primary-500 flex-shrink-0 mt-0.5" />}
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <h4 className="font-semibold text-neutral-900 dark:text-white">{notice.title}</h4>
                  <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${getNoticeColor(notice.type)}`}>
                    {notice.type}
                  </span>
                </div>
                <p className="text-neutral-600 dark:text-neutral-400 text-sm mb-2">{notice.content}</p>
                <p className="text-xs text-neutral-400">Published: {new Date(notice.publishDate).toLocaleDateString()}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );
};

export default HostelsPage;
