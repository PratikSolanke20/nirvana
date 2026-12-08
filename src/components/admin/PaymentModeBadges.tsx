import React from 'react';
import { PaymentMethod } from '../../types';

export interface PaymentBrandOption {
  mode: PaymentMethod;
  label: string;
  tagline: string;
  badgeText: string;
  cardClass: string;
  badgeClass: string;
}

export const PAYMENT_BRAND_OPTIONS: PaymentBrandOption[] = [
  {
    mode: 'Cash',
    label: 'Cash',
    tagline: 'Counter Cash',
    badgeText: '₹',
    cardClass:
      'from-emerald-50 to-emerald-100/80 border-emerald-300 text-emerald-950 hover:border-emerald-500',
    badgeClass: 'bg-emerald-600 text-white',
  },
  {
    mode: 'UPI',
    label: 'UPI',
    tagline: 'GPay / PhonePe',
    badgeText: 'UPI',
    cardClass:
      'from-[#EBF3FE] to-[#DCEBFC] border-[#8DB9F0] text-[#1E3A6D] hover:border-[#4E7FD9]',
    badgeClass: 'bg-[#4E7FD9] text-white',
  },
  {
    mode: 'Zomato',
    label: 'Zomato',
    tagline: 'Online Partner',
    badgeText: 'Z',
    cardClass:
      'from-rose-50 to-red-100/80 border-rose-300 text-rose-950 hover:border-rose-500',
    badgeClass: 'bg-[#E23744] text-white',
  },
  {
    mode: 'Swiggy',
    label: 'Swiggy',
    tagline: 'Online Partner',
    badgeText: 'S',
    cardClass:
      'from-orange-50 to-amber-100/80 border-orange-300 text-orange-950 hover:border-orange-500',
    badgeClass: 'bg-[#FC8019] text-white',
  },
  {
    mode: 'Uber Eats',
    label: 'Uber Eats',
    tagline: 'Delivery App',
    badgeText: 'UE',
    cardClass:
      'from-teal-50 to-emerald-100/75 border-teal-300 text-teal-950 hover:border-teal-600',
    badgeClass: 'bg-[#06C167] text-white',
  },
];
