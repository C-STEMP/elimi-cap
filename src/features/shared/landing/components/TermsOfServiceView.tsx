"use client";

import React from "react";
import Link from "next/link";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";

function BulletItem({ children }: { children: React.ReactNode }) {
  return (
    <li className="relative pl-5 text-sm sm:text-base md:text-lg leading-relaxed text-text-dark/80 wrap-break-word before:content-[''] before:absolute before:left-1 before:top-2.5 sm:before:top-3 before:h-1.5 before:w-1.5 before:rounded-full before:bg-primary-solid/75">
      {children}
    </li>
  );
}

export function TermsOfServiceView() {
  return (
    <div className="min-h-screen flex flex-col bg-white select-text">
      <Navbar />

      <main className="relative flex flex-1 flex-col">
        {/* Breadcrumb Header */}
        <div className="w-full bg-input-bg border-b border-gray-100 py-8 md:py-12 px-4 sm:px-6 lg:px-8">
          <div className="container mx-auto max-w-5xl flex flex-col gap-2">
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-2 text-sm text-neutral-secondary"
            >
              <Link
                href="/"
                className="hover:text-primary transition-colors font-medium"
              >
                Home
              </Link>
              <span>/</span>
              <span className="text-text-dark font-medium">
                Terms of Service
              </span>
            </nav>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold font-work text-primary-solid tracking-tight">
              Terms of Service
            </h1>
          </div>
        </div>

        <section className="py-8 md:py-12 px-4 sm:px-6 lg:px-8">
          <div className="container mx-auto max-w-5xl flex flex-col gap-4">
            <p className="text-sm sm:text-base md:text-lg leading-relaxed text-text-dark/80 wrap-break-word">
              <span className="font-semibold text-text-dark">
                Last updated: December 6, 2026
              </span>
              <br />
              Please read these Terms of Service carefully before using the
              E-limi website (
              <a
                href="https://e-limi.africa/"
                className="text-primary underline hover:text-primary-hover transition-colors break-all"
              >
                https://e-limi.africa/
              </a>
              ) and the E-limi Mobile App operated by C-STEMP Skills Training
              &amp; Empowerment Partnership LTD/GTE.
              <br />
              By accessing or using the Service, You agree to be bound by these
              Terms of Service and our{" "}
              <Link
                href="/privacy-policy"
                className="text-primary underline hover:text-primary-hover transition-colors"
              >
                Privacy Policy
              </Link>
              . If You disagree with any part of these Terms, You may not access
              the Service.
            </p>

            <h2 className="mt-3 sm:mt-5 text-lg sm:text-xl md:text-2xl text-text-dark font-work font-bold tracking-tight">
              Interpretation and Definitions
            </h2>
            <h3 className="text-base sm:text-lg text-text-dark font-work font-semibold">
              Interpretation
            </h3>
            <p className="text-sm sm:text-base md:text-lg leading-relaxed text-text-dark/80 wrap-break-word">
              The words of which the initial letter is capitalized have meanings
              defined under the following conditions. The following definitions
              shall have the same meaning regardless of whether they appear in
              singular or in plural.
            </p>

            <h2 className="mt-2 sm:mt-4 text-lg sm:text-xl md:text-2xl text-text-dark font-work font-bold tracking-tight">
              Definitions
            </h2>
            <h3 className="text-base sm:text-lg text-text-dark font-work font-semibold">
              For the purposes of these Terms of Service:
            </h3>
            <ul className="flex flex-col gap-3 sm:gap-3.5 pl-1 sm:pl-2">
              <BulletItem>
                Account means a unique account created for You to access our
                Service or parts of our Service.
              </BulletItem>
              <BulletItem>
                Affiliate means an entity that controls, is controlled by or is
                under common control with a party, where &ldquo;control&rdquo;
                means ownership of 50% or more of the shares, equity interest or
                other securities entitled to vote for election of directors or
                other managing authority.
              </BulletItem>
              <BulletItem>
                Application refers to E-limi Mobile App, the software program
                provided by the Company.
              </BulletItem>
              <BulletItem>
                Company (referred to as either &ldquo;the Company&rdquo;,
                &ldquo;We&rdquo;, &ldquo;Us&rdquo; or &ldquo;Our&rdquo; in this
                Agreement) refers to C-STEMP Skills Training &amp; Empowerment
                Partnership LTD/GTE, 3 Abbey Road, after NYSC Bus Stop, Along
                Kubwa, Express way, Abuja.
              </BulletItem>
              <BulletItem>Country refers to: Nigeria</BulletItem>
              <BulletItem>
                Device means any device that can access the Service such as a
                computer, a cellphone or a digital tablet.
              </BulletItem>
              <BulletItem>
                Service refers to the Application or the Website or both.
              </BulletItem>
              <BulletItem>
                Website refers to E-limi, accessible from{" "}
                <a
                  href="https://e-limi.africa/"
                  className="text-primary underline hover:text-primary-hover transition-colors break-all"
                >
                  https://e-limi.africa/
                </a>
              </BulletItem>
              <BulletItem>
                You means the individual accessing or using the Service, or the
                company, or other legal entity on behalf of which such
                individual is accessing or using the Service, as applicable.
              </BulletItem>
            </ul>

            <h2 className="mt-3 sm:mt-5 text-lg sm:text-xl md:text-2xl text-text-dark font-work font-bold tracking-tight">
              Eligibility and Age Restrictions
            </h2>
            <p className="text-sm sm:text-base md:text-lg leading-relaxed text-text-dark/80 wrap-break-word">
              Our Service does not address anyone under the age of 13. By using
              the Service, You represent that You are at least 13 years old. If
              You are under the age of majority in Your jurisdiction, You
              confirm that You have obtained consent from a parent or legal
              guardian to use the Service and accept these Terms.
            </p>

            <h2 className="mt-3 sm:mt-5 text-lg sm:text-xl md:text-2xl text-text-dark font-work font-bold tracking-tight">
              User Accounts and Security
            </h2>
            <p className="text-sm sm:text-base md:text-lg leading-relaxed text-text-dark/80 wrap-break-word">
              When You create an Account with Us, You must provide information
              that is accurate, complete, and current at all times. You are
              responsible for safeguarding Your Account credentials and for all
              activities or actions that occur under Your Account.
            </p>
            <p className="text-sm sm:text-base md:text-lg leading-relaxed text-text-dark/80 wrap-break-word">
              You must notify Us immediately upon becoming aware of any security
              breach or unauthorized use of Your Account. We reserve the right
              to suspend or terminate Accounts that violate these Terms or
              contain inaccurate information.
            </p>

            <h2 className="mt-3 sm:mt-5 text-lg sm:text-xl md:text-2xl text-text-dark font-work font-bold tracking-tight">
              Use of the Service and Acceptable Conduct
            </h2>
            <p className="text-sm sm:text-base md:text-lg leading-relaxed text-text-dark/80 wrap-break-word">
              You agree to use the Service only for lawful purposes and in
              accordance with these Terms. You agree not to:
            </p>
            <ul className="flex flex-col gap-3 sm:gap-3.5 pl-1 sm:pl-2">
              <BulletItem>
                Misrepresent Your identity, qualifications, assessment
                submissions, or institutional details.
              </BulletItem>
              <BulletItem>
                Attempt unauthorized access to any part of the Service, user
                accounts, or connected systems.
              </BulletItem>
              <BulletItem>
                Disrupt, interfere with, or compromise the security, integrity,
                or operation of the Service.
              </BulletItem>
              <BulletItem>
                Use automated tools, scrapers, or unauthorized scripts to
                collect data from the Service.
              </BulletItem>
              <BulletItem>
                Upload or share unlawful, fraudulent, defamatory, or infringing
                content.
              </BulletItem>
            </ul>

            <h2 className="mt-3 sm:mt-5 text-lg sm:text-xl md:text-2xl text-text-dark font-work font-bold tracking-tight">
              Purchases and Contracts
            </h2>
            <p className="text-sm sm:text-base md:text-lg leading-relaxed text-text-dark/80 wrap-break-word">
              If You purchase any training, assessment, or other service through
              the Service, You agree to provide accurate billing and contact
              details. We may share necessary transaction details with Service
              Providers to process and fulfill Your contract or request, and We
              reserve the right to refuse or cancel orders where necessary.
            </p>

            <h2 className="mt-3 sm:mt-5 text-lg sm:text-xl md:text-2xl text-text-dark font-work font-bold tracking-tight">
              Intellectual Property
            </h2>
            <p className="text-sm sm:text-base md:text-lg leading-relaxed text-text-dark/80 wrap-break-word">
              The Service and its original content, features, functionality,
              training resources, assessment materials, trademarks, and branding
              remain the property of the Company and its licensors. You may not
              copy, modify, distribute, or commercially exploit Company
              materials without prior written permission.
            </p>

            <h2 className="mt-3 sm:mt-5 text-lg sm:text-xl md:text-2xl text-text-dark font-work font-bold tracking-tight">
              User Content and Public Areas
            </h2>
            <p className="text-sm sm:text-base md:text-lg leading-relaxed text-text-dark/80 wrap-break-word">
              When You share information or interact in public areas of the
              Service with other users, such information may be viewed by other
              users and distributed outside the Service. You retain rights to
              content You submit, while granting the Company the right to use,
              host, display, and process it as needed to operate and improve the
              Service.
            </p>

            <h2 className="mt-3 sm:mt-5 text-lg sm:text-xl md:text-2xl text-text-dark font-work font-bold tracking-tight">
              Privacy and Data Protection
            </h2>
            <p className="text-sm sm:text-base md:text-lg leading-relaxed text-text-dark/80 wrap-break-word">
              Our collection, use, retention, transfer, and deletion of Personal
              Data and Usage Data, as well as our use of Cookies and Application
              permissions, are governed by our Privacy Policy at{" "}
              <Link
                href="/privacy-policy"
                className="text-primary underline hover:text-primary-hover transition-colors break-all"
              >
                https://e-limi.africa/privacy-policy
              </Link>
              . By using the Service, You consent to those practices.
            </p>

            <h2 className="mt-3 sm:mt-5 text-lg sm:text-xl md:text-2xl text-text-dark font-work font-bold tracking-tight">
              Termination
            </h2>
            <p className="text-sm sm:text-base md:text-lg leading-relaxed text-text-dark/80 wrap-break-word">
              We may suspend or terminate Your access to the Service
              immediately, without prior notice or liability, if You breach
              these Terms, engage in wrongdoing, or if required by law or to
              protect users and the public. You may also request Account
              termination and data deletion through Your Account settings or by
              contacting Us, subject to legal retention obligations.
            </p>

            <h2 className="mt-3 sm:mt-5 text-lg sm:text-xl md:text-2xl text-text-dark font-work font-bold tracking-tight">
              Disclaimer of Warranties
            </h2>
            <p className="text-sm sm:text-base md:text-lg leading-relaxed text-text-dark/80 wrap-break-word">
              Your use of the Service is at Your sole risk. The Service is
              provided on an &ldquo;AS IS&rdquo; and &ldquo;AS AVAILABLE&rdquo;
              basis without warranties of any kind, whether express or implied.
              While We strive to protect Your information and keep the Service
              running reliably, We do not guarantee uninterrupted, error-free,
              or completely secure operation.
            </p>

            <h2 className="mt-3 sm:mt-5 text-lg sm:text-xl md:text-2xl text-text-dark font-work font-bold tracking-tight">
              Limitation of Liability
            </h2>
            <p className="text-sm sm:text-base md:text-lg leading-relaxed text-text-dark/80 wrap-break-word">
              To the fullest extent permitted by applicable law, the Company and
              its Affiliates, directors, employees, partners, agents, and
              suppliers shall not be liable for any indirect, incidental,
              special, consequential, or punitive damages, including loss of
              profits, data, goodwill, or access, arising out of or related to
              Your use of or inability to use the Service.
            </p>

            <h2 className="mt-3 sm:mt-5 text-lg sm:text-xl md:text-2xl text-text-dark font-work font-bold tracking-tight">
              Links to Other Websites
            </h2>
            <p className="text-sm sm:text-base md:text-lg leading-relaxed text-text-dark/80 wrap-break-word">
              Our Service may contain links to third-party websites or services
              that are not operated by Us. If You click on a third party link,
              You will be directed to that third party&apos;s site. We strongly
              advise You to review the terms and privacy policies of every site
              You visit.
            </p>
            <p className="text-sm sm:text-base md:text-lg leading-relaxed text-text-dark/80 wrap-break-word">
              We have no control over and assume no responsibility for the
              content, privacy policies or practices of any third party sites or
              services.
            </p>

            <h2 className="mt-3 sm:mt-5 text-lg sm:text-xl md:text-2xl text-text-dark font-work font-bold tracking-tight">
              Governing Law
            </h2>
            <p className="text-sm sm:text-base md:text-lg leading-relaxed text-text-dark/80 wrap-break-word">
              These Terms shall be governed by and construed in accordance with
              the laws of Nigeria, without regard to conflict of law principles.
              Any disputes arising from these Terms or the Service shall be
              subject to the jurisdiction of the appropriate courts in Nigeria.
            </p>

            <h2 className="mt-3 sm:mt-5 text-lg sm:text-xl md:text-2xl text-text-dark font-work font-bold tracking-tight">
              Changes to these Terms of Service
            </h2>
            <p className="text-sm sm:text-base md:text-lg leading-relaxed text-text-dark/80 wrap-break-word">
              We may update Our Terms of Service from time to time. We will
              notify You of any changes by posting the new Terms of Service on
              this page.
              <br />
              We will let You know via email and/or a prominent notice on Our
              Service, prior to the change becoming effective and update the
              &ldquo;Last updated&rdquo; date at the top of this Terms of
              Service.
            </p>
            <p className="text-sm sm:text-base md:text-lg leading-relaxed text-text-dark/80 wrap-break-word">
              You are advised to review this Terms of Service periodically for
              any changes. Changes to this Terms of Service are effective when
              they are posted on this page.
            </p>

            <h2 className="mt-3 sm:mt-5 text-lg sm:text-xl md:text-2xl text-text-dark font-work font-bold tracking-tight">
              Contact Us
            </h2>
            <p className="text-sm sm:text-base md:text-lg leading-relaxed text-text-dark/80 wrap-break-word">
              If you have any questions about these Terms of Service, You can
              contact us by visiting this page on our website:{" "}
              <a
                href="https://e-limi.africa/"
                className="text-primary underline hover:text-primary-hover transition-colors break-all"
              >
                https://e-limi.africa/
              </a>
            </p>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}
