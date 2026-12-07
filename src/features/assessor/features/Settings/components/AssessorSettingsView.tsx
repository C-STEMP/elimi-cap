"use client";

import React, { useRef, useState } from "react";
import Image from "next/image";
import { motion } from "framer-motion";
import {
  FiCheckCircle,
  FiEye,
  FiSave,
  FiUpload,
  FiAlertCircle,
  FiFileText,
  FiRefreshCw,
  FiEdit3,
} from "react-icons/fi";
import { Input } from "@/src/components/ui/input";
import { Select } from "@/src/components/ui/select";
import { PhoneInput } from "@/src/components/ui/phone-input";
import { DatePicker } from "@/src/components/ui/date-picker";
import { Button } from "@/src/components/ui/button";
import { Avatar } from "@/src/components/ui/avatar";
import { useToast } from "@/src/components/ui/toast";
import { DeleteAccountModal } from "./DeleteAccountModal";
import { ASSETS_URL } from "@/assets";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import {Select as AntSelect} from "antd"
import {
  useGetAssessorProfileSectors,
  useUpdateAssessorProfileSectors,
  useGetAssessorProfile,
  usePatchAssessorProfile,
  useAssessorProfileSignature,
  useSetAssessorProfileSignature,
} from "@/src/features/shared/assessor/hooks";
import {
  useGetMeProfile,
  usePatchMeProfile,
} from "@/src/features/shared/account/hooks";
import { useChangePassword } from "@/src/features/shared/authentication/hooks";
import { useAssessorOnboarding } from "@/src/features/assessor/features/Onboarding/hooks/useOnboarding";
import { useCountryStateCity } from "@/src/lib/hooks/useCountryStateCity";
import { formatToIsoDate } from "@/src/lib/validation";
import { toApiPhoneNumber, toPhoneInputValue } from "@/src/lib/utils/phone";
import { useUploadFile, useResolveAssets } from "@/src/features/shared/storage/hooks";
import { updateUser } from "@/src/store/slices/authSlice";
import { setAssessorPersonalInfo } from "@/src/store/slices/onboardingSlice";
import { CameraCaptureModal } from "@/src/components/ui/camera-capture-modal";
import { FiCamera } from "react-icons/fi";
import { QUALIFICATION_OPTIONS } from "@/src/features/assessor/features/Onboarding/pages/AssessorInformation";
import {
  CertificatePreviewModal,
  CertificatePreviewData,
} from "@/src/features/shared/settings/components/CertificatePreviewModal";

export type AssessorSettingsSubTab =
  | "profile"
  | "assessor"
  | "security"
  | "delete";

