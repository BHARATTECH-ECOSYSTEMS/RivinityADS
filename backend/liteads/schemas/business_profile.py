"""Pydantic schemas for Phase 6 Business Profile intake, audit, custom domain, and SEO/GEO readiness."""

from __future__ import annotations

from datetime import datetime
import re
from typing import Any, Literal
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator

from liteads.schemas._sanitizers import sanitize_and_validate_text, validate_safe_url

CATEGORY_SCHEMA_MAP: dict[str, str] = {
    "restaurant": "Restaurant",
    "cafe": "CafeOrCoffeeShop",
    "retail_store": "Store",
    "grocery": "GroceryStore",
    "health_clinic": "MedicalClinic",
    "dental_clinic": "Dentist",
    "pharmacy": "Pharmacy",
    "home_services": "HomeAndConstructionBusiness",
    "plumber": "Plumber",
    "electrician": "Electrician",
    "contractor": "HomeAndConstructionBusiness",
    "automotive": "AutoRepair",
    "auto_repair": "AutoRepair",
    "salon_spa": "BeautySalon",
    "gym_fitness": "HealthClub",
    "coaching_education": "EducationalOrganization",
    "it_software": "ProfessionalService",
    "travel_transport": "TravelAgency",
    "financial_services": "FinancialService",
    "legal_accounting": "AccountingService",
    "real_estate": "RealEstateAgent",
    "tech_agency": "ProfessionalService",
    "local_service": "LocalBusiness",
    "general_business": "LocalBusiness",
    "other": "LocalBusiness",
}

PHONE_PATTERN = re.compile(r"^[+]?[0-9\s\-()]{7,25}$")


class NAPDetails(BaseModel):
    """Name, Address, Phone details strictly from verified owner intake."""
    phone: str | None = Field(default=None, max_length=30)
    email: str | None = Field(default=None, max_length=120)
    street_address: str | None = Field(default=None, max_length=255)
    city: str | None = Field(default=None, max_length=100)
    state_region: str | None = Field(default=None, max_length=100)
    postal_code: str | None = Field(default=None, max_length=20)
    country: str = Field(default="IN", max_length=3)
    latitude: float | None = Field(default=None, ge=-90.0, le=90.0)
    longitude: float | None = Field(default=None, ge=-180.0, le=180.0)

    @field_validator("phone")
    @classmethod
    def check_phone(cls, v: str | None) -> str | None:
        if not v:
            return None
        clean = v.strip()
        if not PHONE_PATTERN.match(clean):
            raise ValueError(f"Phone number '{v}' has an invalid format")
        return clean

    @field_validator("street_address", "city", "state_region", "postal_code")
    @classmethod
    def check_text(cls, v: str | None) -> str | None:
        return sanitize_and_validate_text(v, "address field")


class DayHours(BaseModel):
    """Opening hours for a specific day."""
    day: Literal["monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday"]
    opens: str | None = Field(default=None, max_length=5, description="HH:MM format in 24h, e.g. 09:00")
    closes: str | None = Field(default=None, max_length=5, description="HH:MM format in 24h, e.g. 20:00")
    is_closed: bool = False

    @field_validator("opens", "closes")
    @classmethod
    def check_time_format(cls, v: str | None) -> str | None:
        if not v:
            return None
        clean = v.strip()
        if not re.match(r"^(?:[01]\d|2[0-3]):[0-5]\d$", clean):
            raise ValueError(f"Time '{clean}' must be in HH:MM format (24-hour clock)")
        return clean


class ServiceProductItem(BaseModel):
    """A service or product offering with factual pricing only when supplied."""
    name: str = Field(min_length=1, max_length=120)
    description: str | None = Field(default=None, max_length=500)
    price: float | None = Field(default=None, ge=0.0, description="Strictly uninvented. Omit if unlisted/custom quote.")
    currency: str = Field(default="INR", max_length=3)
    category: str | None = Field(default=None, max_length=60)
    image_url: str | None = None

    @field_validator("name", "description", "category")
    @classmethod
    def check_text(cls, v: str | None) -> str | None:
        return sanitize_and_validate_text(v, "service item")

    @field_validator("image_url")
    @classmethod
    def check_img(cls, v: str | None) -> str | None:
        return validate_safe_url(v, "service image URL")


