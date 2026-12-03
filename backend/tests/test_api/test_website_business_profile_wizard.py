"""Tests for Business Profile Onboarding Wizard persistence, validation, geolocation, and asset security."""

import base64
from pathlib import Path
from unittest.mock import AsyncMock, MagicMock, patch
import pytest
from httpx import AsyncClient

from liteads.ad_server.services.website_storage import website_storage

pytestmark = pytest.mark.asyncio


@pytest.fixture(autouse=True)
def isolated_storage(tmp_path: Path, monkeypatch):
    storage_dir = tmp_path / "websites"
    storage_dir.mkdir(parents=True, exist_ok=True)
    monkeypatch.setattr(website_storage, "base_dir", storage_dir)


async def _register_and_headers(client: AsyncClient, email: str, role: str = "publisher") -> dict[str, str]:
    res = await client.post(
        "/api/v1/auth/register",
        json={
            "name": f"User {email}",
            "email": email,
            "password": "SecurePassword123!",
            "company_name": "Wizard Test Co",
            "role": role,
        },
    )
    assert res.status_code in (200, 201), res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


async def test_legacy_minimal_create_project_backwards_compatible(client: AsyncClient):
    """Existing minimal POST /api/v1/website/projects callers continue to pass unchanged."""
    headers = await _register_and_headers(client, "legacy_site@test.com")
    res = await client.post(
        "/api/v1/website/projects",
        headers=headers,
        json={
            "name": "Legacy Minimal Site",
            "slug": "legacy-minimal-site",
            "template_id": "business_services",
        },
    )
    assert res.status_code == 201, res.text
    data = res.json()
    assert data["name"] == "Legacy Minimal Site"
    assert data["slug"] == "legacy-minimal-site"
    assert data["business_profile"] is None


async def test_create_project_with_full_business_profile_persists_all_fields(client: AsyncClient):
    """Full Business Profile Wizard payload persists structured profile fields and returns them on GET."""
    headers = await _register_and_headers(client, "wizard_owner@test.com")
    payload = {
        "name": "Apex Coffee Roasters",
        "slug": "apex-coffee-roasters",
        "template_id": "business_services",
        "business_profile": {
            "business_name": "Apex Coffee Roasters",
            "category": "cafe",
            "business_category": "cafe",
            "location_type": "physical_address",
            "location_source": "auto_detected",
            "geo_coordinates": {"latitude": 12.9716, "longitude": 77.5946, "accuracy_meters": 18},
            "address": {
                "phone": "+91 80 4444 5555",
                "street_address": "42 Church Street",
                "city": "Bengaluru",
                "state_region": "Karnataka",
                "postal_code": "560001",
                "country": "IN",
            },
            "service_areas": ["Bengaluru", "560001"],
            "phone": "+91 80 4444 5555",
            "website_url": "https://apexcoffee.in",
            "business_hours": [
                {"day": "monday", "opens": "08:00", "closes": "21:00", "is_closed": False},
                {"day": "sunday", "is_closed": True},
            ],
            "business_description": "Single-origin specialty coffee roasted fresh daily in Bengaluru.",
            "verification_method": "phone_sms",
            "verification_contact": "+91 80 4444 5555",
        },
    }

    res = await client.post("/api/v1/website/projects", headers=headers, json=payload)
    assert res.status_code == 201, res.text
    created = res.json()
    bp = created["business_profile"]
    assert bp is not None
    assert bp["business_name"] == "Apex Coffee Roasters"
    assert bp["business_category"] == "cafe"
    assert bp["location_type"] == "physical_address"
    assert bp["location_source"] == "auto_detected"
    assert bp["geo_coordinates"]["latitude"] == pytest.approx(12.9716)
    assert bp["geo_coordinates"]["longitude"] == pytest.approx(77.5946)
    assert bp["address"]["city"] == "Bengaluru"
    assert bp["phone"] == "+91 80 4444 5555"
    assert bp["website_url"] == "https://apexcoffee.in"
    assert bp["business_description"] == "Single-origin specialty coffee roasted fresh daily in Bengaluru."
    assert bp["verification_method"] == "phone_sms"
    assert bp["verification_status"] == "pending_review"

    # Immediately visible via GET project & GET business-profile
    proj_res = await client.get(f"/api/v1/website/projects/{created['id']}", headers=headers)
    assert proj_res.status_code == 200
    assert proj_res.json()["business_profile"]["business_name"] == "Apex Coffee Roasters"

    bp_res = await client.get(f"/api/v1/website/projects/{created['id']}/business-profile", headers=headers)
    assert bp_res.status_code == 200
    assert bp_res.json()["business_profile"]["geo_coordinates"]["longitude"] == pytest.approx(77.5946)


