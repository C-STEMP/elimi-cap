"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { FiArrowLeft, FiArrowRight } from "react-icons/fi";
import { Input } from "@/src/components/ui/input";
import { Select } from "@/src/components/ui/select";
import { DatePicker } from "@/src/components/ui/date-picker";
import { PhoneInput } from "@/src/components/ui/phone-input";
import { Button } from "@/src/components/ui/button";
import { useToast } from "@/src/components/ui/toast";
import { InfoIcon } from "@/src/components/ui/info-icon";
import { useCountryStateCity } from "@/src/lib/hooks/useCountryStateCity";
import { ASSESSMENT_CENTRE_ROUTES } from "@/features/assessment-centre/utils/centreRoutes";

import { formatToIsoDate } from "@/src/lib/validation";
import { toApiPhoneNumber, toPhoneInputValue } from "@/src/lib/utils/phone";
import { useOnboarding } from "@/features/assessment-centre/features/Onboarding/hooks";
import { useAppDispatch, useAppSelector } from "@/src/store/hooks";
import { setCentrePersonalInfo } from "@/src/store/slices/onboardingSlice";

export const CenterPersonalInfo: React.FC = () => {
  const router = useRouter();
  const dispatch = useAppDispatch();
  const { toast } = useToast();
  const { getOnboarding, saveOnboarding } = useOnboarding();
  const authUser = useAppSelector((s) => s.auth.user);
  const savedCentrePersonalInfo = useAppSelector(
    (s) => s.onboarding.centrePersonalInfo,
  );

  const [form, setForm] = useState({
    firstName: savedCentrePersonalInfo.firstName || "",
    lastName: savedCentrePersonalInfo.lastName || "",
    middleName: savedCentrePersonalInfo.middleName || "",
    dob: savedCentrePersonalInfo.dob || "",
    gender: savedCentrePersonalInfo.gender || "",
    nationality: savedCentrePersonalInfo.nationality || "",
    email: savedCentrePersonalInfo.email || authUser?.email || "",
    phoneNumber: savedCentrePersonalInfo.phoneNumber || "",
    country: savedCentrePersonalInfo.country || "Nigeria",
    state: savedCentrePersonalInfo.state || "",
    lga: savedCentrePersonalInfo.lga || "",
    streetAddress: savedCentrePersonalInfo.streetAddress || "",
  });

  const {
    countries,
    states,
    cities,
    resolvedCountryCode,
    isLoadingStates,
    isLoadingLgas,
  } = useCountryStateCity(form.country, form.state);

  const [errors, setErrors] = useState<Record<string, string>>({});

  // Hydrate from API when getOnboarding completes
  React.useEffect(() => {
    if (getOnboarding.data?.data) {
      const apiData = getOnboarding.data.data as any;
      const owner = apiData?.owner;
      const personalDetails = owner?.personalDetails;
      const contactInfo = owner?.contactInformation;
      const resAddr = owner?.residentialAddress;

      if (owner || personalDetails || contactInfo || resAddr) {
        const next = {
          firstName: personalDetails?.firstName || form.firstName || "",
          lastName: personalDetails?.lastName || form.lastName || "",
          middleName: personalDetails?.middleName || form.middleName || "",
          dob: personalDetails?.dob || form.dob || "",
          gender: personalDetails?.gender || form.gender || "",
          nationality: personalDetails?.nationality || form.nationality || "",
          email: contactInfo?.emailAddress || form.email || authUser?.email || "",
          phoneNumber: toPhoneInputValue(contactInfo?.phoneNumber) || form.phoneNumber || "",
          country: resAddr?.country || form.country || "Nigeria",
          state: resAddr?.state || form.state || "",
          lga: resAddr?.lga || form.lga || "",
          streetAddress: resAddr?.address || form.streetAddress || "",
        };
        setForm(next);
        dispatch(setCentrePersonalInfo(next));
      }
    } else if (authUser?.email && !form.email) {
      setForm((prev) => ({ ...prev, email: authUser.email || "" }));
      dispatch(setCentrePersonalInfo({ email: authUser.email }));
    }
  }, [getOnboarding.data, authUser?.email, dispatch]);

  const update = (field: keyof typeof form, value: string) => {
    const updatedValues: Partial<typeof form> = { [field]: value };
    if (field === "country" && form.country !== value) {
      updatedValues.state = "";
      updatedValues.lga = "";
    }
    if (field === "state" && form.state !== value) {
      updatedValues.lga = "";
    }

    setForm((prev) => ({ ...prev, ...updatedValues }));
    dispatch(setCentrePersonalInfo(updatedValues));
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
    }
  };


  const validate = () => {
    let valid = true;
    const newErrors: Record<string, string> = {};

    const effectiveEmail = form.email.trim() || authUser?.email?.trim() || "";

    if (!form.firstName.trim()) {
      newErrors.firstName = "First Name is required";
      valid = false;
    }
    if (!form.lastName.trim()) {
      newErrors.lastName = "Last Name is required";
      valid = false;
    }
    if (!form.dob) {
      newErrors.dob = "Date Of Birth is required";
      valid = false;
    }
    if (!form.gender) {
      newErrors.gender = "Gender is required";
      valid = false;
    }
    if (!form.nationality) {
      newErrors.nationality = "Nationality is required";
      valid = false;
    }
    if (!effectiveEmail) {
      newErrors.email = "Email Address is required";
      valid = false;
    }
    if (!form.phoneNumber.trim()) {
      newErrors.phoneNumber = "Phone Number is required";
      valid = false;
    }
    if (!form.country) {
      newErrors.country = "Country is required";
      valid = false;
    }
    if (!form.state) {
      newErrors.state = "State is required";
      valid = false;
    }
    if (!form.lga) {
      newErrors.lga = "LGA is required";
      valid = false;
    }
    if (!form.streetAddress.trim()) {
      newErrors.streetAddress = "Address is required";
      valid = false;
    }

    setErrors(newErrors);
    return valid;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validate()) {
      toast({
        type: "error",
        title: "Missing Required Fields",
        description:
          "Please fill in all required fields for Centre Manager Information.",
      });
      return;
    }

    const effectiveEmail = form.email.trim() || authUser?.email?.trim() || "";

    saveOnboarding.mutate(
      {
        owner: {
          personalDetails: {
            firstName: form.firstName,
            lastName: form.lastName,
            middleName: form.middleName?.trim() || undefined,
            dob: formatToIsoDate(form.dob),
            gender: form.gender,
            nationality: form.nationality,
          },
          contactInformation: {
            emailAddress: effectiveEmail,
            phoneNumber: toApiPhoneNumber(form.phoneNumber),
          },
          residentialAddress: {
            country: form.country,
            state: form.state,
            lga: form.lga,
            address: form.streetAddress,
          },
        },
      },
      {
        onSettled: () => {
          router.push(ASSESSMENT_CENTRE_ROUTES.onboarding.verifyIdentity);
        },
      },
    );
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: "easeOut" }}
      className="w-full flex flex-col gap-6 select-text max-w-2xl mx-auto"
    >
      <form onSubmit={handleSubmit} className="w-full flex flex-col gap-6">
        <div className="flex flex-col">
          <div className="w-full max-w-109.75 flex justify-start mb-6">
            <div className="w-46.5 h-2.5 bg-primary-solid/15 rounded-[10px] overflow-hidden">
              <div className="w-2/3 h-full bg-primary-solid rounded-[10px] transition-all duration-300" />
            </div>
          </div>

          <div className="flex flex-col gap-1 pt-1">
            <h1 className="text-2xl xl:text-3xl font-extrabold tracking-tight text-neutral-primary">
              Centre Manager Information
            </h1>
            <p className="text-neutral-secondary text-xs sm:text-sm font-normal mt-1">
              Collect essential information about the centre manager.
            </p>
          </div>
        </div>

        {/* Centre Owner Details Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <Input
            label={
              <span>
                First Name<span className="text-primary-solid ml-0.5">*</span>
              </span>
            }
            type="text"
            placeholder="First name"
            value={form.firstName}
            error={errors.firstName}
            onChange={(e) => update("firstName", e.target.value)}
          />

          <Input
            label={
              <span>
                Last Name<span className="text-primary-solid ml-0.5">*</span>
              </span>
            }
            type="text"
            placeholder="Surname"
            value={form.lastName}
            error={errors.lastName}
            onChange={(e) => update("lastName", e.target.value)}
          />

          <Input
            label="Middle Name"
            type="text"
            placeholder="Other names"
            value={form.middleName}
            onChange={(e) => update("middleName", e.target.value)}
          />

          <DatePicker
            label={
              <span>
                Date Of Birth
                <span className="text-primary-solid ml-0.5">*</span>
              </span>
            }
            placeholder="dd/mm/yyyy"
            minAge={14}
            maxYear={new Date().getFullYear() - 14}
            value={form.dob}
            error={errors.dob}
            onChange={(val) => update("dob", val)}
          />

          <Select
            label={
              <span>
                Gender<span className="text-primary-solid ml-0.5">*</span>
              </span>
            }
            placeholder="Select"
            options={["Male", "Female", "Prefer not to say"]}
            value={form.gender}
            error={errors.gender}
            onChange={(e) => update("gender", e.target.value)}
          />

          <Select
            label={
              <span>
                Nationality<span className="text-primary-solid ml-0.5">*</span>
              </span>
            }
            placeholder="Select"
            options={countries}
            value={form.nationality}
            error={errors.nationality}
            onChange={(e) => update("nationality", e.target.value)}
          />
        </div>

        {/* Section 2: Contact Information */}
        <div className="flex flex-col gap-4 mt-2">
          <h2 className="text-base sm:text-lg font-bold text-neutral-primary flex items-center gap-1.5">
            Contact Information <InfoIcon sectionName="Contact Information" />
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label={
                <span>
                  Email Address
                  <span className="text-primary-solid ml-0.5">*</span>
                </span>
              }
              type="email"
              placeholder="yourname@email.com"
              value={form.email || authUser?.email || ""}
              disabled={true}
              className="bg-gray-100/70 cursor-not-allowed opacity-80"
              helperText="Auto-filled from your registered account email."
            />

            <PhoneInput
              label={
                <span>
                  Phone Number
                  <span className="text-primary-solid ml-0.5">*</span>
                </span>
              }
              value={form.phoneNumber}
              onChange={(v) => update("phoneNumber", v)}
              onCountryChange={(cName) => {
                update("country", cName);
                if (!form.nationality) update("nationality", cName);
              }}
              error={errors.phoneNumber}
              country={
                resolvedCountryCode ? resolvedCountryCode.toLowerCase() : "ng"
              }
            />
          </div>
        </div>

        {/* Section 3: Residential Address */}
        <div className="flex flex-col gap-4 mt-2">
          <h2 className="text-base sm:text-lg font-bold text-neutral-primary flex items-center gap-1.5">
            Residential Address <InfoIcon sectionName="Residential Address" />
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label={
                <span>
                  Country<span className="text-primary-solid ml-0.5">*</span>
                </span>
              }
              placeholder="Select country"
              options={countries}
              value={form.country}
              error={errors.country}
              onChange={(e) => update("country", e.target.value)}
            />

            <Select
              label={
                <span>
                  State of Residence
                  <span className="text-primary-solid ml-0.5">*</span>
                </span>
              }
              placeholder={
                isLoadingStates
                  ? "Loading states..."
                  : form.country
                    ? "Select state"
                    : "Select country first"
              }
              options={states}
              value={form.state}
              error={errors.state}
              disabled={isLoadingStates || !form.country || states.length === 0}
              onChange={(e) => update("state", e.target.value)}
            />

            <Select
              label={
                <span>
                  Local Government Area (LGA)
                  <span className="text-primary-solid ml-0.5">*</span>
                </span>
              }
              placeholder={
                isLoadingLgas
                  ? "Loading LGAs..."
                  : form.state
                    ? "Select city / LGA"
                    : "Select state first"
              }
              options={cities}
              value={form.lga}
              error={errors.lga}
              disabled={isLoadingLgas || !form.state || cities.length === 0}
              onChange={(e) => update("lga", e.target.value)}
            />

            <Input
              label={
                <span>
                  Address
                  <span className="text-primary-solid ml-0.5">*</span>
                </span>
              }
              type="text"
              placeholder="Address"
              value={form.streetAddress}
              error={errors.streetAddress}
              onChange={(e) => update("streetAddress", e.target.value)}
            />
          </div>
        </div>

        {/* Bottom Actions */}
        <div className="flex items-center justify-between mt-6 pt-4 border-t border-gray-100">
          <button
            type="button"
            onClick={() =>
              router.push(ASSESSMENT_CENTRE_ROUTES.onboarding.centerInfo)
            }
            className="flex items-center gap-2 text-neutral-secondary hover:text-neutral-primary font-semibold text-sm transition-colors cursor-pointer select-none focus:outline-none"
          >
            <FiArrowLeft className="w-4 h-4" />
            Back
          </button>

          <Button
            type="submit"
            variant="amber"
            size="md"
            rightIcon={<FiArrowRight className="w-4.5 h-4.5" />}
            className="px-8 h-11 text-white font-bold text-sm rounded-xl shadow-lg cursor-pointer whitespace-nowrap"
          >
            Verify Identity
          </Button>
        </div>
      </form>
    </motion.div>
  );
};