class FAQItem(BaseModel):
    """Owner-supplied factual FAQ pair."""
    question: str = Field(min_length=3, max_length=200)
    answer: str = Field(min_length=3, max_length=2000)

    @field_validator("question", "answer")
    @classmethod
    def check_text(cls, v: str) -> str:
        return sanitize_and_validate_text(v, "FAQ text") or ""


class GeoCoordinates(BaseModel):
    """Geographic coordinates for physical storefront or service center."""
    latitude: float = Field(ge=-90.0, le=90.0)
    longitude: float = Field(ge=-180.0, le=180.0)
    accuracy_meters: float | None = Field(default=None, ge=0.0)


class StoredAssetMeta(BaseModel):
    """Metadata for a tenant-scoped uploaded business asset."""
    path: str = Field(min_length=1, max_length=500)
    filename: str | None = Field(default=None, max_length=255)
    size_bytes: int = Field(ge=0)
    content_type: str = Field(max_length=120)
    updated_at: str | None = None
    is_private: bool = False

    @field_validator("path")
    @classmethod
    def check_path(cls, v: str) -> str:
        clean = v.strip().replace("\\", "/")
        if "\0" in clean or ".." in clean.split("/") or clean.startswith("/"):
            raise ValueError("Invalid stored asset path")
        return clean


class ReverseGeocodeResponse(BaseModel):
    """Best-effort reverse geocoding result with graceful offline fallback."""
    resolved: bool = False
    latitude: float = Field(ge=-90.0, le=90.0)
    longitude: float = Field(ge=-180.0, le=180.0)
    street_address: str | None = None
    city: str | None = None
    state_region: str | None = None
    postal_code: str | None = None
    country: str | None = None
    display_name: str | None = None


