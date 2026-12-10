import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession
from liteads.models import Advertiser, Campaign, Creative, AdSlot, Publisher
import html

@pytest.fixture
async def setup_ad_data(test_db: AsyncSession):
    from liteads.models.domain import AdvertiserDomain
    # Create publisher and slot
    pub = Publisher(id=10, name="Pub XSS")
    slot = AdSlot(slot_id="slot_xss", publisher_id=10, name="Slot XSS")
    
    # Create advertiser and campaign
    adv = Advertiser(id=10, name="Adv XSS", balance=100.0)
    camp = Campaign(id=10, advertiser_id=10, name="Camp XSS", bid_type=1, bid_amount=1.0)
    domain = AdvertiserDomain(advertiser_id=10, domain="example.com", status="VERIFIED", verification_token="tok")
    
    test_db.add_all([pub, slot, adv, camp, domain])
    await test_db.commit()
    return camp.id

@pytest.mark.asyncio
async def test_xss_in_serve_endpoint(client: AsyncClient, test_db: AsyncSession, setup_ad_data: int):
    # Create a creative with malicious payloads directly in DB
    malicious_title = "<script>alert(1)</script>"
    malicious_desc = "<img src=x onerror=alert(1)>"
    malicious_image = 'https://example.com/" onerror="alert(1)'
    malicious_landing = 'https://example.com/" onclick="alert(1)'
    
    creative = Creative(
        campaign_id=setup_ad_data,
        title=malicious_title,
        description=malicious_desc,
        image_url=malicious_image,
        landing_url=malicious_landing,
        creative_type=1,
        status=1,
        moderation_status=2,
    )
    test_db.add(creative)
    await test_db.commit()
    
    # Request the ad via /serve
    res = await client.get("/api/v1/ad/serve?slot_id=slot_xss")
    assert res.status_code == 200
    html_content = res.text
    
    # Verify escaping
    assert malicious_title not in html_content
    assert html.escape(malicious_title, quote=True) in html_content
    
    # ensure no unescaped onerror attribute
    assert 'onerror="alert(1)' not in html_content
    assert html.escape(malicious_image, quote=True) in html_content

@pytest.mark.asyncio
async def test_xss_native_fallback(client: AsyncClient, test_db: AsyncSession, setup_ad_data: int):
    malicious_title = "<script>alert(1)</script>"
    malicious_desc = "<img src=x onerror=alert(1)>"
    
    creative = Creative(
        campaign_id=setup_ad_data,
        title=malicious_title,
        description=malicious_desc,
        landing_url="https://example.com",
        creative_type=1,  # Keep 1 so it matches ad request, but omit image_url to trigger native fallback
        status=1,
        moderation_status=2,
    )
    test_db.add(creative)
    await test_db.commit()
    
    res = await client.get("/api/v1/ad/serve?slot_id=slot_xss")
    assert res.status_code == 200
    html_content = res.text
    
    assert malicious_title not in html_content
    assert html.escape(malicious_title, quote=True) in html_content
    
    assert malicious_desc not in html_content
    assert html.escape(malicious_desc, quote=True) in html_content

@pytest.mark.asyncio
async def test_url_validation_api(client: AsyncClient, test_db: AsyncSession):
    from liteads.models.domain import AdvertiserDomain
    # Create advertiser session
    res = await client.post("/api/v1/auth/register", json={
        "name": "Adv URL Test", "email": "url@test.com", "password": "password1234", "role": "advertiser"
    })
    token = res.json()["access_token"]
    adv_id = res.json()["user"]["advertiser_id"]
    client.headers = {"Authorization": f"Bearer {token}"}
    
    # Verify domain for advertiser
    domain = AdvertiserDomain(advertiser_id=adv_id, domain="example.com", status="VERIFIED", verification_token="tok")
    test_db.add(domain)
    await test_db.commit()
    
    # Make a campaign for this advertiser
    camp_res = await client.post("/api/v1/campaign", json={
        "advertiser_id": adv_id,
        "name": "Test Camp",
        "budget_daily": 100.0,
        "budget_total": 1000.0,
        "bid_amount": 1.0,
        "bid_type": 1,
        "status": 1
    })
    camp_id = camp_res.json()["id"]
    
    # Try invalid URLs
    invalid_urls = [
        "javascript(1)",
        "javascript:alert(1)",
        "data/html,<script>alert(1)</script>",
        "http://example.com",
        "ftp://example.com",
    ]
    
    for url in invalid_urls:
        res_creative = await client.post("/api/v1/creative", json={
            "campaign_id": camp_id,
            "title": "Test",
            "landing_url": url,
            "creative_type": 1
        })
        assert res_creative.status_code == 422
        
    # Try valid URL
    res_valid = await client.post("/api/v1/creative", json={
        "campaign_id": camp_id,
        "title": "Test",
        "landing_url": "https://example.com",
        "creative_type": 1
    })
    assert res_valid.status_code == 201