export const AssessorSettingsView: React.FC = () => {
  const { toast } = useToast();
  const dispatch = useAppDispatch();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { getOnboarding } = useAssessorOnboarding();
  const { data: meProfile } = useGetMeProfile();
  const patchMeProfileMutation = usePatchMeProfile();
  const { data: assessorProfile } = useGetAssessorProfile();
  const patchAssessorProfileMutation = usePatchAssessorProfile();
  const uploadFileMutation = useUploadFile();
  const changePasswordMutation = useChangePassword();
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [previewCertificate, setPreviewCertificate] =
    useState<CertificatePreviewData | null>(null);

  const { data: assessorSignatureData, isLoading: isAssessorSigLoading } =
    useAssessorProfileSignature();
  const setAssessorSignatureMutation = useSetAssessorProfileSignature();
  const signatureFileInputRef = useRef<HTMLInputElement>(null);
  const [isUploadingSignature, setIsUploadingSignature] = useState(false);

  const assessorSigAssetIds = React.useMemo(() => {
    return assessorSignatureData?.assetId && !assessorSignatureData.url
      ? [assessorSignatureData.assetId]
      : [];
  }, [assessorSignatureData?.assetId, assessorSignatureData?.url]);

  const { data: resolvedSigAssets } = useResolveAssets(assessorSigAssetIds);

  const assessorDisplaySigUrl =
    assessorSignatureData?.url ||
    (assessorSignatureData?.assetId && resolvedSigAssets
      ? resolvedSigAssets.find((a) => a.assetId === assessorSignatureData.assetId)?.url
      : null);

  const hasAssessorSig = Boolean(
    assessorDisplaySigUrl || assessorSignatureData?.assetId,
  );

  const handleAssessorSignatureUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast({
        type: "error",
        title: "Invalid File Type",
        description: "Please upload an image file (PNG, JPG, or JPEG).",
      });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast({
        type: "error",
        title: "File Too Large",
        description: "Signature file size must be less than 5MB.",
      });
      return;
    }

    setIsUploadingSignature(true);
    try {
      const asset = await uploadFileMutation.mutateAsync({
        file,
        purpose: "signature",
      });
      if (!asset?.assetId) {
        throw new Error("Upload did not return an asset ID.");
      }
      await setAssessorSignatureMutation.mutateAsync({
        assetId: asset.assetId,
        url: asset.url,
      });
    } catch (err: any) {
      toast({
        type: "error",
        title: "Upload Failed",
        description:
          err?.message || "Failed to upload signature. Please try again.",
      });
    } finally {
      setIsUploadingSignature(false);
    }
  };

  type ReplaceableCertKind = "qaa" | "iqm" | "ev" | "rpl" | "resume";
  const replaceFileInputRef = useRef<HTMLInputElement>(null);
  const [pendingReplaceKind, setPendingReplaceKind] =
    useState<ReplaceableCertKind | null>(null);
  const [replacingKind, setReplacingKind] =
    useState<ReplaceableCertKind | null>(null);

  const triggerReplaceCertificate = (kind: ReplaceableCertKind) => {
    setPendingReplaceKind(kind);
    replaceFileInputRef.current?.click();
  };

  const handleReplaceCertificateFile = async (
    kind: ReplaceableCertKind,
    file: File,
  ) => {
    // Per CAP API AssessorSelfProfilePatch: when `certifications` is sent,
    // the resulting set must include at least one of qaa, iqm, or ev (`rpl` alone is rejected).
    const existingCerts: Partial<
      Record<"qaa" | "iqm" | "ev" | "rpl", { certificateAssetId: string }>
    > = {};
    for (const cert of assessorProfile?.certificates || []) {
      const k = (cert.kind || "").toLowerCase();
      if (
        (k === "qaa" || k === "iqm" || k === "ev" || k === "rpl") &&
        cert.assetId
      ) {
        existingCerts[k] = { certificateAssetId: cert.assetId };
      }
    }
    if (
      kind === "rpl" &&
      !existingCerts.qaa &&
      !existingCerts.iqm &&
      !existingCerts.ev
    ) {
      toast({
        type: "error",
        title: "Primary Certificate Required",
        description:
          "Please upload a QAA, IQM, or EV certificate first before adding an RPL supporting certificate.",
      });
      return;
    }

    setReplacingKind(kind);
    try {
      const asset = await uploadFileMutation.mutateAsync({
        file,
        purpose: "certificate",
      });
      if (!asset?.assetId) {
        toast({
          type: "error",
          title: "Upload Failed",
          description:
            kind === "resume"
              ? "Failed to upload CV."
              : `Failed to upload ${kind.toUpperCase()} certificate.`,
        });
        return;
      }
      await patchAssessorProfileMutation.mutateAsync(
        kind === "resume"
          ? { resumeAssetId: asset.assetId }
          : {
              certifications: {
                ...existingCerts,
                [kind]: { certificateAssetId: asset.assetId },
              },
            },
      );
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : undefined;
      toast({
        type: "error",
        title: "Upload Failed",
        description:
          msg ||
          (kind === "resume"
            ? "Failed to upload CV. Please try again."
            : `Failed to upload ${kind.toUpperCase()} certificate. Please try again.`),
      });
    } finally {
      setReplacingKind(null);
    }
  };

  const onReplaceCertificateFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    const kind = pendingReplaceKind;
    setPendingReplaceKind(null);
    if (file && kind) {
      handleReplaceCertificateFile(kind, file);
    }
  };

  const authUser = useAppSelector((state) => state.auth.user);
  const assessorPersonalInfo = useAppSelector(
    (s) => s.onboarding.assessorPersonalInfo,
  );
  const personalInfo = useAppSelector(
    (s) => s.onboarding.personalInfo,
  );
  const savedAssessorDetails = useAppSelector(
    (s) => s.onboarding.assessorDetails,
  );

  const uploadedAvatar =
    meProfile?.photo?.url ||
    (meProfile as any)?.photoUrl ||
    (meProfile as any)?.avatar ||
    (assessorPersonalInfo as any)?.passportUrl ||
    (assessorPersonalInfo as any)?.passportPreview ||
    personalInfo?.passportUrl ||
    personalInfo?.passportPreview ||
    authUser?.avatar ||
    authUser?.avatarUrl ||
    authUser?.passportUrl;

  const [activeSubTab, setActiveSubTab] =
    useState<AssessorSettingsSubTab>("profile");
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [profileImagePreview, setProfileImagePreview] = useState<string | null>(
    uploadedAvatar || null,
  );

  React.useEffect(() => {
    if (uploadedAvatar) {
      setProfileImagePreview(uploadedAvatar);
    }
  }, [uploadedAvatar]);
  const [isVerified, setIsVerified] = useState(true);

  // Profile Information State
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [middleName, setMiddleName] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState("");
  const [nationality, setNationality] = useState("");
  const [emailAddress, setEmailAddress] = useState("");
  const [phoneNumber, setPhoneNumber] = useState("");
  const [country, setCountry] = useState("Nigeria");
  const [stateOfResidence, setStateOfResidence] = useState("");
  const [lga, setLga] = useState("");
  const [streetAddress, setStreetAddress] = useState("");

  const { countries, states, cities } = useCountryStateCity(country, stateOfResidence);

  const [availabilityToggle, setAvailabilityToggle] = useState(true);
  const [emailNotificationsToggle, setEmailNotificationsToggle] = useState(true);
  const [remindersToggle, setRemindersToggle] = useState(false);

  const { data: sectorsData } = useGetAssessorProfileSectors();
  const updateSectorsMutation = useUpdateAssessorProfileSectors();
  const [selectedSectorIds, setSelectedSectorIds] = useState<string[]>([]);

  const [assessorId, setAssessorId] = useState("");
  const [qualification, setQualification] = useState("");

  // Security State
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showCurrentPassword, setShowCurrentPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [isPasswordSuccessOpen, setIsPasswordSuccessOpen] = useState(false);

  // ── Hydrate from API ───────────────────────────────────────────────────────
  React.useEffect(() => {
    // 1. Hydrate from /me/profile
    if (meProfile) {
      if (meProfile.personalDetails?.firstName)
        setFirstName(meProfile.personalDetails.firstName);
      if (meProfile.personalDetails?.lastName)
        setLastName(meProfile.personalDetails.lastName);
      if (meProfile.personalDetails?.middleName)
        setMiddleName(meProfile.personalDetails.middleName);
      if (meProfile.personalDetails?.dob)
        setDob(meProfile.personalDetails.dob);
      if (meProfile.personalDetails?.gender)
        setGender(meProfile.personalDetails.gender);
      if (meProfile.personalDetails?.nationality)
        setNationality(meProfile.personalDetails.nationality);

      if (meProfile.contactInformation?.emailAddress)
        setEmailAddress(meProfile.contactInformation.emailAddress);
      if (meProfile.contactInformation?.phoneNumber?.number)
        setPhoneNumber(toPhoneInputValue(meProfile.contactInformation.phoneNumber));

      if (meProfile.residentialAddress?.country)
        setCountry(meProfile.residentialAddress.country);
      if (meProfile.residentialAddress?.state)
        setStateOfResidence(meProfile.residentialAddress.state);
      if (meProfile.residentialAddress?.lga)
        setLga(meProfile.residentialAddress.lga);
      if (meProfile.residentialAddress?.address)
        setStreetAddress(meProfile.residentialAddress.address);
    }

    // 2. Hydrate from /assessor/profile
    if (assessorProfile) {
      if (assessorProfile.assessorNo) setAssessorId(assessorProfile.assessorNo);
      if (assessorProfile.sectors?.length) {
        setSelectedSectorIds(assessorProfile.sectors.map((s) => s.id));
      }
      if (assessorProfile.qualifications?.length) {
        setQualification(assessorProfile.qualifications[0]);
      } else if (assessorProfile.certificates?.length) {
        const firstCert = assessorProfile.certificates[0].kind?.toUpperCase();
        if (firstCert && ["QAA", "IQM", "IV", "EV"].includes(firstCert)) {
          setQualification(firstCert);
        }
      }
    }

    // 3. Fallback to onboarding record if meProfile/assessorProfile still loading
    if (getOnboarding.data?.data) {
      const d = getOnboarding.data.data as any;

      const pd = d?.personalDetails;
      if (pd?.firstName && !firstName) setFirstName(pd.firstName);
      if (pd?.lastName && !lastName) setLastName(pd.lastName);
      if (pd?.middleName && !middleName) setMiddleName(pd.middleName);
      if (pd?.dob && !dob) setDob(pd.dob);
      if (pd?.gender && !gender) setGender(pd.gender);
      if (pd?.nationality && !nationality) setNationality(pd.nationality);

      const ci = d?.contactInformation;
      if (ci?.emailAddress && !emailAddress) setEmailAddress(ci.emailAddress);
      if (ci?.phoneNumber?.number && !phoneNumber)
        setPhoneNumber(toPhoneInputValue(ci.phoneNumber));

      const ra = d?.residentialAddress;
      if (ra?.country && !country) setCountry(ra.country);
      if (ra?.state && !stateOfResidence) setStateOfResidence(ra.state);
      if (ra?.lga && !lga) setLga(ra.lga);
      if (ra?.address && !streetAddress) setStreetAddress(ra.address);

      const ad = d?.assessorDetails;
      if (ad?.assessorNo && !assessorId) setAssessorId(ad.assessorNo);
      if (ad?.sectorIds?.length && selectedSectorIds.length === 0)
        setSelectedSectorIds(ad.sectorIds);
      if (ad?.qualification && !qualification) setQualification(ad.qualification);
      if (ad?.certifications?.qaa && !qualification) setQualification("QAA");
      else if (ad?.certifications?.iqm && !qualification) setQualification("IQM");
    }

    if (savedAssessorDetails?.qualification && !qualification) {
      setQualification(savedAssessorDetails.qualification);
    }
  }, [meProfile, assessorProfile, getOnboarding.data, savedAssessorDetails]);

  const processPicture = async (file: File) => {
    const localUrl = URL.createObjectURL(file);
    setProfileImagePreview(localUrl);
    dispatch(updateUser({ avatar: localUrl, passportUrl: localUrl }));
    dispatch(
      setAssessorPersonalInfo({
        passportUrl: localUrl,
        passportPreview: localUrl,
        passportFileName: file.name,
      }),
    );

    try {
      const asset = await uploadFileMutation.mutateAsync({
        file,
        purpose: "passport",
      });
      if (asset?.url) {
        setProfileImagePreview(asset.url);
        dispatch(updateUser({ avatar: asset.url, passportUrl: asset.url }));
        dispatch(
          setAssessorPersonalInfo({
            passportUrl: asset.url,
            passportAssetId: asset.assetId,
            passportPreview: asset.url,
          }),
        );
        if (asset.assetId) {
          patchMeProfileMutation.mutate({
            photoAssetId: asset.assetId,
          });
        }
      }
    } catch {
      // Local preview remains
    }

    toast({
      type: "success",
      title: "Picture Updated",
      description: "Profile picture uploaded successfully.",
    });
  };

  const handlePictureChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      processPicture(e.target.files[0]);
    }
  };

  const handleSaveProfile = () => {
    patchMeProfileMutation.mutate(
      {
        personalDetails: !isVerified
          ? {
              firstName,
              lastName,
              middleName: middleName?.trim() || undefined,
              dob: formatToIsoDate(dob) || "2000-01-01",
              gender,
              nationality,
            }
          : undefined,
        contactInformation: {
          emailAddress,
          phoneNumber: toApiPhoneNumber(phoneNumber),
        },
        residentialAddress: {
          country,
          state: stateOfResidence,
          lga,
          address: streetAddress,
        },
      },
    );
  };

  const handleSaveAssessorDetails = () => {
    patchAssessorProfileMutation.mutate(
      {
        qualifications: qualification ? [qualification as any] : undefined,
        sectorIds: selectedSectorIds,
      },
      {
        onSuccess: () =>
          toast({
            type: "success",
            title: "Assessor Details Saved",
            description: "Your assessor information and sectors have been updated.",
          }),
        onError: (err: any) =>
          toast({
            type: "error",
            title: "Save Failed",
            description:
              err?.message || "Could not save assessor details. Please try again.",
          }),
      },
    );
  };

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentPassword || !newPassword || !confirmPassword) {
      toast({
        type: "error",
        title: "Fields Required",
        description: "Please fill in all password fields.",
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      toast({
        type: "error",
        title: "Password Mismatch",
        description: "New password and confirm password do not match.",
      });
      return;
    }
    if (newPassword === currentPassword) {
      toast({
        type: "error",
        title: "Invalid Password",
        description: "New password must be different from your current password.",
      });
      return;
    }
    changePasswordMutation.mutate(
      { currentPassword, newPassword },
      {
        onSuccess: () => {
          setCurrentPassword("");
          setNewPassword("");
          setConfirmPassword("");
          setIsPasswordSuccessOpen(true);
        },
      },
    );
  };

  return (
    <div className="w-full flex flex-col gap-6 select-text">
      <CameraCaptureModal
        isOpen={isCameraOpen}
        onClose={() => setIsCameraOpen(false)}
        onCapture={(file) => {
          setIsCameraOpen(false);
          processPicture(file);
        }}
      />
      <div className="w-full grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar matching Images 1-5 */}
        <div className="lg:col-span-4 xl:col-span-3 bg-white rounded-3xl p-6 shadow-2xs border border-gray-100/80 flex flex-col gap-6 w-full">
          <div className="flex items-center gap-3.5">
            <Avatar
              src={profileImagePreview}
              name={[firstName, lastName].filter(Boolean).join(" ") || authUser?.fullName || "Assessor"}
              shape="rounded"
              className="w-24 h-24 border border-gray-200 shadow-xs shrink-0"
              alt="User Avatar"
            />

            <div className="flex flex-col items-start justify-center">
              <input
                type="file"
                ref={fileInputRef}
                accept="image/*"
                onChange={handlePictureChange}
                className="hidden"
              />
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="bg-[#a31d38] font-sans hover:bg-[#83172e] text-white text-[11px] font-semibold px-3 py-1.5 rounded-xl transition-colors cursor-pointer flex items-center gap-1"
                >
                  <FiUpload className="w-3 h-3" />
                  <span>Upload</span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsCameraOpen(true)}
                  className="bg-primary/10 hover:bg-primary/20 text-[#a31d38] p-1.5 rounded-xl text-[11px] font-semibold transition-colors cursor-pointer"
                  title="Take photo with camera"
                  aria-label="Take photo with camera"
                >
                  <FiCamera className="w-3.5 h-3.5" />
                </button>
              </div>
              <span className="text-[10px] font-sans text-gray-400 mt-1 font-medium">
                Upload or Snap
              </span>

              {isVerified ? (
                <div className="flex items-center gap-1 text-[11px] mt-2 font-bold text-[#1E7F4C]">
                  <FiCheckCircle className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Verified</span>
                </div>
              ) : (
                <div className="flex items-center gap-1 text-[11px] mt-2 font-bold text-red-600">
                  <FiAlertCircle className="w-3.5 h-3.5 stroke-[2.5]" />
                  <span>Not Verified</span>
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col gap-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setActiveSubTab("profile")}
              className={`w-full text-left p-3.5 rounded-2xl transition-all cursor-pointer ${
                activeSubTab === "profile"
                  ? "bg-rose-50 text-rose-900 font-extrabold shadow-2xs"
                  : "text-gray-700 font-medium hover:bg-gray-50"
              }`}
            >
              Profile Information
            </button>

            <button
              type="button"
              onClick={() => setActiveSubTab("assessor")}
              className={`w-full text-left p-3.5 rounded-2xl transition-all cursor-pointer ${
                activeSubTab === "assessor"
                  ? "bg-rose-50 text-rose-900 font-extrabold shadow-2xs"
                  : "text-gray-700 font-medium hover:bg-gray-50"
              }`}
            >
              Assessor Information
            </button>

            <button
              type="button"
              onClick={() => setActiveSubTab("security")}
              className={`w-full text-left p-3.5 rounded-2xl transition-all cursor-pointer ${
                activeSubTab === "security"
                  ? "bg-rose-50 text-rose-900 font-extrabold shadow-2xs"
                  : "text-gray-700 font-medium hover:bg-gray-50"
              }`}
            >
              Security
            </button>

            <button
              type="button"
              onClick={() => setIsDeleteModalOpen(true)}
              className="w-full text-left p-3.5 rounded-2xl text-red-600 font-semibold hover:bg-red-50 transition-all cursor-pointer mt-2"
            >
              Delete Account
            </button>
          </div>
        </div>

        {/* Right Content Panel */}
        <div className="lg:col-span-8 xl:col-span-9 bg-white rounded-3xl p-6 sm:p-8 shadow-2xs border border-gray-100/80 flex flex-col gap-6">
          {/* SubTab 1: Profile Information (Image 5) */}
          {activeSubTab === "profile" && (
            <div className="w-full flex flex-col gap-8">
              {/* Personal Details */}
              <div className="flex flex-col gap-4 lg:gap-6">
                <h3 className="text-xl lg:text-2xl font-extrabold text-neutral-primary tracking-tight">
                  Personal Details
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="First Name"
                    placeholder="First name"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                  />
                  <Input
                    label="Last Name"
                    placeholder="Last name"
                    value={lastName}
                    onChange={(e) => setLastName(e.target.value)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Middle Name"
                    placeholder="Middle name"
                    value={middleName}
                    onChange={(e) => setMiddleName(e.target.value)}
                  />
                  <DatePicker
                    label="Date Of Birth"
                    placeholder="dd/mm/yyyy"
                    value={dob}
                    onChange={(val) => setDob(val)}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Select
                    label="Gender*"
                    placeholder="Select"
                    options={["Male", "Female", "Other"]}
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                  />
                  <AntSelect
                    // allowClear
                    className="w-full h-12!"
                    showSearch
                    // label="Nationality*"
                    placeholder="Select Country"
                    options={countries.map((c) => ({
                      label: c.label,
                      value: c.value,
                    }))}
                    // labelInValue="label"
                    value={nationality ? { label: nationality, value: nationality } : undefined}
                    onChange={(val) => setNationality(val?.value || "")}
                  />
                  <Select
                    label="Nationality*"
                    placeholder="Select"
                    options={["Nigerian", "Other"]}
                    value={nationality}
                    onChange={(e) => setNationality(e.target.value)}
                  />
                </div>
              </div>

              {/* Contact Information */}
              <div className="flex flex-col gap-4 lg:gap-6">
                <h3 className="text-xl lg:text-2xl font-extrabold text-neutral-primary tracking-tight">
                  Contact Information
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Email Address"
                    placeholder="Email Address"
                    value={emailAddress}
                    onChange={(e) => setEmailAddress(e.target.value)}
                  />

                  <PhoneInput
                    label="Phone Number"
                    value={phoneNumber}
                    country={country || "ng"}
                    onChange={(val) => setPhoneNumber(val)}
                  />
                </div>
              </div>

              {/* Residential Address */}
              <div className="flex flex-col gap-4 lg:gap-6">
                <h3 className="text-xl lg:text-2xl font-extrabold text-neutral-primary tracking-tight">
                  Residential Address
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Select
                    label="Country*"
                    placeholder="Select"
                    options={countries}
                    value={country}
                    onChange={(e) => { setCountry(e.target.value); setStateOfResidence(""); setLga(""); }}
                  />
                  <Select
                    label="State of Residence*"
                    placeholder="Select"
                    options={states}
                    value={stateOfResidence}
                    onChange={(e) => { setStateOfResidence(e.target.value); setLga(""); }}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Select
                    label="Local Government Area (LGA)*"
                    placeholder="Select"
                    options={cities}
                    value={lga}
                    onChange={(e) => setLga(e.target.value)}
                  />
                  <Input
                    label="Street Address*"
                    placeholder="Street Address"
                    value={streetAddress}
                    onChange={(e) => setStreetAddress(e.target.value)}
                  />
                </div>
              </div>

              {/* Availability */}
              <div className="flex flex-col gap-4 lg:gap-6">
                <h3 className="text-xl lg:text-2xl font-extrabold text-neutral-primary tracking-tight">
                  Availability
                </h3>

                <div className="bg-[#F8F9FA] p-4 rounded-2xl border border-gray-100 flex items-center justify-between gap-4">
                  <div className="flex flex-col">
                    <span className="font-bold text-sm text-neutral-primary">
                      Set your availability
                    </span>
                    <span className="text-xs text-gray-400 font-medium">
                      Toggle on and off to show you&apos;re available or not.
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setAvailabilityToggle((prev) => !prev)}
                    className={`w-12 h-6 rounded-full transition-colors p-1 cursor-pointer flex items-center ${
                      availabilityToggle ? "bg-[#a31d38]" : "bg-gray-300"
                    }`}
                  >
                    <div
                      className={`w-4 h-4 rounded-full bg-white transition-transform ${
                        availabilityToggle ? "translate-x-6" : "translate-x-0"
                      }`}
                    />
                  </button>
                </div>
              </div>

              {/* Notification Preference */}
              <div className="flex flex-col gap-4 lg:gap-6">
                <h3 className="text-xl lg:text-2xl font-extrabold text-neutral-primary tracking-tight">
                  Notification Preference
                </h3>

                <div className="flex flex-col gap-3">
                  <div className="bg-[#F8F9FA] p-4 rounded-2xl border border-gray-100 flex items-center justify-between gap-4">
                    <div className="flex flex-col">
                      <span className="font-bold text-sm text-neutral-primary">
                        Email Notifications
                      </span>
                      <span className="text-xs text-gray-400 font-medium">
                        Receive notification via email
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setEmailNotificationsToggle((prev) => !prev)}
                      className={`w-12 h-6 rounded-full transition-colors p-1 cursor-pointer flex items-center ${
                        emailNotificationsToggle ? "bg-[#a31d38]" : "bg-gray-300"
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded-full bg-white transition-transform ${
                          emailNotificationsToggle ? "translate-x-6" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>

                  <div className="bg-[#F8F9FA] p-4 rounded-2xl border border-gray-100 flex items-center justify-between gap-4">
                    <div className="flex flex-col">
                      <span className="font-bold text-sm text-neutral-primary">
                        Reminders
                      </span>
                      <span className="text-xs text-gray-400 font-medium">
                        24h and 1h before
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => setRemindersToggle((prev) => !prev)}
                      className={`w-12 h-6 rounded-full transition-colors p-1 cursor-pointer flex items-center ${
                        remindersToggle ? "bg-[#a31d38]" : "bg-gray-300"
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded-full bg-white transition-transform ${
                          remindersToggle ? "translate-x-6" : "translate-x-0"
                        }`}
                      />
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex justify-end mt-2">
                <Button
                  type="button"
                  onClick={handleSaveProfile}
                  variant="amber"
                  size="md"
                  rightIcon={<FiSave className="w-4 h-4" />}
                  className="px-8 h-11 text-white font-bold text-sm bg-[#fbab2a] hover:bg-[#e89b1f] rounded-xl shadow-lg cursor-pointer whitespace-nowrap"
                >
                  Save
                </Button>
              </div>
            </div>
          )}

          {/* SubTab 2: Assessor Information (Image 1) */}
          {activeSubTab === "assessor" && (
            <div className="w-full flex flex-col gap-8">
              <div className="flex flex-col gap-4 lg:gap-6">
                <h3 className="text-xl lg:text-2xl font-extrabold text-neutral-primary tracking-tight">
                  Assessor Details
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label="Assessor ID"
                    placeholder="Assessor ID"
                    value={assessorId}
                    onChange={(e) => setAssessorId(e.target.value)}
                  />
                  <Select
                    label="Qualification"
                    placeholder="Select Qualification"
                    options={QUALIFICATION_OPTIONS}
                    value={qualification}
                    onChange={(e) => setQualification(e.target.value)}
                  />
                </div>

                {sectorsData && sectorsData.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <label className="text-text-dark font-medium text-xs leading-[1.4] select-none">
                      Sectors of Experience
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {sectorsData.map((sector: any) => (
                        <button
                          key={sector.id}
                          type="button"
                          onClick={() =>
                            setSelectedSectorIds((prev) =>
                              prev.includes(sector.id)
                                ? prev.filter((id) => id !== sector.id)
                                : [...prev, sector.id],
                            )
                          }
                          className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                            selectedSectorIds.includes(sector.id)
                              ? "bg-[#a31d38] text-white border-[#a31d38]"
                              : "bg-gray-50 text-gray-700 border-gray-200 hover:border-gray-300"
                          }`}
                        >
                          {sector.name}
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-4 lg:gap-6">
                <div className="flex flex-col gap-1">
                  <h3 className="text-xl lg:text-2xl font-extrabold text-neutral-primary tracking-tight">
                    Certificates &amp; Qualification
                  </h3>
                  <p className="text-xs text-gray-400 font-medium leading-relaxed">
                    Upload or update your qualification certificates and supporting documents.
                  </p>
                </div>

                <div className="flex flex-col gap-3">
                  {(() => {
                    const existingCertificates = assessorProfile?.certificates?.length
                      ? assessorProfile.certificates
                      : [
                          ...(savedAssessorDetails?.qaaCertificateAssetId
                            ? [
                                {
                                  kind: "qaa",
                                  assetId: savedAssessorDetails.qaaCertificateAssetId,
                                  name:
                                    savedAssessorDetails.qaaCertificateName ||
                                    "QAA Certificate",
                                  url: "",
                                },
                              ]
                            : []),
                          ...(savedAssessorDetails?.iqmCertificateAssetId
                            ? [
                                {
                                  kind: "iqm",
                                  assetId: savedAssessorDetails.iqmCertificateAssetId,
                                  name:
                                    savedAssessorDetails.iqmCertificateName ||
                                    "IQM Certificate",
                                  url: "",
                                },
                              ]
                            : []),
                          ...(savedAssessorDetails?.rplCertificateAssetId
                            ? [
                                {
                                  kind: "rpl",
                                  assetId: savedAssessorDetails.rplCertificateAssetId,
                                  name:
                                    savedAssessorDetails.rplCertificateName ||
                                    "RPL Assessor Certificate",
                                  url: "",
                                },
                              ]
                            : []),
                        ];

                    const findCertByKind = (kind: string) =>
                      existingCertificates.find(
                        (c) => (c.kind || "").toLowerCase() === kind,
                      );

                    const resume =
                      assessorProfile?.resume ??
                      (savedAssessorDetails?.resumeAssetId
                        ? { assetId: savedAssessorDetails.resumeAssetId, url: null }
                        : null);

                    const standardSlots: Array<{
                      kind: ReplaceableCertKind;
                      title: string;
                      uploadedSubtitle: string;
                      emptySubtitle: string;
                      asset: { assetId?: string | null; url?: string | null } | null;
                    }> = [
                      {
                        kind: "qaa",
                        title: "QAA Competency Assessor Certificate",
                        uploadedSubtitle: "Quality Assurance Assessor · Uploaded",
                        emptySubtitle: "Quality Assurance Assessor · Not uploaded",
                        asset: findCertByKind("qaa") || null,
                      },
                      {
                        kind: "iqm",
                        title: "IQM Certificate",
                        uploadedSubtitle: "Internal Quality Manager · Uploaded",
                        emptySubtitle: "Internal Quality Manager · Not uploaded",
                        asset: findCertByKind("iqm") || null,
                      },
                      {
                        kind: "ev",
                        title: "EV Certificate",
                        uploadedSubtitle: "External Verifier · Uploaded",
                        emptySubtitle: "External Verifier · Not uploaded",
                        asset: findCertByKind("ev") || null,
                      },
                      {
                        kind: "rpl",
                        title: "RPL Assessor Certificate",
                        uploadedSubtitle: "Supporting document · Uploaded",
                        emptySubtitle: "Optional supporting document · Not uploaded",
                        asset: findCertByKind("rpl") || null,
                      },
                      {
                        kind: "resume",
                        title: "CV / Resume",
                        uploadedSubtitle: "Uploaded · Completed",
                        emptySubtitle: "Optional · Not uploaded",
                        asset: resume,
                      },
                    ];

                    const handledKinds = new Set(["qaa", "iqm", "ev", "rpl"]);
                    const extraCertificates = existingCertificates.filter(
                      (c) => !handledKinds.has((c.kind || "").toLowerCase()),
                    );

                    return (
                      <>
                        {standardSlots.map((slot) => {
                          const hasAsset = Boolean(slot.asset?.assetId || slot.asset?.url);
                          const isBusy = replacingKind === slot.kind;
                          return (
                            <div
                              key={slot.kind}
                              className="bg-[#F8F9FA] p-4.5 rounded-2xl border border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                            >
                              <div className="flex items-center gap-3.5 min-w-0">
                                <div className="w-10 h-10 rounded-xl bg-pink-100 text-pink-700 flex items-center justify-center shrink-0 font-bold text-xs">
                                  <FiFileText className="w-5 h-5" />
                                </div>
                                <div className="flex flex-col min-w-0">
                                  <span className="font-extrabold text-sm text-neutral-primary truncate">
                                    {slot.title}
                                  </span>
                                  <span className="text-xs text-gray-400 font-medium">
                                    {hasAsset ? slot.uploadedSubtitle : slot.emptySubtitle}
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                                <button
                                  type="button"
                                  onClick={() => triggerReplaceCertificate(slot.kind)}
                                  disabled={isBusy}
                                  className={`px-3.5 h-9 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed ${
                                    hasAsset
                                      ? "bg-gray-200/70 hover:bg-amber-50 text-gray-700 hover:text-[#FBAB2A]"
                                      : "bg-[#fbab2a] hover:bg-[#e89b1f] text-white"
                                  }`}
                                  title={hasAsset ? `Replace ${slot.title}` : `Upload ${slot.title}`}
                                  aria-label={`${hasAsset ? "Replace" : "Upload"} ${slot.title}`}
                                >
                                  {hasAsset ? (
                                    <>
                                      <FiRefreshCw
                                        className={`w-3.5 h-3.5 ${isBusy ? "animate-spin" : ""}`}
                                      />
                                      <span>{isBusy ? "Uploading..." : "Replace"}</span>
                                    </>
                                  ) : (
                                    <>
                                      <FiUpload
                                        className={`w-3.5 h-3.5 ${isBusy ? "animate-pulse" : ""}`}
                                      />
                                      <span>{isBusy ? "Uploading..." : "Upload"}</span>
                                    </>
                                  )}
                                </button>

                                {hasAsset && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPreviewCertificate({
                                        title: slot.title,
                                        subtitle: slot.uploadedSubtitle,
                                        url: slot.asset?.url || undefined,
                                        assetId: slot.asset?.assetId || undefined,
                                      })
                                    }
                                    className="w-9 h-9 rounded-xl bg-gray-200/70 hover:bg-[#FCE8EC] text-gray-600 hover:text-[#a31d38] flex items-center justify-center transition-colors cursor-pointer shadow-2xs"
                                    title={`Preview ${slot.title}`}
                                    aria-label={`Preview ${slot.title}`}
                                  >
                                    <FiEye className="w-4.5 h-4.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}

                        {extraCertificates.map((cert, idx) => {
                          const certName =
                            "name" in cert && typeof cert.name === "string"
                              ? cert.name
                              : undefined;
                          const title =
                            certName ||
                            `${cert.kind?.toUpperCase() || "Assessor"} Certificate`;
                          const subtitle = "Uploaded Certificate · Verified";
                          return (
                            <div
                              key={cert.assetId || `extra-${idx}`}
                              className="bg-[#F8F9FA] p-4.5 rounded-2xl border border-gray-100 flex items-center justify-between gap-4"
                            >
                              <div className="flex items-center gap-3.5 min-w-0">
                                <div className="w-10 h-10 rounded-xl bg-pink-100 text-pink-700 flex items-center justify-center shrink-0 font-bold text-xs">
                                  <FiFileText className="w-5 h-5" />
                                </div>
                                <div className="flex flex-col min-w-0">
                                  <span className="font-extrabold text-sm text-neutral-primary truncate">
                                    {title}
                                  </span>
                                  <span className="text-xs text-gray-400 font-medium">
                                    {subtitle}
                                  </span>
                                </div>
                              </div>

                              <button
                                type="button"
                                onClick={() =>
                                  setPreviewCertificate({
                                    title,
                                    subtitle,
                                    url: cert.url || undefined,
                                    assetId: cert.assetId || undefined,
                                  })
                                }
                                className="w-9 h-9 rounded-xl bg-gray-200/70 hover:bg-[#FCE8EC] text-gray-600 hover:text-[#a31d38] flex items-center justify-center transition-colors cursor-pointer shadow-2xs shrink-0"
                                title="Preview Certificate"
                                aria-label="Preview Certificate"
                              >
                                <FiEye className="w-4.5 h-4.5" />
                              </button>
                            </div>
                          );
                        })}
                      </>
                    );
                  })()}
                </div>

                <input
                  ref={replaceFileInputRef}
                  type="file"
                  accept=".jpg,.png,.pdf,.doc,.docx,.mp4,.webp"
                  className="hidden"
                  onChange={onReplaceCertificateFileChange}
                />
              </div>

              {/* Assessor Digital Signature Section */}
              <div className="flex flex-col gap-4 lg:gap-6 pt-4 border-t border-gray-100">
                <div className="flex flex-col gap-1">
                  <h3 className="text-xl lg:text-2xl font-extrabold text-neutral-primary tracking-tight">
                    Digital Signature
                  </h3>
                  <p className="text-xs text-gray-400 font-medium leading-relaxed">
                    Upload your official assessor signature for signing off interview evaluations, RPL portfolios, and observation forms.
                  </p>
                </div>

                <input
                  ref={signatureFileInputRef}
                  type="file"
                  accept="image/png, image/jpeg, image/jpg"
                  className="hidden"
                  onChange={handleAssessorSignatureUpload}
                />

                <div className="rounded-2xl border border-gray-100 bg-[#F8F9FA] p-5 flex flex-col sm:flex-row items-center justify-between gap-5">
                  <div className="flex items-center gap-4 w-full sm:w-auto">
                    <div className="w-32 h-20 sm:w-40 sm:h-24 bg-white rounded-xl border border-gray-200/80 shadow-2xs flex items-center justify-center p-2 overflow-hidden shrink-0">
                      {isAssessorSigLoading ? (
                        <div className="w-5 h-5 border-2 border-primary border-t-transparent rounded-full animate-spin" />
                      ) : hasAssessorSig && assessorDisplaySigUrl ? (
                        <Image
                          src={assessorDisplaySigUrl}
                          alt="Assessor Signature"
                          width={160}
                          height={96}
                          className="max-h-full max-w-full object-contain"
                          unoptimized
                        />
                      ) : (
                        <div className="flex flex-col items-center justify-center gap-1 text-gray-400">
                          <FiEdit3 className="w-6 h-6 stroke-[1.5]" />
                          <span className="text-[10px] font-semibold text-gray-400">
                            No Signature
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col gap-1">
                      <div className="flex items-center gap-2">
                        <span className="font-extrabold text-sm text-neutral-primary">
                          {hasAssessorSig ? "Signature Active" : "No Signature Uploaded"}
                        </span>
                        {hasAssessorSig && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <FiCheckCircle className="w-3 h-3" />
                            Saved
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-gray-400 font-medium">
                        {hasAssessorSig
                          ? "Your official signature is stored and ready to be used on assessment evaluations."
                          : "Upload a photo or scanned copy of your signature on a clean white background."}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => signatureFileInputRef.current?.click()}
                      loading={isUploadingSignature}
                      disabled={isUploadingSignature}
                      className="bg-[#fbab2a]! hover:bg-[#e89b1f]! text-white font-semibold px-5 py-2.5 rounded-xl flex items-center gap-2 text-xs shadow-xs cursor-pointer transition-all"
                    >
                      {hasAssessorSig ? (
                        <>
                          <FiRefreshCw
                            className={`w-3.5 h-3.5 ${
                              isUploadingSignature ? "animate-spin" : ""
                            }`}
                          />
                          <span>Replace Signature</span>
                        </>
                      ) : (
                        <>
                          <FiUpload className="w-3.5 h-3.5" />
                          <span>Upload Signature</span>
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end mt-2 flex-wrap gap-4">
                <Button
                  type="button"
                  onClick={handleSaveAssessorDetails}
                  loading={updateSectorsMutation.isPending}
                  variant="amber"
                  size="md"
                  rightIcon={<FiSave className="w-4 h-4" />}
                  className="px-8 h-11 text-white font-bold text-sm bg-[#fbab2a] hover:bg-[#e89b1f] rounded-xl shadow-lg cursor-pointer whitespace-nowrap"
                >
                  Save
                </Button>
              </div>
            </div>
          )}

          {/* SubTab 3: Security (Images 2, 3, 4) */}
          {activeSubTab === "security" && (
            <div className="w-full flex flex-col gap-8">
              {/* Verification Status */}
              <div className="flex flex-col gap-4 lg:gap-6">
                <h3 className="text-xl font-extrabold text-neutral-primary tracking-tight">
                  Verification Status
                </h3>

                {isVerified ? (
                  <div className="bg-emerald-50/80 p-4.5 rounded-2xl border border-emerald-100 flex items-center justify-between gap-4">
                    <div className="flex flex-col">
                      <span className="font-bold text-sm text-emerald-800">
                        NIN Verification
                      </span>
                      <span className="text-xs text-emerald-600 font-medium">
                        Verification Complete
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-emerald-700 font-bold text-xs bg-emerald-100/80 px-3 py-1.5 rounded-full">
                      <FiCheckCircle className="w-4 h-4" />
                      <span>Verified</span>
                    </div>
                  </div>
                ) : (
                  <div className="bg-rose-50/80 p-4.5 rounded-2xl border border-rose-100 flex items-center justify-between gap-4">
                    <div className="flex flex-col">
                      <span className="font-bold text-sm text-rose-800">
                        NIN Verification
                      </span>
                      <span className="text-xs text-rose-600 font-medium">
                        Not Verified
                      </span>
                    </div>

                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsVerified(true)}
                      className="border-rose-200 text-rose-700 font-bold text-xs bg-white hover:bg-rose-100 h-9 px-4 rounded-xl cursor-pointer"
                    >
                      Verify Now
                    </Button>
                  </div>
                )}
              </div>

              {/* Change Password */}
              <form onSubmit={handleChangePassword} className="flex flex-col gap-4 lg:gap-6">
                <h3 className="text-xl font-extrabold text-neutral-primary tracking-tight">
                  Change Password
                </h3>

                <div className="flex flex-col gap-3.5">
                  <div className="flex flex-col gap-1.5 relative">
                    <label className="text-text-dark font-medium text-xs leading-[1.4] select-none">
                      Current Password
                    </label>
                    <div className="relative w-full">
                      <input
                        type={showCurrentPassword ? "text" : "password"}
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        placeholder="••••••••••"
                        className="w-full bg-[#F8F9FA] border border-transparent focus:border-primary rounded-xl pl-3.5 pr-10 py-2.5 text-xs text-neutral-primary outline-none font-medium"
                      />
                      <button
                        type="button"
                        onClick={() => setShowCurrentPassword((prev) => !prev)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-neutral-primary cursor-pointer"
                      >
                        {showCurrentPassword ? (
                          <FiEye className="w-4 h-4 text-text-dark/70" />
                        ) : (
                          <Image
                            src={ASSETS_URL.eyeClosedIcon}
                            alt="Hide password"
                            width={16}
                            height={16}
                            className="w-4 h-4 opacity-70 hover:opacity-100 transition-opacity"
                          />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5 relative">
                    <label className="text-text-dark font-medium text-xs leading-[1.4] select-none">
                      New Password
                    </label>
                    <div className="relative w-full">
                      <input
                        type={showNewPassword ? "text" : "password"}
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="••••••••••"
                        className="w-full bg-[#F8F9FA] border border-transparent focus:border-primary rounded-xl pl-3.5 pr-10 py-2.5 text-xs text-neutral-primary outline-none font-medium"
                      />
                      <button
                        type="button"
                        onClick={() => setShowNewPassword((prev) => !prev)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-neutral-primary cursor-pointer"
                      >
                        {showNewPassword ? (
                          <FiEye className="w-4 h-4 text-text-dark/70" />
                        ) : (
                          <Image
                            src={ASSETS_URL.eyeClosedIcon}
                            alt="Hide password"
                            width={16}
                            height={16}
                            className="w-4 h-4 opacity-70 hover:opacity-100 transition-opacity"
                          />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col gap-1.5 relative">
                    <label className="text-text-dark font-medium text-xs leading-[1.4] select-none">
                      Confirm Password
                    </label>
                    <div className="relative w-full">
                      <input
                        type={showConfirmPassword ? "text" : "password"}
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="••••••••••"
                        className="w-full bg-[#F8F9FA] border border-transparent focus:border-primary rounded-xl pl-3.5 pr-10 py-2.5 text-xs text-neutral-primary outline-none font-medium"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPassword((prev) => !prev)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-neutral-primary cursor-pointer"
                      >
                        {showConfirmPassword ? (
                          <FiEye className="w-4 h-4 text-text-dark/70" />
                        ) : (
                          <Image
                            src={ASSETS_URL.eyeClosedIcon}
                            alt="Hide password"
                            width={16}
                            height={16}
                            className="w-4 h-4 opacity-70 hover:opacity-100 transition-opacity"
                          />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex justify-end mt-2">
                  <Button
                    type="submit"
                    loading={changePasswordMutation.isPending}
                    disabled={changePasswordMutation.isPending}
                    variant="amber"
                    size="md"
                    rightIcon={<FiSave className="w-4 h-4" />}
                    className="px-8 h-11 text-white font-bold text-sm bg-[#fbab2a] hover:bg-[#e89b1f] rounded-xl shadow-lg cursor-pointer whitespace-nowrap"
                  >
                    {changePasswordMutation.isPending ? "Saving..." : "Change Password"}
                  </Button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Delete Account Modal */}
      <DeleteAccountModal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
      />

      {/* Password Changed Success Modal matching Image 4 */}
      {isPasswordSuccessOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4" onClick={(e) => { if (e.target === e.currentTarget) setIsPasswordSuccessOpen(false); }}>
          <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="bg-white rounded-3xl p-8 max-w-md w-full flex flex-col items-center text-center gap-4 shadow-2xl select-text"
          >
            <div className="w-16 h-16 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-lg my-1">
              <FiCheckCircle className="w-10 h-10 stroke-[2.5]" />
            </div>

            <h3 className="text-xl sm:text-2xl font-extrabold text-neutral-primary">
              Congratulations
            </h3>
            <p className="text-xs sm:text-sm text-neutral-secondary">
              Your Password has been changed successfully
            </p>

            <Button
              variant="amber"
              size="md"
              onClick={() => setIsPasswordSuccessOpen(false)}
              className="w-full h-11 text-white font-bold text-sm rounded-xl shadow-lg mt-2 cursor-pointer"
            >
              Go To Dashboard
            </Button>
          </motion.div>
        </div>
      )}

      {/* In-App Certificate Preview Modal */}
      <CertificatePreviewModal
        isOpen={Boolean(previewCertificate)}
        data={previewCertificate}
        onClose={() => setPreviewCertificate(null)}
      />
    </div>
  );
};