class BusinessProfileIntake(BaseModel):
    """Guided business questionnaire & onboarding intake model."""
    business_name: str = Field(min_length=2, max_length=160)
    legal_name: str | None = Field(default=None, max_length=200)
    category: str = Field(
        default="local_service",
        description="Business taxonomy category matching LocalBusiness subtypes",
    )
    business_category: str | None = Field(
        default=None,
        description="Alias for primary business category from onboarding wizard",
    )
    business_category_custom: str | None = Field(
        default=None,
        max_length=120,
        description="Custom category label when primary category is 'other'",
    )
    tagline: str | None = Field(default=None, max_length=200)
    description: str | None = Field(default=None, max_length=750)
    business_description: str | None = Field(default=None, max_length=750)
    location_type: Literal["physical_address", "service_area", "hybrid"] = "physical_address"
    location_source: Literal["manual", "auto_detected"] = "manual"
    nap: NAPDetails = Field(default_factory=NAPDetails)
    address: NAPDetails | None = Field(default=None, description="Structured physical address details")
    service_area_cities: list[str] = Field(default_factory=list, max_length=50)
    service_areas: list[str] = Field(default_factory=list, max_length=50)
    service_radius_km: float | None = Field(default=None, ge=0.0, le=1000.0)
    geo_coordinates: GeoCoordinates | None = None
    phone: str | None = Field(default=None, max_length=30)
    website_url: str | None = Field(default=None, max_length=500)
    hours: list[DayHours] = Field(default_factory=list, max_length=7)
    business_hours: list[DayHours] = Field(default_factory=list, max_length=7)
    services_or_products: list[ServiceProductItem] = Field(default_factory=list, max_length=30)
    languages: list[str] = Field(default_factory=lambda: ["en"], max_length=10)
    logo_url: str | None = None
    cover_image_url: str | None = None
    logo_asset: StoredAssetMeta | None = None
    photo_assets: list[StoredAssetMeta] = Field(default_factory=list, max_length=20)
    verification_method: Literal["video", "phone_sms", "email", "postcard", "live_call"] | None = None
    verification_proof_asset: StoredAssetMeta | None = None
    verification_contact: str | None = Field(default=None, max_length=255)
    verification_status: Literal["unverified", "pending_review", "verified"] = "unverified"
    whatsapp_number: str | None = Field(default=None, max_length=30)
    google_maps_url: str | None = None
    social_links: dict[str, str] = Field(default_factory=dict)
    faqs: list[FAQItem] = Field(default_factory=list, max_length=20)
    factual_declaration: bool = Field(
        default=True,
        description="Owner certifies that all supplied details are factual and accurate",
    )
    ad_monetization_opt_in: bool = Field(
        default=False,
        description="Explicit opt-in to ad monetization. Default is strictly False.",
    )
    ai_search_discovery_opt_in: bool = Field(
        default=True,
        description="Allow generating factual entity context (e.g. llms.txt) for assistive discovery",
    )

    @field_validator(
        "business_name",
        "legal_name",
        "business_category_custom",
        "tagline",
        "description",
        "business_description",
        "verification_contact",
    )
    @classmethod
    def check_text(cls, v: str | None) -> str | None:
        return sanitize_and_validate_text(v, "business profile text")

    @field_validator("phone")
    @classmethod
    def check_phone(cls, v: str | None) -> str | None:
        if not v:
            return None
        clean = v.strip()
        if not PHONE_PATTERN.match(clean):
            raise ValueError(f"Phone number '{v}' has an invalid format")
        return clean

    @field_validator("category", "business_category")
    @classmethod
    def check_cat(cls, v: str | None) -> str | None:
        if v is None:
            return None
        clean = v.strip().lower()
        if clean not in CATEGORY_SCHEMA_MAP:
            return "local_service"
        return clean

    @field_validator("logo_url", "cover_image_url", "google_maps_url")
    @classmethod
    def check_urls(cls, v: str | None) -> str | None:
        return validate_safe_url(v, "business profile URL")

    @field_validator("website_url")
    @classmethod
    def check_website_url(cls, v: str | None) -> str | None:
        if not v or not v.strip():
            return None
        clean = validate_safe_url(v, "website URL")
        if clean and not clean.startswith(("http://", "https://")):
            raise ValueError("Existing website URL must start with http:// or https://")
        return clean

    @field_validator("whatsapp_number")
    @classmethod
    def check_wa(cls, v: str | None) -> str | None:
        if not v:
            return None
        clean = v.strip().replace(" ", "").replace("-", "")
        if not re.match(r"^\+?[0-9]{7,16}$", clean):
            raise ValueError("Invalid WhatsApp number format")
        return clean

    @model_validator(mode="after")
    def sync_structured_fields(self) -> "BusinessProfileIntake":
        # 1. Category synchronization
        if self.business_category and self.category == "local_service":
            self.category = self.business_category
        elif not self.business_category:
            self.business_category = self.category

        # 2. Description synchronization (max 750 chars enforced by Field)
        if self.business_description and not self.description:
            self.description = self.business_description
        elif self.description and not self.business_description:
            self.business_description = self.description

        # 3. NAP / Address / Phone / Coordinates synchronization
        if self.address is not None:
            merged_nap = self.nap.model_copy(
                update={
                    k: v
                    for k, v in self.address.model_dump().items()
                    if v is not None and (k != "country" or self.nap.country == "IN")
                }
            )
            self.nap = merged_nap
        if self.phone and not self.nap.phone:
            self.nap.phone = self.phone
        elif self.nap.phone and not self.phone:
            self.phone = self.nap.phone

        if self.geo_coordinates is not None:
            if self.nap.latitude is None:
                self.nap.latitude = self.geo_coordinates.latitude
            if self.nap.longitude is None:
                self.nap.longitude = self.geo_coordinates.longitude
        elif self.nap.latitude is not None and self.nap.longitude is not None:
            self.geo_coordinates = GeoCoordinates(
                latitude=self.nap.latitude,
                longitude=self.nap.longitude,
            )

        if self.address is None:
            self.address = self.nap.model_copy()

        # 4. Service areas synchronization
        if self.service_areas and not self.service_area_cities:
            self.service_area_cities = list(self.service_areas)
        elif self.service_area_cities and not self.service_areas:
            self.service_areas = list(self.service_area_cities)

        # 5. Business hours synchronization
        if self.business_hours and not self.hours:
            self.hours = list(self.business_hours)
        elif self.hours and not self.business_hours:
            self.business_hours = list(self.hours)

        # 6. Verification status default when proof or contact is provided
        if self.verification_status == "unverified" and self.verification_method:
            if self.verification_proof_asset is not None or (
                self.verification_contact and self.verification_contact.strip()
            ):
                self.verification_status = "pending_review"

        return self