@pytest.mark.asyncio
async def test_legitimate_creative(client: AsyncClient, test_db: AsyncSession, setup_ad_data: int):
    # Legitimate creative
    creative = Creative(
        campaign_id=setup_ad_data,
        title="Best Developer Tools",
        description="Tools for modern developers",
        image_url="https://cdn.example.com/banner.png",
        landing_url="https://example.com/product",
        creative_type=1,
        status=1,
        moderation_status=2,
    )
    test_db.add(creative)
    await test_db.commit()
    
    res = await client.get("/api/v1/ad/serve?slot_id=slot_xss")
    assert res.status_code == 200
    html_content = res.text
    
    assert 'alt="Best Developer Tools"' in html_content
    assert 'href="https://example.com/product"' in html_content
    assert 'src="https://cdn.example.com/banner.png"' in html_content


async def _create_iframe_inventory(
    test_db: AsyncSession,
    *,
    slot_id: str,
    slot_status: int = 1,
    publisher_status: int = 1,
    property_status: int = 1,
    verification_status: str = "VERIFIED",
    domain: str = "example.com",
    with_property: bool = True,
    with_creative: bool = False,
    landing_url: str = "https://advertiser.example/offer",
    image_url: str | None = "https://cdn.advertiser.example/ad.png",
) -> str:
    """Create isolated publisher/property/slot (and optional approved creative) for iframe tests."""
    from liteads.models import Status
    from liteads.models.domain import AdvertiserDomain
    from liteads.models.publisher import PublisherProperty

    pub = Publisher(name=f"Pub {slot_id}", status=publisher_status, site_url=f"https://{domain}")
    test_db.add(pub)
    await test_db.flush()

    prop_id = None
    if with_property:
        prop = PublisherProperty(
            publisher_id=pub.id,
            name=f"Prop {slot_id}",
            domain=domain,
            status=property_status,
            verification_status=verification_status,
        )
        test_db.add(prop)
        await test_db.flush()
        prop_id = prop.id

    slot = AdSlot(
        publisher_id=pub.id,
        property_id=prop_id,
        slot_id=slot_id,
        name=f"Slot {slot_id}",
        status=slot_status,
        format=1,
        width=300,
        height=250,
    )
    test_db.add(slot)

    if with_creative:
        adv = Advertiser(name=f"Adv {slot_id}", balance=100.0, status=Status.ACTIVE)
        test_db.add(adv)
        await test_db.flush()

        camp = Campaign(
            advertiser_id=adv.id,
            name=f"Camp {slot_id}",
            bid_type=1,
            bid_amount=1.0,
            status=Status.ACTIVE,
        )
        test_db.add(camp)
        await test_db.flush()

        adv_dom = AdvertiserDomain(
            advertiser_id=adv.id,
            domain="advertiser.example",
            status="VERIFIED",
            verification_token=f"tok_{slot_id}",
        )
        test_db.add(adv_dom)

        creative = Creative(
            campaign_id=camp.id,
            title="Verified <b>Ad</b>",
            description="Safe & sound",
            image_url=image_url,
            landing_url=landing_url,
            creative_type=1,
            status=1,
            moderation_status=2,
        )
        test_db.add(creative)

    await test_db.commit()
    return slot_id


