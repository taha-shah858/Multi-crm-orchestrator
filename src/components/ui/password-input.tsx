"use client";

import React, { useState, forwardRef } from "react";
import { Eye, EyeOff } from "lucide-react";

export interface PasswordInputProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  label?: string;
  error?: string;
  containerClassName?: string;
}

export const PasswordInput = forwardRef<HTMLInputElement, PasswordInputProps>(
  ({ label, error, containerClassName = "", className = "", disabled, id, ...props }, ref) => {
    const [showPassword, setShowPassword] = useState(false);
    const inputId = id || (label ? label.toLowerCase().replace(/\s+/g, "-") : undefined);

    return (
      <div className={`space-y-1.5 ${containerClassName}`}>
        {label && (
          <label
            htmlFor={inputId}
            className="block text-[12px] font-medium text-[#4B5162] font-sans"
          >
            {label}
          </label>
        )}
        <div className="relative rounded-md shadow-2xs">
          <input
            {...props}
            ref={ref}
            id={inputId}
            type={showPassword ? "text" : "password"}
            disabled={disabled}
            className={`w-full rounded-[7px] border border-[#D1D5DB] bg-white px-3 py-2 pr-10 text-[13px] text-[#0D0E11] placeholder:text-[#9CA3AF] outline-none transition-colors hover:border-[#B8BFC9] focus:border-[#4F46E5] focus:ring-2 focus:ring-[#4F46E5]/15 disabled:cursor-not-allowed disabled:bg-[#F7F8F9] disabled:text-[#6E7485] font-sans ${
              error ? "border-rose-400 focus:border-rose-500 focus:ring-rose-500/15" : ""
            } ${className}`}
          />
          <button
            type="button"
            disabled={disabled}
            onClick={() => setShowPassword((prev) => !prev)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 hover:text-slate-700 focus:outline-none transition-colors cursor-pointer disabled:cursor-not-allowed disabled:text-slate-300"
          >
            {showPassword ? (
              <EyeOff className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Eye className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>
        {error && <p className="text-xs text-red-600 font-sans">{error}</p>}
      </div>
    );
  }
);

PasswordInput.displayName = "PasswordInput";