async def test_business_profile_rejects_over_750_char_description_and_unsafe_website_url(client: AsyncClient):
    """Backend strictly validates 750-character description limit and http/https website URLs."""
    headers = await _register_and_headers(client, "wizard_val@test.com")

    over_750 = await client.post(
        "/api/v1/website/projects",
        headers=headers,
        json={
            "name": "Long Desc Biz",
            "slug": "long-desc-biz",
            "business_profile": {
                "business_name": "Long Desc Biz",
                "category": "retail_store",
                "business_description": "X" * 751,
            },
        },
    )
    assert over_750.status_code == 422

    bad_url = await client.post(
        "/api/v1/website/projects",
        headers=headers,
        json={
            "name": "Bad Url Biz",
            "slug": "bad-url-biz",
            "business_profile": {
                "business_name": "Bad Url Biz",
                "category": "retail_store",
                "website_url": "javascript:alert(1)",
            },
        },
    )
    assert bad_url.status_code == 422


async def test_business_asset_uploads_security_and_tenant_isolation(client: AsyncClient):
    """Logo, photo, and private verification video uploads enforce magic bytes, traversal safety, and tenant isolation."""
    headers_a = await _register_and_headers(client, "asset_owner_a@test.com")
    headers_b = await _register_and_headers(client, "asset_owner_b@test.com")

    proj_res = await client.post(
        "/api/v1/website/projects",
        headers=headers_a,
        json={
            "name": "Media Studio",
            "slug": "media-studio-biz",
            "business_profile": {
                "business_name": "Media Studio",
                "category": "it_software",
                "phone": "+91 98765 00001",
            },
        },
    )
    assert proj_res.status_code == 201
    proj_id = proj_res.json()["id"]

    # 1. Path traversal filename is strictly rejected (400), and valid logo is sanitized & saved
    png_bytes = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32
    trav_res = await client.post(
        f"/api/v1/website/projects/{proj_id}/business-profile/assets",
        headers=headers_a,
        json={
            "kind": "logo",
            "filename": "../../evil/../brand-logo.png",
            "content_base64": base64.b64encode(png_bytes).decode("ascii"),
        },
    )
    assert trav_res.status_code == 400

    logo_res = await client.post(
        f"/api/v1/website/projects/{proj_id}/business-profile/assets",
        headers=headers_a,
        json={
            "kind": "logo",
            "filename": "My Brand Logo (Final).png",
            "content_base64": base64.b64encode(png_bytes).decode("ascii"),
        },
    )
    assert logo_res.status_code == 201, logo_res.text
    logo_meta = logo_res.json()["asset"]
    assert logo_meta["path"].startswith("business/logo/")
    assert ".." not in logo_meta["path"]
    assert " " not in logo_meta["path"]
    assert logo_meta["is_private"] is False

    # 2. Valid MP4 verification video upload (stored privately, sets pending_review)
    mp4_bytes = b"\x00\x00\x00\x18ftypmp42" + b"\x00" * 32
    vid_res = await client.post(
        f"/api/v1/website/projects/{proj_id}/business-profile/assets",
        headers=headers_a,
        json={
            "kind": "verification_video",
            "filename": "storefront-walkthrough.mp4",
            "content_base64": base64.b64encode(mp4_bytes).decode("ascii"),
        },
    )
    assert vid_res.status_code == 201, vid_res.text
    vid_data = vid_res.json()
    assert vid_data["asset"]["path"].startswith("_private/verification/")
    assert vid_data["asset"]["is_private"] is True
    assert vid_data["business_profile"]["verification_status"] == "pending_review"

    # 3. Tenant B cannot upload to or download Tenant A's private verification proof
    cross_tenant = await client.get(
        f"/api/v1/website/projects/{proj_id}/storage/files/{vid_data['asset']['path']}",
        headers=headers_b,
    )
    assert cross_tenant.status_code == 404

    # 4. Unauthenticated request cannot download private verification proof
    unauth = await client.get(
        f"/api/v1/website/projects/{proj_id}/storage/files/{vid_data['asset']['path']}"
    )
    assert unauth.status_code in (401, 403)

    # 5. Spoofed extension / executable payload is rejected
    spoof_res = await client.post(
        f"/api/v1/website/projects/{proj_id}/business-profile/assets",
        headers=headers_a,
        json={
            "kind": "photo",
            "filename": "fake.png",
            "content_base64": base64.b64encode(b"MZ_NOT_A_PNG_EXECUTABLE").decode("ascii"),
        },
    )
    assert spoof_res.status_code == 400


