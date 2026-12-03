import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  BusinessLocationSource,
  BusinessLocationType,
  BusinessProfileIntake,
  BusinessVerificationMethod,
  DayHours,
  GeoCoordinates,
  ProjectData,
  WebsiteTemplateSummary,
} from "../../types";
import {
  checkWebsiteSlug,
  createWebsiteProject,
  generateWebsitePreviewToken,
  publishWebsiteProject,
  reverseGeocodeLocation,
  uploadBusinessProfileAsset,
} from "../../api/client";

export interface BusinessCategoryOption {
  value: string;
  label: string;
  keywords: string;
}

export const WIZARD_BUSINESS_CATEGORIES: BusinessCategoryOption[] = [
  { value: "retail_store", label: "Retail Store", keywords: "shop store boutique merchandise" },
  { value: "restaurant", label: "Restaurant / Cafe", keywords: "dining food eatery bistro cafe" },
  { value: "cafe", label: "Cafe / Bakery", keywords: "coffee tea bakery pastry" },
  { value: "health_clinic", label: "Healthcare & Clinic", keywords: "medical doctor clinic hospital" },
  { value: "salon_spa", label: "Salon & Spa", keywords: "beauty hair wellness massage" },
  { value: "coaching_education", label: "Education & Coaching", keywords: "school academy tutoring classes training" },
  { value: "home_services", label: "Home Services", keywords: "plumber electrician repair cleaning maintenance" },
  { value: "real_estate", label: "Real Estate", keywords: "property housing broker apartments" },
  { value: "automotive", label: "Automotive", keywords: "car garage mechanic repair dealership" },
  { value: "it_software", label: "IT & Software", keywords: "tech software agency digital consulting" },
  { value: "travel_transport", label: "Travel & Transport", keywords: "tourism logistics taxi cab tours" },
  { value: "financial_services", label: "Financial Services", keywords: "bank accounting tax insurance advisory" },
  { value: "other", label: "Other (Specify Custom Category)", keywords: "other custom general" },
];

export interface LandingTemplatePreset {
  id: string;
  name: string;
  tagline: string;
  badge: string;
  accentColor: string;
  bgColor: string;
  textColor: string;
  layoutStyle: "centered" | "action-split" | "gallery-warm" | "minimal";
}

export const GBP_LANDING_TEMPLATES: LandingTemplatePreset[] = [
  {
    id: "local-business-spotlight",
    name: "Local Business Spotlight",
    tagline: "Balanced neighborhood profile with hero CTA, hours, and directions",
    badge: "Recommended",
    accentColor: "#1a73e8",
    bgColor: "#ffffff",
    textColor: "#0f172a",
    layoutStyle: "centered",
  },
  {
    id: "service-booking-pro",
    name: "Service & Booking Pro",
    tagline: "Direct-response header for clinics, salons, and home services",
    badge: "Popular",
    accentColor: "#0f766e",
    bgColor: "#f8fafc",
    textColor: "#0f172a",
    layoutStyle: "action-split",
  },
  {
    id: "modern-storefront-gallery",
    name: "Modern Storefront & Gallery",
    tagline: "Photo-first showcase for cafes, boutiques, studios, and restaurants",
    badge: "Visual",
    accentColor: "#b45309",
    bgColor: "#fffbeb",
    textColor: "#1c1917",
    layoutStyle: "gallery-warm",
  },
  {
    id: "clean-minimal-profile",
    name: "Clean Minimal Profile",
    tagline: "Crisp high-contrast card with scannable schedule and inquiry form",
    badge: "Minimal",
    accentColor: "#18181b",
    bgColor: "#ffffff",
    textColor: "#18181b",
    layoutStyle: "minimal",
  },
];

export const WEEK_DAYS: Array<DayHours["day"]> = [
  "monday",
  "tuesday",
  "wednesday",
  "thursday",
  "friday",
  "saturday",
  "sunday",
];

const TOTAL_STEPS = 8;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 25 * 1024 * 1024;
const ALLOWED_IMAGE_EXTS = [".png", ".jpg", ".jpeg", ".webp"];
const ALLOWED_VIDEO_EXTS = [".mp4", ".webm", ".mov"];
const PHONE_REGEX = /^[+]?[0-9\s\-()]{7,25}$/;
const BASE_URL = (import.meta.env?.VITE_API_BASE_URL as string | undefined) ?? "";

export function autoSlugFromBusinessName(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 32);
}

export function isValidPhoneNumber(phone: string): boolean {
  const clean = phone.trim();
  if (!PHONE_REGEX.test(clean)) return false;
  const digits = clean.replace(/\D/g, "");
  return digits.length >= 7 && digits.length <= 15;
}

export function isValidOptionalHttpUrl(url: string): boolean {
  const clean = url.trim();
  if (!clean) return true;
  try {
    const parsed = new URL(clean);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function getGeolocationErrorMessage(err: { code?: number; message?: string } | null | undefined): string {
  if (!err || typeof err.code !== "number") {
    return "Could not detect your location. Please enter your location manually.";
  }
  if (err.code === 1) {
    return "Location permission was denied. Enable location access in your browser/device settings or enter your location manually.";
  }
  if (err.code === 2) {
    return "Location information is unavailable from your device. Please enter your location manually.";
  }
  if (err.code === 3) {
    return "Location request timed out. Please try again or enter your location manually.";
  }
  return "Could not detect your location. Please enter your location manually.";
}

async function fileToBase64(file: File): Promise<string> {
  if (typeof file.arrayBuffer === "function") {
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    let binary = "";
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
    }
    return btoa(binary);
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const idx = result.indexOf(",");
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });
}

function getCategoryDisplayLabel(value: string, custom: string): string {
  if (!value) return "Business Category";
  if (value === "other") return custom.trim() || "Local Business";
  return WIZARD_BUSINESS_CATEGORIES.find((c) => c.value === value)?.label || value;
}

interface PendingAssetFile {
  file: File;
  previewUrl: string;
}

export interface CreateWebsiteWizardModalProps {
  isOpen: boolean;
  templates: WebsiteTemplateSummary[];
  isLoadingTemplates: boolean;
  selectedTemplate: string;
  onSelectTemplate: (templateId: string) => void;
  onPreviewTemplate: (template: WebsiteTemplateSummary) => void;
  onClose: () => void;
  onCreated: (project: ProjectData) => void;
  /** Optional dependency injection for unit testing */
  geolocationApi?: {
    getCurrentPosition: (
      success: (pos: GeolocationPosition) => void,
      error?: (err: GeolocationPositionError) => void,
      options?: PositionOptions
    ) => void;
  } | null;
  reverseGeocodeFn?: (lat: number, lon: number) => Promise<{
    resolved: boolean;
    latitude: number;
    longitude: number;
    street_address?: string | null;
    city?: string | null;
    state_region?: string | null;
    postal_code?: string | null;
    country?: string | null;
  }>;
  createProjectFn?: typeof createWebsiteProject;
  uploadAssetFn?: typeof uploadBusinessProfileAsset;
  checkSlugFn?: typeof checkWebsiteSlug;
  publishProjectFn?: typeof publishWebsiteProject;
  getPreviewTokenFn?: typeof generateWebsitePreviewToken;
}

interface LiveBusinessCardPreviewProps {
  businessName: string;
  categoryLabel: string;
  logoPreviewUrl: string | null;
  photoPreviewUrls: string[];
  locationType: BusinessLocationType;
  formattedAddress: string;
  serviceAreas: string[];
  geoCoordinates: GeoCoordinates | null;
  phone: string;
  websiteUrl: string;
  description: string;
  hours: DayHours[];
  hoursConfigured: boolean;
}