@pytest.mark.asyncio
class TestServeIframeFailClosedSecurity:
    """Regression suite verifying fail-closed validation on GET /api/v1/ad/serve."""

    async def test_missing_slot_returns_404_and_never_calls_serve_ads(
        self, client: AsyncClient
    ) -> None:
        from unittest.mock import AsyncMock, patch

        with patch(
            "liteads.ad_server.routers.ad.AdService.serve_ads",
            new_callable=AsyncMock,
            return_value=[],
        ) as mock_serve:
            resp = await client.get("/api/v1/ad/serve?slot_id=nonexistent_slot_999")

        assert resp.status_code == 404
        mock_serve.assert_not_called()

    async def test_injected_validation_db_error_fails_closed_503_and_never_calls_serve_ads(
        self, client: AsyncClient, test_db: AsyncSession
    ) -> None:
        from unittest.mock import AsyncMock, patch
        from liteads.ad_server.routers import ad as ad_router

        slot_id = await _create_iframe_inventory(test_db, slot_id="slot_db_err")
        logged_errors: list[tuple[str, dict]] = []

        def _capture_error(event: str, **kwargs) -> None:
            logged_errors.append((event, kwargs))

        async def _boom(*args, **kwargs):
            raise RuntimeError("simulated db failure postgresql://user:secret_pass@db:5432/liteads")

        with patch.object(test_db, "execute", side_effect=_boom), patch.object(
            ad_router.logger, "error", side_effect=_capture_error
        ), patch(
            "liteads.ad_server.routers.ad.AdService.serve_ads",
            new_callable=AsyncMock,
            return_value=[],
        ) as mock_serve:
            resp = await client.get(f"/api/v1/ad/serve?slot_id={slot_id}")

        assert resp.status_code == 503
        assert "simulated db failure" not in resp.text
        assert "secret_pass" not in resp.text
        assert "postgresql://" not in resp.text
        assert len(logged_errors) == 1
        event_name, fields = logged_errors[0]
        assert event_name == "iframe_validation_error"
        assert fields.get("correlation_id")
        assert fields.get("error_type") == "RuntimeError"
        mock_serve.assert_not_called()

    async def test_inactive_slot_returns_400_and_never_calls_serve_ads(
        self, client: AsyncClient, test_db: AsyncSession
    ) -> None:
        from unittest.mock import AsyncMock, patch
        from liteads.models import Status

        slot_id = await _create_iframe_inventory(
            test_db, slot_id="slot_inactive_1", slot_status=Status.PAUSED
        )

        with patch(
            "liteads.ad_server.routers.ad.AdService.serve_ads",
            new_callable=AsyncMock,
            return_value=[],
        ) as mock_serve:
            resp = await client.get(
                f"/api/v1/ad/serve?slot_id={slot_id}",
                headers={"origin": "https://example.com"},
            )

        assert resp.status_code == 400
        mock_serve.assert_not_called()

    async def test_inactive_publisher_returns_400_and_never_calls_serve_ads(
        self, client: AsyncClient, test_db: AsyncSession
    ) -> None:
        from unittest.mock import AsyncMock, patch
        from liteads.models import Status

        slot_id = await _create_iframe_inventory(
            test_db, slot_id="slot_pub_paused_1", publisher_status=Status.PAUSED
        )

        with patch(
            "liteads.ad_server.routers.ad.AdService.serve_ads",
            new_callable=AsyncMock,
            return_value=[],
        ) as mock_serve:
            resp = await client.get(
                f"/api/v1/ad/serve?slot_id={slot_id}",
                headers={"origin": "https://example.com"},
            )

        assert resp.status_code == 400
        mock_serve.assert_not_called()

    async def test_inactive_property_returns_400_and_never_calls_serve_ads(
        self, client: AsyncClient, test_db: AsyncSession
    ) -> None:
        from unittest.mock import AsyncMock, patch
        from liteads.models import Status

        slot_id = await _create_iframe_inventory(
            test_db, slot_id="slot_prop_paused_1", property_status=Status.PAUSED
        )

        with patch(
            "liteads.ad_server.routers.ad.AdService.serve_ads",
            new_callable=AsyncMock,
            return_value=[],
        ) as mock_serve:
            resp = await client.get(
                f"/api/v1/ad/serve?slot_id={slot_id}",
                headers={"origin": "https://example.com"},
            )

        assert resp.status_code == 400
        mock_serve.assert_not_called()

    async def test_unverified_property_returns_403_and_never_calls_serve_ads(
        self, client: AsyncClient, test_db: AsyncSession
    ) -> None:
        from unittest.mock import AsyncMock, patch

        slot_id = await _create_iframe_inventory(
            test_db, slot_id="slot_prop_unverified_1", verification_status="PENDING"
        )

        with patch(
            "liteads.ad_server.routers.ad.AdService.serve_ads",
            new_callable=AsyncMock,
            return_value=[],
        ) as mock_serve:
            resp = await client.get(
                f"/api/v1/ad/serve?slot_id={slot_id}",
                headers={"origin": "https://example.com"},
            )

        assert resp.status_code == 403
        mock_serve.assert_not_called()

    @pytest.mark.parametrize(
        "idx,bad_referer",
        list(
            enumerate(
                [
                    "https://evil.com/page",
                    "https://evil-example.com/page",
                    "https://example.com.evil.com/page",
                    "https://sub.example.com/page",
                    "https://evil.com/@example.com",
                    "https://evil.com/?next=@example.com",
                    "https://evil.com\\@example.com",
                    "javascript:alert(1)",
                    "not-a-valid-url",
                ]
            )
        ),
    )
    async def test_domain_mismatch_referer_and_lookalikes_return_403(
        self, client: AsyncClient, test_db: AsyncSession, idx: int, bad_referer: str
    ) -> None:
        from unittest.mock import AsyncMock, patch

        slot_id = await _create_iframe_inventory(test_db, slot_id=f"slot_ref_{idx}")

        with patch(
            "liteads.ad_server.routers.ad.AdService.serve_ads",
            new_callable=AsyncMock,
            return_value=[],
        ) as mock_serve:
            resp = await client.get(
                f"/api/v1/ad/serve?slot_id={slot_id}",
                headers={"referer": bad_referer},
            )

        assert resp.status_code == 403, f"Expected 403 for referer={bad_referer!r}, got {resp.status_code}"
        mock_serve.assert_not_called()

    @pytest.mark.parametrize(
        "idx,bad_headers",
        list(
            enumerate(
                [
                    {"origin": "https://evil.com"},
                    {"origin": "https://evil-example.com"},
                    {"origin": "https://example.com.evil.com"},
                    {"origin": "null"},
                    {"origin": ""},
                    {"referer": "https://example.com/ok", "origin": "https://evil.com"},
                    {"origin": "https://example.com", "referer": "https://evil.com/bad"},
                ]
            )
        ),
    )
    async def test_domain_mismatch_origin_and_dual_header_smuggling_return_403(
        self, client: AsyncClient, test_db: AsyncSession, idx: int, bad_headers: dict[str, str]
    ) -> None:
        from unittest.mock import AsyncMock, patch

        slot_id = await _create_iframe_inventory(test_db, slot_id=f"slot_orig_{idx}")

        with patch(
            "liteads.ad_server.routers.ad.AdService.serve_ads",
            new_callable=AsyncMock,
            return_value=[],
        ) as mock_serve:
            resp = await client.get(
                f"/api/v1/ad/serve?slot_id={slot_id}",
                headers=bad_headers,
            )

        assert resp.status_code == 403, f"Expected 403 for headers={bad_headers!r}, got {resp.status_code}"
        mock_serve.assert_not_called()

    async def test_publisher_site_url_fallback_rejects_mismatched_referer_403(
        self, client: AsyncClient, test_db: AsyncSession
    ) -> None:
        from unittest.mock import AsyncMock, patch

        slot_id = await _create_iframe_inventory(
            test_db, slot_id="slot_pub_site_fallback", with_property=False, domain="example.com"
        )

        with patch(
            "liteads.ad_server.routers.ad.AdService.serve_ads",
            new_callable=AsyncMock,
            return_value=[],
        ) as mock_serve:
            resp = await client.get(
                f"/api/v1/ad/serve?slot_id={slot_id}",
                headers={"referer": "https://example.com.evil.com/"},
            )

        assert resp.status_code == 403
        mock_serve.assert_not_called()

    async def test_missing_referer_and_origin_allowed_for_active_verified_slot(
        self, client: AsyncClient, test_db: AsyncSession
    ) -> None:
        """Privacy browsers / Referrer-Policy: no-referrer omit Referer/Origin on GET iframes."""
        slot_id = await _create_iframe_inventory(
            test_db, slot_id="slot_no_ref_ok", with_creative=True
        )

        resp = await client.get(f"/api/v1/ad/serve?slot_id={slot_id}")
        assert resp.status_code == 200
        assert "Verified &lt;b&gt;Ad&lt;/b&gt;" in resp.text
        assert "/api/v1/event/track?type=impression" in resp.text

    async def test_valid_active_verified_matching_domain_returns_200_with_escaped_html(
        self, client: AsyncClient, test_db: AsyncSession
    ) -> None:
        slot_id = await _create_iframe_inventory(
            test_db, slot_id="slot_valid_domain", with_creative=True
        )

        resp = await client.get(
            f"/api/v1/ad/serve?slot_id={slot_id}",
            headers={
                "origin": "https://example.com",
                "referer": "https://EXAMPLE.COM:443/article?id=42",
            },
        )
        assert resp.status_code == 200
        assert "Verified &lt;b&gt;Ad&lt;/b&gt;" in resp.text
        assert 'href="https://advertiser.example/offer"' in resp.text
        assert 'src="https://cdn.advertiser.example/ad.png"' in resp.text
        assert "&amp;sig=" in resp.text
        assert "&sig=" in html.unescape(resp.text)

    async def test_unsafe_creative_urls_sanitized_in_iframe_html(
        self, client: AsyncClient, test_db: AsyncSession
    ) -> None:
        slot_id = await _create_iframe_inventory(
            test_db,
            slot_id="slot_unsafe_urls",
            with_creative=True,
            landing_url="javascript:alert(1)",
            image_url="data:text/html,<script>alert(1)</script>",
        )

        resp = await client.get(
            f"/api/v1/ad/serve?slot_id={slot_id}",
            headers={"origin": "https://example.com"},
        )
        assert resp.status_code == 200
        assert "javascript:" not in resp.text.lower()
        assert "data:text/html" not in resp.text.lower()
        assert 'href="#"' in resp.text