class BusinessProfileAudit(BaseModel):
    """Completeness evaluation and anti-fabrication audit report."""
    is_complete: bool
    completeness_score: float = Field(ge=0.0, le=100.0)
    missing_fields: list[str]
    supplied_fields: list[str]
    factual_assertions_count: int
    fabricated_claims_detected: list[str]
    schema_org_type: str


class CustomDomainConfigureRequest(BaseModel):
    """Request to bind and initiate verification for a custom domain."""
    custom_domain: str = Field(min_length=3, max_length=255)

    @field_validator("custom_domain")
    @classmethod
    def validate_domain(cls, v: str) -> str:
        clean = v.strip().lower()
        if "://" in clean:
            clean = clean.split("://", 1)[1]
        clean = clean.split("/", 1)[0].split(":", 1)[0].rstrip(".")
        if clean in ("localhost", "127.0.0.1", ""):
            raise ValueError("Invalid domain")
        if not re.match(r"^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$", clean):
            raise ValueError(f"Domain '{clean}' is not a valid hostname")
        return clean


class CustomDomainStatusResponse(BaseModel):
    """Status and DNS challenge details for a custom domain."""
    project_id: int
    custom_domain: str | None
    status: int
    status_label: str
    verification_token: str | None
    dns_record_name: str | None
    expected_txt_value: str | None
    verified_at: datetime | None
    instructions: str


class WebmasterToolsConfig(BaseModel):
    """Owner-authorized webmaster verification tokens."""
    google_site_verification: str | None = Field(default=None, max_length=120)
    bing_site_verification: str | None = Field(default=None, max_length=120)
    indexnow_key: str | None = Field(default=None, max_length=120)

    @field_validator("google_site_verification", "bing_site_verification", "indexnow_key")
    @classmethod
    def sanitize_tokens(cls, v: str | None) -> str | None:
        if not v:
            return None
        clean = v.strip()
        # Remove any html tags or quotes if pasted raw
        clean = re.sub(r'["<>]', "", clean)
        return clean or None


class AccessibilityAuditReport(BaseModel):
    """Accessibility and Core Web Vitals readiness audit report."""
    score: int = Field(ge=0, le=100)
    all_images_have_alt: bool
    missing_alt_images: list[str]
    heading_hierarchy_valid: bool
    heading_issues: list[str]
    contrast_ratio: float
    contrast_passed: bool
    has_responsive_viewport: bool
    lazy_loading_applied: bool
    font_display_swap: bool
    recommendations: list[str]


class GeoReadinessReport(BaseModel):
    """Evaluation of factual entity data for AI Search and Generative Engine Optimization (GEO)."""
    overall_score: int = Field(ge=0, le=100)
    nap_completeness: bool
    nap_score: int = Field(ge=0, le=100)
    structured_data_valid: bool
    schema_type: str
    factual_services_count: int
    verified_hours_present: bool
    llms_txt_available: bool
    disclaimer: str = (
        "GEO readiness measures factual entity completeness and discoverability for AI search assistants. "
        "It does not guarantee top ranking or AI citation placement."
    )

