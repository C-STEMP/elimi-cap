"use client";

import * as React from "react";
import PhoneInputReact from "react-phone-input-2";
import "react-phone-input-2/lib/style.css";
import { dedupeLeadingDialCode } from "@/src/lib/utils/phone";

const COUNTRY_NAME_TO_ISO2: Record<string, string> = {
  nigeria: "ng",
  ghana: "gh",
  kenya: "ke",
  "south africa": "za",
  "united kingdom": "gb",
  uk: "gb",
  "united states": "us",
  usa: "us",
  canada: "ca",
  cameroon: "cm",
  uganda: "ug",
  tanzania: "tz",
  benin: "bj",
  togo: "tg",
  senegal: "sn",
  "sierra leone": "sl",
  liberia: "lr",
  gambia: "gm",
  rwanda: "rw",
  ethiopia: "et",
  egypt: "eg",
};

function normalizeIso2Country(input?: string): string {
  const clean = (input || "").trim().toLowerCase();
  if (!clean) return "ng";
  if (/^[a-z]{2}$/.test(clean)) return clean;
  return COUNTRY_NAME_TO_ISO2[clean] || "ng";
}

export interface PhoneInputProps {
  label?: React.ReactNode;
  value?: string;
  onChange?: (value: string) => void;
  onCountryChange?: (countryName: string, countryData?: any) => void;
  error?: string;
  helperText?: React.ReactNode;
  placeholder?: string;
  disabled?: boolean;
  maxLength?: number;
  containerClassName?: string;
  className?: string;
  id?: string;
  name?: string;
  country?: string;
  defaultCountry?: string;
  preferredCountries?: string[];
}

export const PhoneInput: React.FC<PhoneInputProps> = ({
  label,
  value = "",
  onChange,
  onCountryChange,
  error,
  helperText,
  placeholder = "000000000",
  disabled = false,
  maxLength = 20,
  containerClassName = "",
  className = "",
  id,
  name,
  country = "ng",
  defaultCountry,
  preferredCountries = [],
}) => {
  const inputId = id || React.useId();
  const activeCountry = normalizeIso2Country(defaultCountry || country || "ng");

  // Strip leading + and collapse any duplicated dial code for react-phone-input-2
  const formattedValue = value ? dedupeLeadingDialCode(value) : "";

  return (
    <div
      suppressHydrationWarning
      className={`flex flex-col gap-1.5 w-full ${containerClassName}`}
    >
      {label && (
        <label
          suppressHydrationWarning
          htmlFor={inputId}
          className="font-sans text-text-dark font-medium text-xs xl:text-sm leading-[1.4] select-none"
        >
          {label}
        </label>
      )}

      <div
        suppressHydrationWarning
        className={`
          relative w-full flex items-center h-11 xl:h-12
          bg-input-bg border rounded-radius-200
          transition-all duration-200 ease-in-out
          ${
            error
              ? "border-primary-solid ring-2 ring-border-secondary"
              : "border-transparent focus-within:border-primary-solid/40 focus-within:ring-2 focus-within:ring-primary-solid/10"
          }
          ${disabled ? "opacity-50 cursor-not-allowed" : ""}
          phone-input-wrapper
        `}
      >
        <PhoneInputReact
          country={activeCountry}
          preferredCountries={preferredCountries}
          value={formattedValue}
          onChange={(val: string, countryData: any) => {
            const dialCode =
              countryData && typeof countryData.dialCode === "string"
                ? countryData.dialCode
                : undefined;
            const cleanVal = val ? dedupeLeadingDialCode(val, dialCode) : "";
            onChange?.(cleanVal ? `+${cleanVal}` : "");
            if (countryData && countryData.name) {
              const rawName = countryData.name || "";
              const cleanName = rawName.split(" (")[0].trim();
              onCountryChange?.(cleanName, countryData);
            }
          }}
          disabled={disabled}
          placeholder={placeholder}
          enableLongNumbers={true}
          countryCodeEditable={false}
          inputProps={{
            id: inputId,
            name: name || "phone",
            autoComplete: "tel",
            type: "tel",
            maxLength,
          }}
          containerClass="!w-full !h-full !bg-transparent"
          inputClass="!w-full !h-full !bg-transparent !border-0 !text-text-dark !text-xs xl:!text-sm !font-normal focus:!outline-none"
          buttonClass="!bg-transparent !border-0 !rounded-l-radius-200 !px-2 hover:!bg-black/5"
          dropdownClass="!bg-white !text-text-dark !rounded-xl !shadow-xl !border-gray-100"
        />
      </div>

      {error && (
        <span
          suppressHydrationWarning
          className="text-primary-solid text-xs font-semibold leading-[1.4] transition-all duration-200 animate-fadeIn"
        >
          {error}
        </span>
      )}
      {!error && helperText && (
        <div
          suppressHydrationWarning
          className="text-neutral-secondary text-xs leading-[1.4]"
        >
          {helperText}
        </div>
      )}
    </div>
  );
};

PhoneInput.displayName = "PhoneInput";