async def test_reverse_geocode_success_and_offline_fallback(client: AsyncClient):
    """Reverse geocode resolves address when upstream succeeds and falls back gracefully when offline."""
    headers = await _register_and_headers(client, "geo_user@test.com")

    mock_resp = MagicMock()
    mock_resp.status_code = 200
    mock_resp.json.return_value = {
        "display_name": "42 MG Road, Bengaluru, Karnataka, 560001, India",
        "address": {
            "house_number": "42",
            "road": "MG Road",
            "city": "Bengaluru",
            "state": "Karnataka",
            "postcode": "560001",
            "country_code": "in",
        },
    }

    with patch("liteads.ad_server.routers.website.httpx.AsyncClient") as mock_client_cls:
        mock_client = AsyncMock()
        mock_client.get.return_value = mock_resp
        mock_client_cls.return_value.__aenter__.return_value = mock_client

        res_ok = await client.get(
            "/api/v1/website/geocode/reverse?lat=12.9716&lon=77.5946",
            headers=headers,
        )
        assert res_ok.status_code == 200
        body = res_ok.json()
        assert body["resolved"] is True
        assert body["city"] == "Bengaluru"
        assert body["postal_code"] == "560001"
        assert body["country"] == "IN"

    # Simulate network timeout / offline error -> graceful fallback (200, resolved=False)
    with patch("liteads.ad_server.routers.website.httpx.AsyncClient") as mock_client_cls:
        mock_client = AsyncMock()
        mock_client.get.side_effect = RuntimeError("Network unreachable")
        mock_client_cls.return_value.__aenter__.return_value = mock_client

        res_fallback = await client.get(
            "/api/v1/website/geocode/reverse?lat=12.9716&lon=77.5946",
            headers=headers,
        )
        assert res_fallback.status_code == 200
        fb = res_fallback.json()
        assert fb["resolved"] is False
        assert fb["latitude"] == pytest.approx(12.9716)
        assert fb["longitude"] == pytest.approx(77.5946)