const LiveBusinessCardPreview: React.FC<LiveBusinessCardPreviewProps> = ({
  businessName,
  categoryLabel,
  logoPreviewUrl,
  photoPreviewUrls,
  locationType,
  formattedAddress,
  serviceAreas,
  geoCoordinates,
  phone,
  websiteUrl,
  description,
  hours,
  hoursConfigured,
}) => {
  const firstOpenDay = hours.find((h) => !h.is_closed);
  return (
    <div
      data-testid="wizard-live-preview-card"
      style={{
        background: "#ffffff",
        border: "1px solid var(--border, #e2e8f0)",
        borderRadius: "20px",
        overflow: "hidden",
        boxShadow: "0 14px 30px -12px rgba(15, 23, 42, 0.16)",
        maxWidth: "360px",
        margin: "0 auto",
        color: "#0f172a",
      }}
    >
      {/* Mobile status chrome */}
      <div
        style={{
          padding: "0.5rem 0.9rem",
          background: "#f8fafc",
          borderBottom: "1px solid #e2e8f0",
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          fontSize: "0.7rem",
          color: "#64748b",
          fontWeight: 600,
        }}
      >
        <span>Google Business-style Profile Preview</span>
        <span>Live</span>
      </div>

      {/* Cover photo banner if uploaded */}
      {photoPreviewUrls.length > 0 ? (
        <div
          style={{
            height: "110px",
            display: "grid",
            gridTemplateColumns: photoPreviewUrls.length > 1 ? "2fr 1fr" : "1fr",
            gap: "2px",
            backgroundColor: "#e2e8f0",
          }}
        >
          <img
            src={photoPreviewUrls[0]}
            alt="Storefront preview"
            style={{ width: "100%", height: "110px", objectFit: "cover" }}
          />
          {photoPreviewUrls.length > 1 && (
            <img
              src={photoPreviewUrls[1]}
              alt="Business preview"
              style={{ width: "100%", height: "110px", objectFit: "cover" }}
            />
          )}
        </div>
      ) : (
        <div
          style={{
            height: "54px",
            background: "linear-gradient(135deg, #1a73e8 0%, #3b82f6 100%)",
          }}
        />
      )}

      {/* Profile Header */}
      <div style={{ padding: "1rem" }}>
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginBottom: "0.75rem" }}>
          <div
            style={{
              width: "46px",
              height: "46px",
              borderRadius: "12px",
              background: "#eff6ff",
              border: "1px solid #bfdbfe",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              overflow: "hidden",
              flexShrink: 0,
              fontWeight: 800,
              color: "#1a73e8",
              fontSize: "1.1rem",
            }}
          >
            {logoPreviewUrl ? (
              <img
                src={logoPreviewUrl}
                alt="Logo"
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
            ) : (
              (businessName.trim()[0] || "B").toUpperCase()
            )}
          </div>
          <div style={{ minWidth: 0 }}>
            <div
              data-testid="live-preview-business-name"
              style={{ fontWeight: 700, fontSize: "1rem", color: "#0f172a", wordBreak: "break-word" }}
            >
              {businessName.trim() || "Your Business Name"}
            </div>
            <div
              data-testid="live-preview-category"
              style={{ fontSize: "0.78rem", color: "#475569", marginTop: "0.1rem" }}
            >
              {categoryLabel}
            </div>
          </div>
        </div>

        {/* Quick Action Pills: Call / Directions / Share */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(3, 1fr)",
            gap: "0.45rem",
            paddingBottom: "0.8rem",
            borderBottom: "1px solid #f1f5f9",
            marginBottom: "0.8rem",
            textAlign: "center",
            fontSize: "0.7rem",
            fontWeight: 600,
            color: "#1a73e8",
          }}
        >
          <div
            style={{
              padding: "0.4rem 0.25rem",
              borderRadius: "999px",
              background: phone.trim() ? "#eff6ff" : "#f8fafc",
              color: phone.trim() ? "#1a73e8" : "#94a3b8",
            }}
          >
            📞 Call
          </div>
          <div
            style={{
              padding: "0.4rem 0.25rem",
              borderRadius: "999px",
              background: formattedAddress || geoCoordinates ? "#eff6ff" : "#f8fafc",
              color: formattedAddress || geoCoordinates ? "#1a73e8" : "#94a3b8",
            }}
          >
            📍 Directions
          </div>
          <div
            style={{
              padding: "0.4rem 0.25rem",
              borderRadius: "999px",
              background: "#eff6ff",
            }}
          >
            🔗 Share
          </div>
        </div>

        {/* Details rows */}
        <div style={{ display: "flex", flexDirection: "column", gap: "0.55rem", fontSize: "0.78rem", color: "#334155" }}>
          <div style={{ display: "flex", gap: "0.45rem", alignItems: "flex-start" }}>
            <span>📍</span>
            <div data-testid="live-preview-location">
              {locationType === "service_area" ? (
                serviceAreas.length > 0 ? (
                  <span>Serves: {serviceAreas.join(", ")}</span>
                ) : (
                  <span style={{ color: "#94a3b8" }}>Service areas will appear here</span>
                )
              ) : formattedAddress ? (
                <span>{formattedAddress}</span>
              ) : (
                <span style={{ color: "#94a3b8" }}>Street address will appear here</span>
              )}
              {geoCoordinates && (
                <div style={{ fontSize: "0.68rem", color: "#15803d", marginTop: "0.15rem" }}>
                  Map Pin: {geoCoordinates.latitude.toFixed(4)}, {geoCoordinates.longitude.toFixed(4)}
                </div>
              )}
            </div>
          </div>

          <div style={{ display: "flex", gap: "0.45rem", alignItems: "center" }}>
            <span>📞</span>
            <span data-testid="live-preview-phone">
              {phone.trim() || <span style={{ color: "#94a3b8" }}>Direct phone number</span>}
            </span>
          </div>

          {websiteUrl.trim() && (
            <div style={{ display: "flex", gap: "0.45rem", alignItems: "center", wordBreak: "break-all" }}>
              <span>🌐</span>
              <span data-testid="live-preview-website" style={{ color: "#1a73e8" }}>
                {websiteUrl.trim()}
              </span>
            </div>
          )}

          <div style={{ display: "flex", gap: "0.45rem", alignItems: "center" }}>
            <span>🕒</span>
            <span data-testid="live-preview-hours">
              {hoursConfigured && firstOpenDay ? (
                <span>
                  Open {firstOpenDay.day}: {firstOpenDay.opens || "09:00"} – {firstOpenDay.closes || "18:00"}
                </span>
              ) : (
                <span style={{ color: "#94a3b8" }}>Business hours (optional)</span>
              )}
            </span>
          </div>

          {description.trim() && (
            <div
              data-testid="live-preview-description"
              style={{
                marginTop: "0.25rem",
                padding: "0.55rem 0.65rem",
                borderRadius: "8px",
                background: "#f8fafc",
                color: "#334155",
                fontSize: "0.74rem",
                lineHeight: 1.45,
              }}
            >
              {description.trim().slice(0, 140)}
              {description.trim().length > 140 ? "..." : ""}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const CreateWebsiteWizardModal: React.FC<CreateWebsiteWizardModalProps> = ({
  isOpen,
  templates,
  isLoadingTemplates,
  selectedTemplate,
  onSelectTemplate,
  onPreviewTemplate,
  onClose,
  onCreated,
  geolocationApi,
  reverseGeocodeFn = reverseGeocodeLocation,
  createProjectFn = createWebsiteProject,
  uploadAssetFn = uploadBusinessProfileAsset,
  checkSlugFn = checkWebsiteSlug,
  publishProjectFn = publishWebsiteProject,
  getPreviewTokenFn = generateWebsitePreviewToken,
}) => {
  const [step, setStep] = useState<number>(1);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [stepError, setStepError] = useState<Record<string, string>>({});

  // Step 1 — Business Name, Category & Slug
  const [businessName, setBusinessName] = useState("");
  const [slug, setSlug] = useState("");
  const [slugEditedManually, setSlugEditedManually] = useState(false);
  const [isCheckingSlug, setIsCheckingSlug] = useState(false);
  const [slugStatus, setSlugStatus] = useState<{ available: boolean; message: string } | null>(null);
  const lastSlugRef = useRef("");
  const [categorySearch, setCategorySearch] = useState("");
  const [businessCategory, setBusinessCategory] = useState("");
  const [customCategory, setCustomCategory] = useState("");

  // Step 2 — Location / Service Area (Manual + User-Clicked Auto-Detect)
  const [locationType, setLocationType] = useState<BusinessLocationType>("physical_address");
  const [locationSource, setLocationSource] = useState<BusinessLocationSource>("manual");
  const [streetAddress, setStreetAddress] = useState("");
  const [city, setCity] = useState("");
  const [stateRegion, setStateRegion] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [country, setCountry] = useState("IN");
  const [geoCoordinates, setGeoCoordinates] = useState<GeoCoordinates | null>(null);
  const [serviceAreas, setServiceAreas] = useState<string[]>([]);
  const [serviceAreaInput, setServiceAreaInput] = useState("");
  const [isDetectingLocation, setIsDetectingLocation] = useState(false);
  const [geoMessage, setGeoMessage] = useState<{ type: "info" | "success" | "error"; text: string } | null>(null);
  const streetInputRef = useRef<HTMLInputElement | null>(null);
  const serviceAreaInputRef = useRef<HTMLInputElement | null>(null);

  // Step 3 — Contact Details
  const [phone, setPhone] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");

  // Step 4 — Business Hours (Optional)
  const [hours, setHours] = useState<DayHours[]>(() =>
    WEEK_DAYS.map((day) => ({
      day,
      opens: day === "sunday" ? "" : "09:00",
      closes: day === "sunday" ? "" : "18:00",
      is_closed: day === "sunday",
    }))
  );
  const [hoursSkipped, setHoursSkipped] = useState(false);

  // Step 5 — Business Description (Optional, 750 chars)
  const [businessDescription, setBusinessDescription] = useState("");

  // Step 6 — Photos & Logo (Optional)
  const [logoFile, setLogoFile] = useState<PendingAssetFile | null>(null);
  const [photoFiles, setPhotoFiles] = useState<PendingAssetFile[]>([]);
  const [mediaError, setMediaError] = useState<string | null>(null);

  // Step 7 — Verification Proof (Optional, Never Shown on Public Site)
  const [verificationMethod, setVerificationMethod] = useState<BusinessVerificationMethod | "">("");
  const [verificationVideoFile, setVerificationVideoFile] = useState<File | null>(null);
  const [verificationContact, setVerificationContact] = useState("");

  // Step 8 — Template Selection & Publish Option
  const [chosenTemplateId, setChosenTemplateId] = useState<string>("local-business-spotlight");
  const [publishImmediately, setPublishImmediately] = useState<boolean>(true);
  const [showAllCatalogTemplates, setShowAllCatalogTemplates] = useState<boolean>(false);

  // Ready-to-Share Post-Creation State
  const [createdProject, setCreatedProject] = useState<ProjectData | null>(null);
  const [readyPreviewUrl, setReadyPreviewUrl] = useState<string | null>(null);
  const [readyCopySuccess, setReadyCopySuccess] = useState<boolean>(false);
  const [isPublishingReady, setIsPublishingReady] = useState<boolean>(false);

  useEffect(() => {
    if (!isOpen) return;
    setStep(1);
    setIsSubmitting(false);
    setSubmitError(null);
    setStepError({});
    setBusinessName("");
    setSlug("");
    setSlugEditedManually(false);
    setSlugStatus(null);
    setCategorySearch("");
    setBusinessCategory("");
    setCustomCategory("");
    setLocationType("physical_address");
    setLocationSource("manual");
    setStreetAddress("");
    setCity("");
    setStateRegion("");
    setPostalCode("");
    setCountry("IN");
    setGeoCoordinates(null);
    setServiceAreas([]);
    setServiceAreaInput("");
    setIsDetectingLocation(false);
    setGeoMessage(null);
    setPhone("");
    setWebsiteUrl("");
    setHours(
      WEEK_DAYS.map((day) => ({
        day,
        opens: day === "sunday" ? "" : "09:00",
        closes: day === "sunday" ? "" : "18:00",
        is_closed: day === "sunday",
      }))
    );
    setHoursSkipped(false);
    setBusinessDescription("");
    setLogoFile(null);
    setPhotoFiles([]);
    setMediaError(null);
    setVerificationMethod("");
    setVerificationVideoFile(null);
    setVerificationContact("");
    const defaultTpl =
      GBP_LANDING_TEMPLATES.some((t) => t.id === selectedTemplate)
        ? selectedTemplate
        : "local-business-spotlight";
    setChosenTemplateId(defaultTpl);
    setPublishImmediately(true);
    setShowAllCatalogTemplates(false);
    setCreatedProject(null);
    setReadyPreviewUrl(null);
    setReadyCopySuccess(false);
    setIsPublishingReady(false);
  }, [isOpen, selectedTemplate]);

  const filteredCategories = useMemo(() => {
    const q = categorySearch.trim().toLowerCase();
    if (!q) return WIZARD_BUSINESS_CATEGORIES;
    return WIZARD_BUSINESS_CATEGORIES.filter(
      (c) =>
        c.label.toLowerCase().includes(q) ||
        c.value.toLowerCase().includes(q) ||
        c.keywords.includes(q)
    );
  }, [categorySearch]);

  if (!isOpen) return null;

  const verifySlugAvailability = async (candidate: string) => {
    const clean = candidate.trim().toLowerCase();
    if (clean.length < 3) {
      setSlugStatus({ available: false, message: "Subdomain slug must be at least 3 characters" });
      return;
    }
    lastSlugRef.current = clean;
    setIsCheckingSlug(true);
    try {
      const res = await checkSlugFn(clean);
      if (lastSlugRef.current === clean) {
        setSlugStatus({
          available: res.available,
          message: res.available
            ? `URL '${res.slug}' is available`
            : res.reason || `URL '${res.slug}' is unavailable`,
        });
      }
    } catch (err: any) {
      if (lastSlugRef.current === clean) {
        setSlugStatus({
          available: false,
          message: err?.message || "Could not verify slug availability",
        });
      }
    } finally {
      if (lastSlugRef.current === clean) {
        setIsCheckingSlug(false);
      }
    }
  };

  const handleBusinessNameChange = (value: string) => {
    setBusinessName(value);
    if (stepError.businessName) {
      setStepError((prev) => ({ ...prev, businessName: "" }));
    }
    if (!slugEditedManually) {
      const nextSlug = autoSlugFromBusinessName(value);
      setSlug(nextSlug);
      if (nextSlug.length >= 3) {
        verifySlugAvailability(nextSlug);
      } else {
        setSlugStatus(null);
      }
    }
  };

  const focusManualLocationInput = () => {
    setLocationSource("manual");
    setGeoMessage(null);
    if (locationType === "physical_address") {
      streetInputRef.current?.focus();
    } else {
      serviceAreaInputRef.current?.focus();
    }
  };

  const handleDetectMyLocation = () => {
    const geo =
      geolocationApi !== undefined
        ? geolocationApi
        : typeof navigator !== "undefined" && navigator.geolocation
          ? navigator.geolocation
          : null;

    if (!geo || typeof geo.getCurrentPosition !== "function") {
      setGeoMessage({
        type: "error",
        text: "Geolocation is not supported by this browser. Please enter your location manually.",
      });
      focusManualLocationInput();
      return;
    }

    setIsDetectingLocation(true);
    setGeoMessage({ type: "info", text: "Detecting location... Approve browser location permission if prompted." });

    geo.getCurrentPosition(
      async (position) => {
        const lat = Number(position.coords.latitude.toFixed(6));
        const lon = Number(position.coords.longitude.toFixed(6));
        const acc =
          typeof position.coords.accuracy === "number" ? Math.round(position.coords.accuracy) : undefined;

        setGeoCoordinates({ latitude: lat, longitude: lon, accuracy_meters: acc ?? null });
        setLocationSource("auto_detected");
        setStepError((prev) => ({ ...prev, location: "" }));

        try {
          const rev = await reverseGeocodeFn(lat, lon);
          if (rev && rev.resolved) {
            if (rev.street_address && !streetAddress.trim()) setStreetAddress(rev.street_address);
            if (rev.city) {
              setCity(rev.city);
              if (locationType === "service_area" && !serviceAreas.includes(rev.city)) {
                setServiceAreas((prev) => [...prev, rev.city as string]);
              }
            }
            if (rev.state_region) setStateRegion(rev.state_region);
            if (rev.postal_code) {
              setPostalCode(rev.postal_code);
              if (locationType === "service_area" && !serviceAreas.includes(rev.postal_code)) {
                setServiceAreas((prev) => [...prev, rev.postal_code as string]);
              }
            }
            if (rev.country) setCountry(rev.country);
            setGeoMessage({
              type: "success",
              text: "Location detected and fields pre-filled. Please review or edit below.",
            });
          } else {
            setGeoMessage({
              type: "info",
              text: `Coordinates captured (${lat}, ${lon}). Reverse geocoding was unavailable; confirm or enter your address below.`,
            });
          }
        } catch {
          setGeoMessage({
            type: "info",
            text: `Coordinates captured (${lat}, ${lon}). Confirm or enter your address fields below.`,
          });
        } finally {
          setIsDetectingLocation(false);
        }
      },
      (err) => {
        setIsDetectingLocation(false);
        setGeoMessage({
          type: "error",
          text: getGeolocationErrorMessage(err),
        });
        if (locationType === "physical_address") {
          streetInputRef.current?.focus();
        } else {
          serviceAreaInputRef.current?.focus();
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0,
      }
    );
  };

  const addServiceAreaTokens = (raw: string) => {
    const tokens = raw
      .split(",")
      .map((t) => t.trim())
      .filter((t) => t.length > 0);
    if (tokens.length === 0) return;
    setServiceAreas((prev) => {
      const merged = [...prev];
      for (const t of tokens) {
        if (!merged.some((existing) => existing.toLowerCase() === t.toLowerCase())) {
          merged.push(t);
        }
      }
      return merged;
    });
    setServiceAreaInput("");
    setStepError((prev) => ({ ...prev, location: "" }));
  };

  const getEffectiveServiceAreas = (): string[] => {
    const extra = serviceAreaInput
      .split(",")
      .map((t) => t.trim())
      .filter((t) => t.length > 0);
    const combined = [...serviceAreas];
    for (const t of extra) {
      if (!combined.some((x) => x.toLowerCase() === t.toLowerCase())) {
        combined.push(t);
      }
    }
    return combined;
  };

  const validateCurrentStep = (targetStep: number): boolean => {
    const errors: Record<string, string> = {};

    if (targetStep === 1) {
      if (businessName.trim().length < 2) {
        errors.businessName = "Official business name is required (minimum 2 characters).";
      }
      if (slug.trim().length < 3) {
        errors.slug = "Subdomain slug must be at least 3 characters.";
      } else if (slugStatus && !slugStatus.available) {
        errors.slug = slugStatus.message || "Subdomain slug is unavailable.";
      }
      if (!businessCategory) {
        errors.businessCategory = "Please select a primary business category.";
      } else if (businessCategory === "other" && !customCategory.trim()) {
        errors.businessCategory = "Please enter your custom business category.";
      }
    } else if (targetStep === 2) {
      if (locationType === "physical_address") {
        const hasAddress = Boolean(streetAddress.trim() && city.trim());
        const hasCoordsAndCity = Boolean(geoCoordinates && city.trim());
        if (!hasAddress && !hasCoordsAndCity) {
          errors.location =
            "Enter your street address and city (or detect your location and confirm your city).";
        }
      } else if (getEffectiveServiceAreas().length === 0) {
        errors.location = "Add at least one city, PIN code, or region to your service area.";
      }
    } else if (targetStep === 3) {
      if (!phone.trim()) {
        errors.phone = "A direct business phone number is required.";
      } else if (!isValidPhoneNumber(phone)) {
        errors.phone = "Enter a valid phone number (7–15 digits, e.g. +91 98765 43210).";
      }
      if (websiteUrl.trim() && !isValidOptionalHttpUrl(websiteUrl)) {
        errors.websiteUrl = "Website URL must begin with http:// or https://.";
      }
    }

    setStepError(errors);
    return Object.keys(errors).length === 0;
  };

  const handleNext = () => {
    if (!validateCurrentStep(step)) return;
    if (step === 2 && locationType === "service_area" && serviceAreaInput.trim()) {
      addServiceAreaTokens(serviceAreaInput);
    }
    if (step === 4) {
      setHoursSkipped(false);
    }
    setStep((prev) => Math.min(TOTAL_STEPS, prev + 1));
  };

  const handleSkipStep = () => {
    setStepError({});
    if (step === 4) {
      setHoursSkipped(true);
    } else if (step === 5) {
      setBusinessDescription("");
    } else if (step === 6) {
      setLogoFile(null);
      setPhotoFiles([]);
      setMediaError(null);
    } else if (step === 7) {
      setVerificationMethod("");
      setVerificationVideoFile(null);
      setVerificationContact("");
    }
    setStep((prev) => Math.min(TOTAL_STEPS, prev + 1));
  };

  const handleBack = () => {
    setStepError({});
    setSubmitError(null);
    setStep((prev) => Math.max(1, prev - 1));
  };

  const handleCopyMondayToWeekdays = () => {
    const mon = hours.find((h) => h.day === "monday");
    if (!mon) return;
    setHours((prev) =>
      prev.map((h) =>
        ["tuesday", "wednesday", "thursday", "friday"].includes(h.day)
          ? { ...h, opens: mon.opens, closes: mon.closes, is_closed: mon.is_closed }
          : h
      )
    );
  };

  const validateImageFile = (file: File): string | null => {
    const lower = file.name.toLowerCase();
    if (!ALLOWED_IMAGE_EXTS.some((ext) => lower.endsWith(ext))) {
      return `Unsupported image '${file.name}'. Allowed: PNG, JPG, JPEG, WEBP.`;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      return `'${file.name}' exceeds the 5 MB image limit.`;
    }
    return null;
  };

  const handleLogoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setMediaError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const err = validateImageFile(file);
    if (err) {
      setMediaError(err);
      return;
    }
    const previewUrl = typeof URL !== "undefined" && URL.createObjectURL ? URL.createObjectURL(file) : "";
    setLogoFile({ file, previewUrl });
  };

  const handlePhotoFilesChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setMediaError(null);
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    const next: PendingAssetFile[] = [];
    for (const file of files) {
      const err = validateImageFile(file);
      if (err) {
        setMediaError(err);
        return;
      }
      const previewUrl = typeof URL !== "undefined" && URL.createObjectURL ? URL.createObjectURL(file) : "";
      next.push({ file, previewUrl });
    }
    setPhotoFiles((prev) => [...prev, ...next].slice(0, 12));
  };

  const handleVerificationVideoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setMediaError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    const lower = file.name.toLowerCase();
    if (!ALLOWED_VIDEO_EXTS.some((ext) => lower.endsWith(ext))) {
      setMediaError(`Unsupported verification video '${file.name}'. Allowed: MP4, WEBM, MOV.`);
      return;
    }
    if (file.size > MAX_VIDEO_BYTES) {
      setMediaError(`Verification video '${file.name}' exceeds 25 MB size cap.`);
      return;
    }
    setVerificationVideoFile(file);
  };

  const handleCreateLandingPage = async () => {
    if (!chosenTemplateId) {
      setStepError({ template: "Please choose a landing page template." });
      return;
    }
    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const cleanName = businessName.trim();
      const cleanSlug = slug.trim().toLowerCase() || autoSlugFromBusinessName(cleanName);
      const effectiveAreas = getEffectiveServiceAreas();
      const cleanDesc = businessDescription.trim().slice(0, 750) || undefined;
      const activeHours = hoursSkipped ? [] : hours;

      const hasVerificationInput = Boolean(
        verificationMethod &&
          ((verificationMethod === "video" && verificationVideoFile) ||
            (verificationMethod !== "video" && verificationContact.trim()))
      );

      const addressObj = {
        phone: phone.trim(),
        street_address: streetAddress.trim() || undefined,
        city: city.trim() || undefined,
        state_region: stateRegion.trim() || undefined,
        postal_code: postalCode.trim() || undefined,
        country: country.trim().toUpperCase() || "IN",
        latitude: geoCoordinates?.latitude,
        longitude: geoCoordinates?.longitude,
      };

      const businessProfile: BusinessProfileIntake = {
        business_name: cleanName,
        category: businessCategory || "local_service",
        business_category: businessCategory || "local_service",
        business_category_custom:
          businessCategory === "other" ? customCategory.trim() || undefined : undefined,
        description: cleanDesc,
        business_description: cleanDesc,
        location_type: locationType,
        location_source: locationSource,
        nap: addressObj,
        address: addressObj,
        service_areas: effectiveAreas,
        service_area_cities: effectiveAreas,
        geo_coordinates: geoCoordinates,
        phone: phone.trim(),
        website_url: websiteUrl.trim() || undefined,
        hours: activeHours,
        business_hours: activeHours,
        services_or_products: [],
        languages: ["en"],
        faqs: [],
        verification_method: verificationMethod || undefined,
        verification_contact: verificationContact.trim() || undefined,
        verification_status: hasVerificationInput ? "pending_review" : "unverified",
        factual_declaration: true,
        ad_monetization_opt_in: false,
      };

      let created = await createProjectFn({
        name: cleanName,
        slug: cleanSlug,
        template_id: chosenTemplateId,
        business_profile: businessProfile,
      });

      if (logoFile) {
        const b64 = await fileToBase64(logoFile.file);
        const up = await uploadAssetFn(created.id, {
          kind: "logo",
          filename: logoFile.file.name,
          content_base64: b64,
        });
        if (up?.business_profile) {
          created = { ...created, business_profile: up.business_profile };
        }
      }

      for (const item of photoFiles) {
        const b64 = await fileToBase64(item.file);
        const up = await uploadAssetFn(created.id, {
          kind: "photo",
          filename: item.file.name,
          content_base64: b64,
        });
        if (up?.business_profile) {
          created = { ...created, business_profile: up.business_profile };
        }
      }

      if (verificationMethod === "video" && verificationVideoFile) {
        const b64 = await fileToBase64(verificationVideoFile);
        const up = await uploadAssetFn(created.id, {
          kind: "verification_video",
          filename: verificationVideoFile.name,
          content_base64: b64,
        });
        if (up?.business_profile) {
          created = { ...created, business_profile: up.business_profile };
        }
      }

      if (publishImmediately) {
        try {
          await publishProjectFn(created.id, "Initial publish from Business Profile onboarding");
          created = {
            ...created,
            status: 1,
            published_url: `/sites/${created.slug}`,
          };
        } catch (pubErr: any) {
          // Non-fatal: site is still created as draft and can be published from the ready view
          setSubmitError(
            pubErr?.message || "Landing page created as Draft, but immediate publish failed."
          );
        }
      }

      try {
        const tok = await getPreviewTokenFn(created.id);
        setReadyPreviewUrl(`${BASE_URL}${tok.preview_url}`);
      } catch {
        setReadyPreviewUrl(null);
      }

      setCreatedProject(created);
    } catch (err: any) {
      setSubmitError(
        err?.response?.data?.detail || err?.message || "Failed to create business landing page."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePublishFromReady = async () => {
    if (!createdProject) return;
    setIsPublishingReady(true);
    setSubmitError(null);
    try {
      await publishProjectFn(createdProject.id, "Published from Ready-to-Share view");
      setCreatedProject({
        ...createdProject,
        status: 1,
        published_url: `/sites/${createdProject.slug}`,
      });
    } catch (err: any) {
      setSubmitError(err?.message || "Failed to publish landing page.");
    } finally {
      setIsPublishingReady(false);
    }
  };

  const getAbsoluteShareUrl = (proj: ProjectData): string => {
    const rel = proj.published_url || `/sites/${proj.slug}`;
    if (rel.startsWith("http")) return rel;
    if (typeof window !== "undefined" && window.location?.origin) {
      return `${window.location.origin}${rel}`;
    }
    return rel;
  };

  const handleCopyShareUrl = async () => {
    if (!createdProject) return;
    const shareUrl = getAbsoluteShareUrl(createdProject);
    try {
      if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      }
      setReadyCopySuccess(true);
      setTimeout(() => setReadyCopySuccess(false), 2500);
    } catch {
      setReadyCopySuccess(true);
    }
  };

  const categoryLabel = getCategoryDisplayLabel(businessCategory, customCategory);
  const formattedAddress = [
    streetAddress.trim(),
    city.trim(),
    stateRegion.trim(),
    postalCode.trim(),
    streetAddress.trim() || city.trim() || postalCode.trim() ? country.trim() : "",
  ]
    .filter(Boolean)
    .join(", ");
  const effectiveAreas = getEffectiveServiceAreas();

  // ── Ready-to-Share Completion Screen ───────────────────────────────────────
  if (createdProject) {
    const isPublished = createdProject.status === 1;
    const shareUrl = getAbsoluteShareUrl(createdProject);

    return (
      <div
        style={{
          position: "fixed",
          inset: 0,
          zIndex: 1000,
          backgroundColor: "rgba(15, 23, 42, 0.72)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "1rem",
          backdropFilter: "blur(4px)",
        }}
        data-testid="create-website-modal"
      >
        <div
          className="card"
          data-testid="wizard-ready-screen"
          style={{
            width: "100%",
            maxWidth: "980px",
            maxHeight: "94vh",
            overflowY: "auto",
            padding: "1.5rem",
            boxShadow: "0 25px 50px -12px rgba(0, 0, 0, 0.35)",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "flex-start",
              gap: "1rem",
              borderBottom: "1px solid var(--border)",
              paddingBottom: "1rem",
              marginBottom: "1rem",
            }}
          >
            <div>
              <div
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.4rem",
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  padding: "0.2rem 0.65rem",
                  borderRadius: "999px",
                  backgroundColor: isPublished ? "rgba(16, 185, 129, 0.12)" : "rgba(59, 130, 246, 0.12)",
                  color: isPublished ? "#047857" : "var(--primary)",
                  marginBottom: "0.4rem",
                }}
              >
                {isPublished ? "🟢 Published & Live" : "📝 Draft Ready"}
              </div>
              <h2 style={{ fontSize: "1.45rem", fontWeight: 700, margin: 0 }}>
                Your Landing Page is Ready!
              </h2>
              <p style={{ margin: "0.25rem 0 0", fontSize: "0.875rem", color: "var(--text-secondary)" }}>
                <strong>{createdProject.name}</strong> has been pre-populated with your business details.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => onCreated(createdProject)}
              data-testid="ready-open-editor-btn"
            >
              Customize in Editor →
            </button>
          </div>

          {submitError && (
            <div
              style={{
                padding: "0.75rem",
                borderRadius: "var(--radius-sm)",
                backgroundColor: "rgba(239, 68, 68, 0.1)",
                border: "1px solid rgba(239, 68, 68, 0.3)",
                color: "var(--error)",
                fontSize: "0.8125rem",
                marginBottom: "1rem",
              }}
            >
              {submitError}
            </div>
          )}

          {/* Shareable Link & Publish Action Box */}
          <div
            style={{
              padding: "1rem",
              borderRadius: "var(--radius-md)",
              border: "1px solid var(--border)",
              background: "var(--bg-secondary, #f8fafc)",
              marginBottom: "1rem",
              display: "flex",
              flexWrap: "wrap",
              gap: "0.75rem",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <div style={{ minWidth: "240px", flex: 1 }}>
              <div style={{ fontSize: "0.72rem", fontWeight: 700, color: "var(--text-muted)", textTransform: "uppercase" }}>
                Shareable Landing Page Link
              </div>
              <code
                data-testid="ready-shareable-url"
                style={{ display: "block", fontSize: "0.875rem", marginTop: "0.2rem", wordBreak: "break-all" }}
              >
                {shareUrl}
              </code>
            </div>
            <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap" }}>
              {!isPublished ? (
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handlePublishFromReady}
                  disabled={isPublishingReady}
                  data-testid="ready-publish-now-btn"
                >
                  {isPublishingReady ? "Publishing..." : "Publish & Make Live"}
                </button>
              ) : (
                <a
                  href={createdProject.published_url || `/sites/${createdProject.slug}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-sm"
                  data-testid="ready-visit-live-link"
                >
                  Open Public Page ↗
                </a>
              )}
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={handleCopyShareUrl}
                data-testid="ready-copy-share-link-btn"
              >
                {readyCopySuccess ? "✓ Link Copied" : "Copy Shareable Link"}
              </button>
            </div>
          </div>

          {/* Live Preview Frame (strict opaque-origin sandbox matching WebsiteEditor) */}
          <div
            style={{
              border: "1px solid var(--border)",
              borderRadius: "var(--radius-md)",
              overflow: "hidden",
              background: "#f1f5f9",
            }}
          >
            <div
              style={{
                padding: "0.45rem 0.75rem",
                background: "#e2e8f0",
                fontSize: "0.75rem",
                fontWeight: 600,
                color: "#334155",
              }}
            >
              Live Landing Page Preview
            </div>
            {readyPreviewUrl ? (
              <iframe
                src={readyPreviewUrl}
                title="Landing Page Live Preview"
                sandbox="allow-scripts allow-forms"
                style={{ width: "100%", height: "380px", border: "none", background: "#ffffff" }}
                data-testid="ready-preview-iframe"
              />
            ) : (
              <div style={{ padding: "1.5rem" }}>
                <LiveBusinessCardPreview
                  businessName={createdProject.name}
                  categoryLabel={categoryLabel}
                  logoPreviewUrl={logoFile?.previewUrl || null}
                  photoPreviewUrls={photoFiles.map((p) => p.previewUrl).filter(Boolean)}
                  locationType={locationType}
                  formattedAddress={formattedAddress}
                  serviceAreas={effectiveAreas}
                  geoCoordinates={geoCoordinates}
                  phone={phone}
                  websiteUrl={websiteUrl}
                  description={businessDescription}
                  hours={hours}
                  hoursConfigured={!hoursSkipped}
                />
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const progressPct = Math.round((step / TOTAL_STEPS) * 100);
  const catalogTemplatesForExtra = templates.filter(
    (t) => !GBP_LANDING_TEMPLATES.some((preset) => preset.id === t.id)
  );

  // ── 8-Step Split-Screen Onboarding Wizard ──────────────────────────────────
  return (
    <div
      style={{
        position: "fixed",
        inset: 0,
        zIndex: 1000,
        backgroundColor: "#f8fafc",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
      }}
      data-testid="create-website-modal"
    >
      {/* Top Bar: Back arrow, Step X of 8 progress bar, Cancel / Exit */}
      <header
        style={{
          background: "#ffffff",
          borderBottom: "1px solid var(--border, #e2e8f0)",
          padding: "0.75rem 1.5rem",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: "1rem",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
          {step > 1 ? (
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={handleBack}
              disabled={isSubmitting}
              aria-label="Go back"
              data-testid="wizard-back-btn"
            >
              ← Back
            </button>
          ) : (
            <span style={{ fontWeight: 800, color: "var(--primary, #1a73e8)", fontSize: "0.95rem" }}>
              RivinityADS
            </span>
          )}
          <div>
            <div style={{ fontSize: "0.875rem", fontWeight: 700, color: "#0f172a" }}>
              Create Business Landing Page
            </div>
            <div data-testid="wizard-step-counter" style={{ fontSize: "0.72rem", color: "#64748b" }}>
              Step {step} of {TOTAL_STEPS}
            </div>
          </div>
        </div>

        <div style={{ flex: 1, maxWidth: "360px", margin: "0 1rem" }}>
          <div
            style={{
              height: "6px",
              borderRadius: "999px",
              background: "#e2e8f0",
              overflow: "hidden",
            }}
          >
            <div
              data-testid="wizard-progress-fill"
              style={{
                width: `${progressPct}%`,
                height: "100%",
                background: "var(--primary, #1a73e8)",
                transition: "width 0.2s ease",
              }}
            />
          </div>
        </div>

        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => !isSubmitting && onClose()}
          disabled={isSubmitting}
          data-testid="wizard-cancel-btn"
        >
          Cancel / Exit
        </button>
      </header>

      {/* Responsive Split-Screen Body */}
      <div
        style={{
          flex: 1,
          overflowY: "auto",
          padding: "1.5rem",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
          gap: "2rem",
          maxWidth: "1180px",
          width: "100%",
          margin: "0 auto",
          alignItems: "start",
        }}
      >
        {/* Left Column: Live Mobile Business Profile Preview */}
        <aside className="gbp-wizard-preview-col">
          <LiveBusinessCardPreview
            businessName={businessName}
            categoryLabel={categoryLabel}
            logoPreviewUrl={logoFile?.previewUrl || null}
            photoPreviewUrls={photoFiles.map((p) => p.previewUrl).filter(Boolean)}
            locationType={locationType}
            formattedAddress={formattedAddress}
            serviceAreas={effectiveAreas}
            geoCoordinates={geoCoordinates}
            phone={phone}
            websiteUrl={websiteUrl}
            description={businessDescription}
            hours={hours}
            hoursConfigured={!hoursSkipped}
          />
        </aside>

        {/* Right Column: Focused Current Step Card */}
        <section
          className="card"
          style={{
            background: "#ffffff",
            padding: "1.75rem",
            borderRadius: "16px",
            border: "1px solid var(--border, #e2e8f0)",
            boxShadow: "0 10px 25px -10px rgba(15, 23, 42, 0.1)",
          }}
        >
          {submitError && (
            <div
              style={{
                padding: "0.75rem",
                borderRadius: "var(--radius-sm)",
                backgroundColor: "rgba(239, 68, 68, 0.1)",
                border: "1px solid rgba(239, 68, 68, 0.3)",
                color: "var(--error)",
                fontSize: "0.8125rem",
                marginBottom: "1rem",
              }}
              data-testid="create-site-error"
            >
              {submitError}
            </div>
          )}

          {/* STEP 1 — Business Name & Category */}
          {step === 1 && (
            <div data-testid="wizard-step-1" className="space-y-4">
              <div>
                <h2 style={{ fontSize: "1.35rem", fontWeight: 700, margin: 0 }}>
                  Start building your Business Profile
                </h2>
                <p style={{ margin: "0.3rem 0 0", fontSize: "0.85rem", color: "#64748b" }}>
                  Enter your official business name and primary category.
                </p>
              </div>

              <div>
                <label className="form-label" htmlFor="wizard-business-name">
                  Business Name *
                </label>
                <input
                  id="wizard-business-name"
                  type="text"
                  className="form-input"
                  value={businessName}
                  onChange={(e) => handleBusinessNameChange(e.target.value)}
                  placeholder="e.g. Sharma Artisan Bakery"
                  required
                  data-testid="create-site-name-input"
                />
                <p style={{ fontSize: "0.72rem", color: "#64748b", marginTop: "0.3rem" }}>
                  Use your official, real-world business name as it appears on signage, legal documents, or
                  your website—without extra location tags, slogans, or keywords.
                </p>
                {stepError.businessName && (
                  <div style={{ color: "var(--error)", fontSize: "0.75rem", marginTop: "0.25rem" }}>
                    {stepError.businessName}
                  </div>
                )}
              </div>

              <div>
                <label className="form-label" htmlFor="wizard-category-select">
                  Business Category *
                </label>
                <input
                  type="text"
                  className="form-input"
                  value={categorySearch}
                  onChange={(e) => setCategorySearch(e.target.value)}
                  placeholder="Search categories (e.g. Retail, Clinic, Salon, IT)..."
                  style={{ marginBottom: "0.45rem" }}
                  data-testid="wizard-category-search"
                />
                <select
                  id="wizard-category-select"
                  className="form-input"
                  value={businessCategory}
                  onChange={(e) => {
                    setBusinessCategory(e.target.value);
                    if (stepError.businessCategory) {
                      setStepError((prev) => ({ ...prev, businessCategory: "" }));
                    }
                  }}
                  data-testid="wizard-category-select"
                >
                  <option value="">-- Select Primary Category --</option>
                  {filteredCategories.map((cat) => (
                    <option key={cat.value} value={cat.value}>
                      {cat.label}
                    </option>
                  ))}
                </select>
                {businessCategory === "other" && (
                  <input
                    type="text"
                    className="form-input"
                    style={{ marginTop: "0.5rem" }}
                    value={customCategory}
                    onChange={(e) => setCustomCategory(e.target.value)}
                    placeholder="Specify your business category..."
                    data-testid="wizard-custom-category-input"
                  />
                )}
                <p style={{ fontSize: "0.72rem", color: "#64748b", marginTop: "0.3rem" }}>
                  You can change and add secondary categories later.
                </p>
                {stepError.businessCategory && (
                  <div style={{ color: "var(--error)", fontSize: "0.75rem", marginTop: "0.25rem" }}>
                    {stepError.businessCategory}
                  </div>
                )}
              </div>

              <div
                style={{
                  paddingTop: "0.75rem",
                  borderTop: "1px solid var(--border, #e2e8f0)",
                }}
              >
                <label className="form-label" htmlFor="wizard-site-slug" style={{ fontSize: "0.78rem" }}>
                  Subdomain / Site URL Slug *
                </label>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                  <input
                    id="wizard-site-slug"
                    type="text"
                    className="form-input"
                    value={slug}
                    onChange={(e) => {
                      const val = e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, "");
                      setSlug(val);
                      setSlugEditedManually(true);
                      if (stepError.slug) setStepError((prev) => ({ ...prev, slug: "" }));
                      if (val.length >= 3) verifySlugAvailability(val);
                    }}
                    placeholder="e.g. sharma-artisan-bakery"
                    required
                    data-testid="create-site-slug-input"
                  />
                  <span style={{ fontSize: "0.75rem", color: "#64748b", whiteSpace: "nowrap" }}>
                    .rivinityads.com
                  </span>
                </div>
                {isCheckingSlug ? (
                  <span style={{ fontSize: "0.7rem", color: "#64748b" }}>Checking availability...</span>
                ) : (
                  slugStatus && (
                    <span
                      style={{
                        fontSize: "0.7rem",
                        color: slugStatus.available ? "var(--success, #16a34a)" : "var(--error, #dc2626)",
                      }}
                    >
                      {slugStatus.message}
                    </span>
                  )
                )}
                {stepError.slug && (
                  <div style={{ color: "var(--error)", fontSize: "0.75rem", marginTop: "0.2rem" }}>
                    {stepError.slug}
                  </div>
                )}
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", paddingTop: "0.5rem" }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleNext}
                  data-testid="wizard-next-step-btn"
                >
                  Next →
                </button>
              </div>
            </div>
          )}

          {/* STEP 2 — Location / Service Area */}
          {step === 2 && (
            <div data-testid="wizard-step-2" className="space-y-4">
              <div>
                <h2 style={{ fontSize: "1.35rem", fontWeight: 700, margin: 0 }}>
                  Where are you located or serving?
                </h2>
                <p style={{ margin: "0.3rem 0 0", fontSize: "0.85rem", color: "#64748b" }}>
                  Choose whether customers visit a physical address or you travel to customers.
                </p>
              </div>

              {/* Location Mode Toggle */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.5rem" }}>
                <button
                  type="button"
                  className={`btn btn-sm ${locationType === "physical_address" ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => {
                    setLocationType("physical_address");
                    setStepError((prev) => ({ ...prev, location: "" }));
                  }}
                  data-testid="location-type-physical-btn"
                >
                  🏢 Physical Street Address
                </button>
                <button
                  type="button"
                  className={`btn btn-sm ${locationType === "service_area" ? "btn-primary" : "btn-secondary"}`}
                  onClick={() => {
                    setLocationType("service_area");
                    setStepError((prev) => ({ ...prev, location: "" }));
                  }}
                  data-testid="location-type-service-btn"
                >
                  🚚 Service Area Business
                </button>
              </div>

              {/* Manual vs Explicit Auto-Detect */}
              <div
                style={{
                  padding: "0.85rem",
                  borderRadius: "10px",
                  border: "1px solid var(--border, #e2e8f0)",
                  background: "#f8fafc",
                }}
              >
                <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", alignItems: "center" }}>
                  <button
                    type="button"
                    className={`btn btn-sm ${locationSource === "manual" ? "btn-primary" : "btn-secondary"}`}
                    onClick={focusManualLocationInput}
                    data-testid="location-manual-btn"
                  >
                    ✍️ Enter Location Manually
                  </button>
                  <button
                    type="button"
                    className={`btn btn-sm ${locationSource === "auto_detected" ? "btn-primary" : "btn-secondary"}`}
                    onClick={handleDetectMyLocation}
                    disabled={isDetectingLocation}
                    data-testid="detect-location-btn"
                  >
                    {isDetectingLocation ? "Detecting location..." : "📍 Use My Current Location"}
                  </button>
                </div>
                <p style={{ margin: "0.4rem 0 0", fontSize: "0.72rem", color: "#64748b" }}>
                  Clicking "Use My Current Location" asks your browser/device for permission to capture GPS
                  coordinates and pre-fill editable address fields.
                </p>

                {geoMessage && (
                  <div
                    role="status"
                    data-testid="geolocation-feedback"
                    style={{
                      marginTop: "0.55rem",
                      padding: "0.5rem 0.65rem",
                      borderRadius: "6px",
                      fontSize: "0.75rem",
                      backgroundColor:
                        geoMessage.type === "error"
                          ? "rgba(239, 68, 68, 0.1)"
                          : geoMessage.type === "success"
                            ? "rgba(16, 185, 129, 0.1)"
                            : "rgba(59, 130, 246, 0.08)",
                      color:
                        geoMessage.type === "error"
                          ? "#b91c1c"
                          : geoMessage.type === "success"
                            ? "#047857"
                            : "#1d4ed8",
                    }}
                  >
                    {geoMessage.text}
                  </div>
                )}

                {geoCoordinates && (
                  <div
                    data-testid="geo-coordinates-preview"
                    style={{
                      marginTop: "0.5rem",
                      fontSize: "0.75rem",
                      color: "#0f172a",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                    }}
                  >
                    <span>
                      📌 Pin detected: <strong>{geoCoordinates.latitude.toFixed(5)}, {geoCoordinates.longitude.toFixed(5)}</strong>
                    </span>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ fontSize: "0.68rem", padding: "0.1rem 0.45rem" }}
                      onClick={() => {
                        setGeoCoordinates(null);
                        setLocationSource("manual");
                      }}
                    >
                      Clear Pin
                    </button>
                  </div>
                )}
              </div>

              {locationType === "physical_address" ? (
                <div data-testid="physical-address-fields" className="space-y-3">
                  <div>
                    <label className="form-label" style={{ fontSize: "0.78rem" }}>
                      Street Address *
                    </label>
                    <input
                      ref={streetInputRef}
                      type="text"
                      className="form-input"
                      value={streetAddress}
                      onChange={(e) => {
                        setStreetAddress(e.target.value);
                        if (stepError.location) setStepError((prev) => ({ ...prev, location: "" }));
                      }}
                      placeholder="Building / Street / Locality"
                      data-testid="wizard-street-input"
                    />
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                    <div>
                      <label className="form-label" style={{ fontSize: "0.78rem" }}>
                        City *
                      </label>
                      <input
                        type="text"
                        className="form-input"
                        value={city}
                        onChange={(e) => {
                          setCity(e.target.value);
                          if (stepError.location) setStepError((prev) => ({ ...prev, location: "" }));
                        }}
                        placeholder="e.g. Bengaluru"
                        data-testid="wizard-city-input"
                      />
                    </div>
                    <div>
                      <label className="form-label" style={{ fontSize: "0.78rem" }}>
                        State / Region
                      </label>
                      <input
                        type="text"
                        className="form-input"
                        value={stateRegion}
                        onChange={(e) => setStateRegion(e.target.value)}
                        placeholder="e.g. Karnataka"
                        data-testid="wizard-state-input"
                      />
                    </div>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: "0.75rem" }}>
                    <div>
                      <label className="form-label" style={{ fontSize: "0.78rem" }}>
                        Postal / PIN Code
                      </label>
                      <input
                        type="text"
                        className="form-input"
                        value={postalCode}
                        onChange={(e) => setPostalCode(e.target.value)}
                        placeholder="e.g. 560001"
                        data-testid="wizard-postal-input"
                      />
                    </div>
                    <div>
                      <label className="form-label" style={{ fontSize: "0.78rem" }}>
                        Country
                      </label>
                      <input
                        type="text"
                        className="form-input"
                        maxLength={3}
                        value={country}
                        onChange={(e) => setCountry(e.target.value.toUpperCase())}
                        placeholder="IN"
                        data-testid="wizard-country-input"
                      />
                    </div>
                  </div>
                </div>
              ) : (
                <div data-testid="service-area-fields" className="space-y-3">
                  <div>
                    <label className="form-label" style={{ fontSize: "0.78rem" }}>
                      Cities, PIN Codes, or Regions Served *
                    </label>
                    <div style={{ display: "flex", gap: "0.5rem" }}>
                      <input
                        ref={serviceAreaInputRef}
                        type="text"
                        className="form-input"
                        value={serviceAreaInput}
                        onChange={(e) => {
                          setServiceAreaInput(e.target.value);
                          if (stepError.location) setStepError((prev) => ({ ...prev, location: "" }));
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" || e.key === ",") {
                            e.preventDefault();
                            addServiceAreaTokens(serviceAreaInput);
                          }
                        }}
                        placeholder="e.g. Pune, 411001, Pimpri-Chinchwad"
                        data-testid="wizard-service-area-input"
                      />
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => addServiceAreaTokens(serviceAreaInput)}
                        data-testid="add-service-area-btn"
                      >
                        Add
                      </button>
                    </div>
                    {serviceAreas.length > 0 && (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.4rem", marginTop: "0.5rem" }}>
                        {serviceAreas.map((area) => (
                          <span
                            key={area}
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: "0.35rem",
                              padding: "0.2rem 0.55rem",
                              borderRadius: "999px",
                              backgroundColor: "rgba(37, 99, 235, 0.1)",
                              color: "var(--primary)",
                              fontSize: "0.75rem",
                              fontWeight: 600,
                            }}
                          >
                            {area}
                            <button
                              type="button"
                              aria-label={`Remove ${area}`}
                              onClick={() => setServiceAreas((prev) => prev.filter((a) => a !== area))}
                              style={{ border: "none", background: "none", cursor: "pointer", padding: 0 }}
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {stepError.location && (
                <div style={{ color: "var(--error)", fontSize: "0.75rem" }}>{stepError.location}</div>
              )}

              <div style={{ display: "flex", justifyContent: "flex-end", paddingTop: "0.5rem" }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleNext}
                  data-testid="wizard-next-step-btn"
                >
                  Next →
                </button>
              </div>
            </div>
          )}

          {/* STEP 3 — Contact Details */}
          {step === 3 && (
            <div data-testid="wizard-step-3" className="space-y-4">
              <div>
                <h2 style={{ fontSize: "1.35rem", fontWeight: 700, margin: 0 }}>
                  What contact details do you want to show?
                </h2>
                <p style={{ margin: "0.3rem 0 0", fontSize: "0.85rem", color: "#64748b" }}>
                  Customers use these to call or visit your business directly from your landing page.
                </p>
              </div>

              <div>
                <label className="form-label" htmlFor="wizard-phone">
                  Direct Phone Number *
                </label>
                <input
                  id="wizard-phone"
                  type="tel"
                  className="form-input"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    if (stepError.phone) setStepError((prev) => ({ ...prev, phone: "" }));
                  }}
                  placeholder="+91 98765 43210"
                  required
                  data-testid="wizard-phone-input"
                />
                <p style={{ fontSize: "0.72rem", color: "#64748b", marginTop: "0.3rem" }}>
                  Must be able to receive calls or SMS. Shown on your hero Call Now CTA and contact card.
                </p>
                {stepError.phone && (
                  <div style={{ color: "var(--error)", fontSize: "0.75rem", marginTop: "0.25rem" }}>
                    {stepError.phone}
                  </div>
                )}
              </div>

              <div>
                <label className="form-label" htmlFor="wizard-website-url">
                  Existing Website URL (Optional)
                </label>
                <input
                  id="wizard-website-url"
                  type="url"
                  className="form-input"
                  value={websiteUrl}
                  onChange={(e) => {
                    setWebsiteUrl(e.target.value);
                    if (stepError.websiteUrl) setStepError((prev) => ({ ...prev, websiteUrl: "" }));
                  }}
                  placeholder="https://example.com"
                  data-testid="wizard-website-url-input"
                />
                {stepError.websiteUrl && (
                  <div style={{ color: "var(--error)", fontSize: "0.75rem", marginTop: "0.25rem" }}>
                    {stepError.websiteUrl}
                  </div>
                )}
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end", paddingTop: "0.5rem" }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleNext}
                  data-testid="wizard-next-step-btn"
                >
                  Next →
                </button>
              </div>
            </div>
          )}

          {/* STEP 4 — Business Hours (Optional) */}
          {step === 4 && (
            <div data-testid="wizard-step-4" className="space-y-4">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: "0.5rem" }}>
                <div>
                  <h2 style={{ fontSize: "1.35rem", fontWeight: 700, margin: 0 }}>
                    Add your business hours
                  </h2>
                  <p style={{ margin: "0.3rem 0 0", fontSize: "0.85rem", color: "#64748b" }}>
                    Let customers know when you are open each day.
                  </p>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleCopyMondayToWeekdays}
                  data-testid="copy-monday-weekdays-btn"
                >
                  Copy Monday to Mon–Fri
                </button>
              </div>

              <div className="space-y-2">
                {hours.map((h, idx) => (
                  <div
                    key={h.day}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: "0.5rem",
                      padding: "0.4rem 0.65rem",
                      borderRadius: "8px",
                      backgroundColor: "#f8fafc",
                      fontSize: "0.8rem",
                    }}
                  >
                    <span style={{ width: "92px", textTransform: "capitalize", fontWeight: 600 }}>{h.day}</span>
                    <label style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", fontSize: "0.75rem" }}>
                      <input
                        type="checkbox"
                        checked={!h.is_closed}
                        onChange={(e) => {
                          const isOpenDay = e.target.checked;
                          setHoursSkipped(false);
                          setHours((prev) =>
                            prev.map((item, i) =>
                              i === idx
                                ? {
                                    ...item,
                                    is_closed: !isOpenDay,
                                    opens: isOpenDay ? item.opens || "09:00" : "",
                                    closes: isOpenDay ? item.closes || "18:00" : "",
                                  }
                                : item
                            )
                          );
                        }}
                        data-testid={`hours-open-toggle-${h.day}`}
                      />
                      {h.is_closed ? "Closed" : "Open"}
                    </label>
                    {!h.is_closed ? (
                      <div style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                        <input
                          type="time"
                          className="form-input"
                          style={{ padding: "0.2rem 0.4rem", fontSize: "0.75rem", width: "auto" }}
                          value={h.opens || "09:00"}
                          onChange={(e) => {
                            const val = e.target.value;
                            setHoursSkipped(false);
                            setHours((prev) => prev.map((it, i) => (i === idx ? { ...it, opens: val } : it)));
                          }}
                          data-testid={`hours-opens-${h.day}`}
                        />
                        <span>to</span>
                        <input
                          type="time"
                          className="form-input"
                          style={{ padding: "0.2rem 0.4rem", fontSize: "0.75rem", width: "auto" }}
                          value={h.closes || "18:00"}
                          onChange={(e) => {
                            const val = e.target.value;
                            setHoursSkipped(false);
                            setHours((prev) => prev.map((it, i) => (i === idx ? { ...it, closes: val } : it)));
                          }}
                          data-testid={`hours-closes-${h.day}`}
                        />
                      </div>
                    ) : (
                      <span style={{ fontSize: "0.75rem", color: "#94a3b8" }}>Closed all day</span>
                    )}
                  </div>
                ))}
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: "0.5rem" }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleSkipStep}
                  data-testid="wizard-skip-step-btn"
                >
                  Skip for now
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleNext}
                  data-testid="wizard-next-step-btn"
                >
                  Next →
                </button>
              </div>
            </div>
          )}

          {/* STEP 5 — Business Description (Optional, 750 chars strict) */}
          {step === 5 && (
            <div data-testid="wizard-step-5" className="space-y-4">
              <div>
                <h2 style={{ fontSize: "1.35rem", fontWeight: 700, margin: 0 }}>
                  Add your business description
                </h2>
                <p style={{ margin: "0.3rem 0 0", fontSize: "0.85rem", color: "#64748b" }}>
                  Describe what your business offers, your specialties, and what sets you apart.
                </p>
              </div>

              <div>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.35rem" }}>
                  <label className="form-label" htmlFor="wizard-business-description" style={{ margin: 0 }}>
                    Business Description
                  </label>
                  <span
                    data-testid="business-description-counter"
                    style={{
                      fontSize: "0.75rem",
                      color: businessDescription.length >= 750 ? "#d97706" : "#64748b",
                      fontWeight: 600,
                    }}
                  >
                    {businessDescription.length} / 750 characters
                  </span>
                </div>
                <textarea
                  id="wizard-business-description"
                  className="form-input"
                  rows={5}
                  maxLength={750}
                  placeholder="Tell customers about your products, services, experience, and neighborhood roots..."
                  value={businessDescription}
                  onChange={(e) => setBusinessDescription(e.target.value.slice(0, 750))}
                  data-testid="wizard-description-input"
                />
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: "0.5rem" }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleSkipStep}
                  data-testid="wizard-skip-step-btn"
                >
                  Skip for now
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleNext}
                  data-testid="wizard-next-step-btn"
                >
                  Next →
                </button>
              </div>
            </div>
          )}

          {/* STEP 6 — Photos & Logo (Optional) */}
          {step === 6 && (
            <div data-testid="wizard-step-6" className="space-y-4">
              <div>
                <h2 style={{ fontSize: "1.35rem", fontWeight: 700, margin: 0 }}>
                  Add photos &amp; business logo
                </h2>
                <p style={{ margin: "0.3rem 0 0", fontSize: "0.85rem", color: "#64748b" }}>
                  Showcase your storefront, workspace, vehicles, staff, or products/services. You can also add or change photos after setup.
                </p>
              </div>

              {mediaError && (
                <div style={{ fontSize: "0.78rem", color: "var(--error)" }}>{mediaError}</div>
              )}

              <div className="space-y-4">
                <div
                  style={{
                    padding: "0.9rem",
                    borderRadius: "10px",
                    border: "1px dashed #cbd5e1",
                    background: "#f8fafc",
                  }}
                >
                  <label className="form-label" htmlFor="wizard-logo-upload">
                    Business Logo (PNG / JPG / WEBP, max 5 MB)
                  </label>
                  <input
                    id="wizard-logo-upload"
                    type="file"
                    accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                    onChange={handleLogoFileChange}
                    data-testid="wizard-logo-input"
                  />
                  {logoFile && (
                    <div style={{ display: "flex", alignItems: "center", gap: "0.6rem", marginTop: "0.6rem", fontSize: "0.8rem" }}>
                      {logoFile.previewUrl && (
                        <img
                          src={logoFile.previewUrl}
                          alt="Business logo preview"
                          style={{ width: "44px", height: "44px", objectFit: "cover", borderRadius: "6px" }}
                        />
                      )}
                      <span>{logoFile.file.name}</span>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setLogoFile(null)}
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>

                <div
                  style={{
                    padding: "0.9rem",
                    borderRadius: "10px",
                    border: "1px dashed #cbd5e1",
                    background: "#f8fafc",
                  }}
                >
                  <label className="form-label" htmlFor="wizard-photos-upload">
                    Business Photos (Storefront, products/services, team — max 5 MB each)
                  </label>
                  <input
                    id="wizard-photos-upload"
                    type="file"
                    multiple
                    accept=".png,.jpg,.jpeg,.webp,image/png,image/jpeg,image/webp"
                    onChange={handlePhotoFilesChange}
                    data-testid="wizard-photos-input"
                  />
                  {photoFiles.length > 0 && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem", marginTop: "0.6rem" }}>
                      {photoFiles.map((item, idx) => (
                        <div
                          key={`${item.file.name}-${idx}`}
                          style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "0.35rem",
                            padding: "0.25rem 0.5rem",
                            borderRadius: "6px",
                            background: "#ffffff",
                            border: "1px solid #cbd5e1",
                            fontSize: "0.75rem",
                          }}
                        >
                          {item.previewUrl && (
                            <img
                              src={item.previewUrl}
                              alt={item.file.name}
                              style={{ width: "28px", height: "28px", objectFit: "cover", borderRadius: "4px" }}
                            />
                          )}
                          <span>{item.file.name}</span>
                          <button
                            type="button"
                            aria-label={`Remove photo ${item.file.name}`}
                            onClick={() => setPhotoFiles((prev) => prev.filter((_, i) => i !== idx))}
                            style={{ border: "none", background: "none", cursor: "pointer", padding: 0 }}
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: "0.5rem" }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleSkipStep}
                  data-testid="wizard-skip-step-btn"
                >
                  Skip for now
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleNext}
                  data-testid="wizard-next-step-btn"
                >
                  Next →
                </button>
              </div>
            </div>
          )}

          {/* STEP 7 — Verification Proof (Optional & Strictly Private) */}
          {step === 7 && (
            <div data-testid="wizard-step-7" className="space-y-4">
              <div>
                <h2 style={{ fontSize: "1.35rem", fontWeight: 700, margin: 0 }}>
                  Verify your business ownership
                </h2>
                <p style={{ margin: "0.3rem 0 0", fontSize: "0.85rem", color: "#64748b" }}>
                  Choose how you want to prove you manage or own this business.
                </p>
              </div>

              <div
                data-testid="verification-privacy-badge"
                style={{
                  padding: "0.65rem 0.85rem",
                  borderRadius: "8px",
                  backgroundColor: "rgba(15, 23, 42, 0.04)",
                  border: "1px solid #cbd5e1",
                  fontSize: "0.78rem",
                  color: "#1e293b",
                  fontWeight: 600,
                }}
              >
                🔒 Used only for ownership verification — never displayed on your public landing page.
              </div>

              {mediaError && (
                <div style={{ fontSize: "0.78rem", color: "var(--error)" }}>{mediaError}</div>
              )}

              <div>
                <label className="form-label" htmlFor="wizard-verification-method">
                  Verification Method
                </label>
                <select
                  id="wizard-verification-method"
                  className="form-input"
                  value={verificationMethod}
                  onChange={(e) => {
                    setVerificationMethod(e.target.value as BusinessVerificationMethod | "");
                    setVerificationVideoFile(null);
                    setVerificationContact("");
                  }}
                  data-testid="wizard-verification-method-select"
                >
                  <option value="">-- Choose a verification method (or skip for now) --</option>
                  <option value="video">Continuous Video Recording (Signage, location &amp; access)</option>
                  <option value="phone_sms">Phone / SMS Verification Code</option>
                  <option value="email">Official Business Email Code</option>
                  <option value="postcard">Postcard by Mail</option>
                  <option value="live_call">Live Video Call</option>
                </select>
              </div>

              {verificationMethod === "video" && (
                <div>
                  <label className="form-label" htmlFor="wizard-verification-video">
                    Upload Continuous Verification Video (MP4 / WEBM / MOV, max 25 MB)
                  </label>
                  <input
                    id="wizard-verification-video"
                    type="file"
                    accept=".mp4,.webm,.mov,video/mp4,video/webm,video/quicktime"
                    onChange={handleVerificationVideoChange}
                    data-testid="wizard-verification-video-input"
                  />
                  {verificationVideoFile && (
                    <div style={{ fontSize: "0.78rem", color: "#047857", marginTop: "0.35rem" }}>
                      Attached securely: {verificationVideoFile.name}
                    </div>
                  )}
                </div>
              )}

              {verificationMethod && verificationMethod !== "video" && (
                <div>
                  <label className="form-label" htmlFor="wizard-verification-contact">
                    {verificationMethod === "email"
                      ? "Official Business Domain Email"
                      : verificationMethod === "postcard"
                        ? "Confirm Mailing Recipient Name & Address"
                        : "Confirm Phone Number for Verification"}
                  </label>
                  <input
                    id="wizard-verification-contact"
                    type="text"
                    className="form-input"
                    value={verificationContact}
                    onChange={(e) => setVerificationContact(e.target.value)}
                    placeholder={
                      verificationMethod === "email"
                        ? "owner@yourbusiness.com"
                        : verificationMethod === "postcard"
                          ? "Attn: Store Manager, Street Address, PIN"
                          : phone || "+91 98765 43210"
                    }
                    data-testid="wizard-verification-contact-input"
                  />
                </div>
              )}

              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingTop: "0.5rem" }}>
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={handleSkipStep}
                  data-testid="wizard-skip-step-btn"
                >
                  Skip for now
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleNext}
                  data-testid="wizard-next-step-btn"
                >
                  Next →
                </button>
              </div>
            </div>
          )}

          {/* STEP 8 — Choose Your Landing Page Template */}
          {step === 8 && (
            <div data-testid="wizard-step-8" className="space-y-4">
              <div>
                <h2 style={{ fontSize: "1.35rem", fontWeight: 700, margin: 0 }}>
                  Choose your landing page template
                </h2>
                <p style={{ margin: "0.3rem 0 0", fontSize: "0.85rem", color: "#64748b" }}>
                  Every template is automatically filled with your business name, category, logo, photos,
                  location, hours, and phone—and stays 100% editable.
                </p>
              </div>

              {stepError.template && (
                <div style={{ color: "var(--error)", fontSize: "0.78rem" }}>{stepError.template}</div>
              )}

              {/* 4 Distinct Hydrated Landing Page Mini-Previews */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                  gap: "0.75rem",
                }}
              >
                {GBP_LANDING_TEMPLATES.map((preset) => {
                  const isSelected = chosenTemplateId === preset.id;
                  const matchingCatalog = templates.find((t) => t.id === preset.id);
                  return (
                    <div
                      key={preset.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        setChosenTemplateId(preset.id);
                        onSelectTemplate(preset.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setChosenTemplateId(preset.id);
                          onSelectTemplate(preset.id);
                        }
                      }}
                      data-testid={`template-card-${preset.id}`}
                      style={{
                        border: isSelected ? `2px solid ${preset.accentColor}` : "1px solid var(--border, #e2e8f0)",
                        borderRadius: "12px",
                        overflow: "hidden",
                        cursor: "pointer",
                        background: "#ffffff",
                        boxShadow: isSelected ? "0 6px 16px rgba(26, 115, 232, 0.16)" : "none",
                      }}
                    >
                      {/* Dynamic mini-preview populated with user's entered name/category/logo/location */}
                      <div
                        style={{
                          padding: "0.75rem",
                          background: preset.bgColor,
                          color: preset.textColor,
                          borderBottom: "1px solid #e2e8f0",
                          textAlign: preset.layoutStyle === "centered" || preset.layoutStyle === "gallery-warm" ? "center" : "left",
                        }}
                      >
                        <div style={{ display: "flex", alignItems: "center", justifyContent: preset.layoutStyle === "centered" || preset.layoutStyle === "gallery-warm" ? "center" : "flex-start", gap: "0.4rem", marginBottom: "0.35rem" }}>
                          {logoFile?.previewUrl && (
                            <img
                              src={logoFile.previewUrl}
                              alt="Logo mini preview"
                              style={{ width: "20px", height: "20px", borderRadius: "4px", objectFit: "cover" }}
                            />
                          )}
                          <span
                            style={{
                              fontSize: "0.65rem",
                              fontWeight: 700,
                              color: preset.accentColor,
                              textTransform: "uppercase",
                            }}
                          >
                            {categoryLabel}
                          </span>
                        </div>
                        <div style={{ fontWeight: 700, fontSize: "0.85rem", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {businessName.trim() || preset.name}
                        </div>
                        <div style={{ fontSize: "0.68rem", opacity: 0.75, marginTop: "0.15rem", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {city.trim() || effectiveAreas[0] || formattedAddress || "Verified Local Business"}
                        </div>
                        <span
                          style={{
                            display: "inline-block",
                            marginTop: "0.45rem",
                            padding: "0.15rem 0.55rem",
                            borderRadius: "999px",
                            background: preset.accentColor,
                            color: "#ffffff",
                            fontSize: "0.65rem",
                            fontWeight: 600,
                          }}
                        >
                          {phone.trim() ? "Call Now" : "Contact Us"}
                        </span>
                      </div>

                      <div style={{ padding: "0.65rem 0.75rem", display: "flex", justifyContent: "space-between", alignItems: "center", gap: "0.4rem" }}>
                        <div>
                          <div style={{ fontWeight: 700, fontSize: "0.8rem" }}>{preset.name}</div>
                          <div style={{ fontSize: "0.7rem", color: "#64748b" }}>{preset.tagline}</div>
                        </div>
                        {matchingCatalog && (
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            style={{ fontSize: "0.65rem", padding: "0.15rem 0.4rem", flexShrink: 0 }}
                            onClick={(e) => {
                              e.stopPropagation();
                              onPreviewTemplate(matchingCatalog);
                            }}
                          >
                            Inspect
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {catalogTemplatesForExtra.length > 0 && (
                <div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => setShowAllCatalogTemplates((v) => !v)}
                    disabled={isLoadingTemplates}
                  >
                    {showAllCatalogTemplates ? "Hide additional templates" : `Browse ${catalogTemplatesForExtra.length} more catalog templates`}
                  </button>
                  {showAllCatalogTemplates && (
                    <div
                      style={{
                        display: "grid",
                        gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))",
                        gap: "0.5rem",
                        marginTop: "0.6rem",
                        maxHeight: "170px",
                        overflowY: "auto",
                      }}
                    >
                      {catalogTemplatesForExtra.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => {
                            setChosenTemplateId(t.id);
                            onSelectTemplate(t.id);
                          }}
                          style={{
                            textAlign: "left",
                            padding: "0.5rem",
                            borderRadius: "8px",
                            border:
                              chosenTemplateId === t.id
                                ? "2px solid var(--primary)"
                                : "1px solid var(--border)",
                            background: "#ffffff",
                            cursor: "pointer",
                          }}
                          data-testid={`template-card-${t.id}`}
                        >
                          <div style={{ fontWeight: 700, fontSize: "0.75rem" }}>{t.name}</div>
                          <div style={{ fontSize: "0.66rem", color: "#64748b" }}>{t.category}</div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Publish immediately toggle */}
              <label
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "0.55rem",
                  padding: "0.7rem 0.85rem",
                  borderRadius: "8px",
                  background: "#f8fafc",
                  border: "1px solid var(--border, #e2e8f0)",
                  fontSize: "0.8125rem",
                  cursor: "pointer",
                }}
              >
                <input
                  type="checkbox"
                  checked={publishImmediately}
                  onChange={(e) => setPublishImmediately(e.target.checked)}
                  data-testid="publish-immediately-checkbox"
                />
                <span>
                  <strong>Publish landing page immediately</strong> so I can copy and share the public link right away
                </span>
              </label>

              <div style={{ display: "flex", justifyContent: "flex-end", gap: "0.75rem", paddingTop: "0.5rem" }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleCreateLandingPage}
                  disabled={isSubmitting}
                  data-testid="submit-create-website-btn"
                >
                  {isSubmitting ? "Creating Landing Page..." : "Create Landing Page"}
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
