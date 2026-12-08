import React from 'react';
import { DietaryType } from '../../types';

export const DietaryIndicator: React.FC<{ type: DietaryType }> = ({ type }) => {
  if (type === 'beverage') {
    return (
      <span
        title="Beverage"
        className="inline-flex h-4 w-4 items-center justify-center rounded border border-[#8DB9F0] bg-[#8DB9F0]/15"
      >
        <span className="h-2 w-2 rounded-full bg-[#3A8DDE]" />
      </span>
    );
  }
  const color =
    type === 'veg' ? '#16A34A' : type === 'egg' ? '#D97706' : '#DC2626';
  return (
    <span
      title={type === 'veg' ? 'Vegetarian' : type === 'egg' ? 'Contains Egg' : 'Non-Vegetarian'}
      className="inline-flex h-4 w-4 items-center justify-center rounded-[4px] border bg-white"
      style={{ borderColor: color }}
    >
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
    </span>
  );
};
