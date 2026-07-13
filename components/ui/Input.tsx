// components/ui/Input.tsx
import React from 'react';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
}

const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ label, className = '', ...props }, ref) => {
    return (
      <div className="flex flex-col">
        <label className="mb-1 text-sm font-medium text-gray-700 dark:text-gray-300">{label}</label>
        <input
          ref={ref}
          className={`input-field ${className}`}
          {...props}
        />
      </div>
    );
  }
);
Input.displayName = 'Input';
export default Input;