import type { Metadata } from "next";
import { TermsOfServiceView } from "@/features/shared/landing/components/TermsOfServiceView";

export const metadata: Metadata = {
  title: "Terms of Service",
  description:
    "Terms of Service for ELIMI CAP governing access to and use of the E-limi website and mobile application.",
};

export default function TermsOfServicePage() {
  return <TermsOfServiceView />;
}