async def test_gbp_templates_auto_populate_blocks_and_never_leak_verification_proof(client: AsyncClient):
    """Creating a site with GBP business_profile + template auto-hydrates landing blocks and hides private verification proof."""
    headers = await _register_and_headers(client, "gbp_landing_owner@test.com")

    # 1. Verify all 4 GBP landing templates exist in catalog
    tmpl_res = await client.get("/api/v1/website/templates", headers=headers)
    assert tmpl_res.status_code == 200
    tmpl_ids = {t["id"] for t in tmpl_res.json()}
    for expected in (
        "local-business-spotlight",
        "service-booking-pro",
        "modern-storefront-gallery",
        "clean-minimal-profile",
    ):
        assert expected in tmpl_ids, f"Missing GBP template: {expected}"

    # 2. Create website with full GBP payload + chosen template
    secret_verification_note = "INTERNAL_PRIVATE_VIDEO_REF_9981"
    create_res = await client.post(
        "/api/v1/website/projects",
        headers=headers,
        json={
            "name": "Apex Coffee Roasters",
            "slug": "apex-coffee-roasters",
            "template_id": "modern-storefront-gallery",
            "business_profile": {
                "business_name": "Apex Coffee Roasters",
                "business_category": "cafe",
                "location_type": "physical_address",
                "location_source": "auto_detected",
                "address": {
                    "street_address": "18 Indiranagar High St",
                    "city": "Bengaluru",
                    "state_region": "Karnataka",
                    "postal_code": "560038",
                    "country": "IN",
                    "phone": "+91 80 2233 4455",
                },
                "geo_coordinates": {"latitude": 12.9784, "longitude": 77.6408},
                "phone": "+91 80 2233 4455",
                "website_url": "https://apexroasters.in",
                "business_description": "Small-batch specialty coffee roastery serving pour-overs and fresh croissants daily.",
                "business_hours": [
                    {"day": "monday", "opens": "07:30", "closes": "21:30", "is_closed": False},
                    {"day": "sunday", "opens": None, "closes": None, "is_closed": True},
                ],
                "verification_method": "video",
                "verification_contact": secret_verification_note,
                "verification_status": "pending_review",
            },
        },
    )
    assert create_res.status_code == 201, create_res.text
    proj = create_res.json()
    proj_id = proj["id"]
    home_page_id = proj["pages"][0]["id"]

    # 3. Upload public logo, public storefront photo, and PRIVATE verification video
    png_bytes = b"\x89PNG\r\n\x1a\n" + b"\x00" * 32
    logo_res = await client.post(
        f"/api/v1/website/projects/{proj_id}/business-profile/assets",
        headers=headers,
        json={"kind": "logo", "filename": "apex-logo.png", "content_base64": base64.b64encode(png_bytes).decode()},
    )
    assert logo_res.status_code == 201
    logo_path = logo_res.json()["asset"]["path"]

    photo_res = await client.post(
        f"/api/v1/website/projects/{proj_id}/business-profile/assets",
        headers=headers,
        json={"kind": "photo", "filename": "storefront.png", "content_base64": base64.b64encode(png_bytes).decode()},
    )
    assert photo_res.status_code == 201
    photo_path = photo_res.json()["asset"]["path"]

    mp4_bytes = b"\x00\x00\x00\x18ftypmp42" + b"\x00" * 32
    vid_res = await client.post(
        f"/api/v1/website/projects/{proj_id}/business-profile/assets",
        headers=headers,
        json={
            "kind": "verification_video",
            "filename": "private-signage-proof.mp4",
            "content_base64": base64.b64encode(mp4_bytes).decode(),
        },
    )
    assert vid_res.status_code == 201
    priv_vid_path = vid_res.json()["asset"]["path"]

    # 4. Inspect hydrated Home page blocks
    page_res = await client.get(f"/api/v1/website/projects/{proj_id}/pages/{home_page_id}", headers=headers)
    assert page_res.status_code == 200
    blocks = page_res.json()["blocks"]["blocks"]
    blocks_json_str = str(blocks)

    assert "Apex Coffee Roasters" in blocks_json_str
    assert "Cafe &amp; Bakery" in blocks_json_str or "Cafe & Bakery" in blocks_json_str
    assert "18 Indiranagar High St" in blocks_json_str
    assert "Bengaluru" in blocks_json_str
    assert "+91 80 2233 4455" in blocks_json_str
    assert "https://apexroasters.in" in blocks_json_str
    assert "07:30" in blocks_json_str
    assert "Small-batch specialty coffee roastery" in blocks_json_str
    assert f"/sites/apex-coffee-roasters/assets/{photo_path}" in blocks_json_str
    # Strict privacy invariant: NO verification proof in blocks
    assert "_private" not in blocks_json_str
    assert priv_vid_path not in blocks_json_str
    assert secret_verification_note not in blocks_json_str
    assert "pending_review" not in blocks_json_str

    # 5. Draft preview serves public photo asset via /preview/{token}/assets/..., blocks _private/
    tok_res = await client.post(f"/api/v1/website/projects/{proj_id}/preview-token", headers=headers)
    assert tok_res.status_code == 200
    preview_token = tok_res.json()["preview_token"]

    prev_html = await client.get(f"/preview/{preview_token}")
    assert prev_html.status_code == 200
    assert f"/preview/{preview_token}/assets/{logo_path}" in prev_html.text
    assert f"/preview/{preview_token}/assets/{photo_path}" in prev_html.text
    assert secret_verification_note not in prev_html.text
    assert "_private/" not in prev_html.text

    prev_photo_ok = await client.get(f"/preview/{preview_token}/assets/{photo_path}")
    assert prev_photo_ok.status_code == 200
    prev_priv_blocked = await client.get(f"/preview/{preview_token}/assets/{priv_vid_path}")
    assert prev_priv_blocked.status_code == 404

    # 6. Draft assets MUST NOT be exposed on /sites/{slug}/assets before publish
    unpub_asset = await client.get(f"/sites/apex-coffee-roasters/assets/{photo_path}")
    assert unpub_asset.status_code == 404

    # 7. Publish and verify shareable public landing page + public image assets + verification proof blocking
    pub_res = await client.post(f"/api/v1/website/projects/{proj_id}/publish", headers=headers, json={})
    assert pub_res.status_code == 200

    site_html = await client.get("/sites/apex-coffee-roasters")
    assert site_html.status_code == 200
    assert "Apex Coffee Roasters" in site_html.text
    assert "18 Indiranagar High St" in site_html.text
    assert "+91 80 2233 4455" in site_html.text
    assert f"/sites/apex-coffee-roasters/assets/{logo_path}" in site_html.text
    assert f"/sites/apex-coffee-roasters/assets/{photo_path}" in site_html.text
    assert secret_verification_note not in site_html.text
    assert "_private/" not in site_html.text
    assert priv_vid_path not in site_html.text

    pub_photo_ok = await client.get(f"/sites/apex-coffee-roasters/assets/{photo_path}")
    assert pub_photo_ok.status_code == 200
    pub_priv_blocked = await client.get(f"/sites/apex-coffee-roasters/assets/{priv_vid_path}")
    assert pub_priv_blocked.status_code == 404
