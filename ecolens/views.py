import base64
import json
import requests
from django.conf import settings
from rest_framework import generics, status
from rest_framework.views import APIView
from rest_framework.response import Response
from users.models import User
from .models import EcoScan
from .serializers import EcoScanSerializer


def _fallback_analysis(hint=""):
    """Smart deterministic fallback when GEMINI_API_KEY is not configured or unreachable."""
    q = (hint or "").lower()

    if any(k in q for k in ("book", "note", "paper", "textbook", "notebook")):
        return {
            "object_name": "Used Engineering Textbook / Notes",
            "material_type": "Recyclable Paper & Cardboard",
            "recycling_potential": 95,
            "diy_potential": 72,
            "disposal_guidance": (
                "Keep dry and clean. List on Circular Exchange for another student, "
                "or place in the dry paper recycling bin."
            ),
            "diy_ideas": [
                "List on Circular Exchange for ₹0 to help a junior student.",
                "Repurpose blank margins and covers into a pocket sketchbook.",
                "Donate to a local campus study hub."
            ],
            "before_after_concept": {
                "before_label": "Unused Semester Book",
                "before_summary": "Sitting idle on a shelf after exams.",
                "after_label": "Circulated Study Resource",
                "after_summary": "Passed to a peer, saving 1.2 kg of paper.",
                "reuse_tag": "Circular Exchange"
            }
        }

    if any(k in q for k in ("ear", "bud", "wire", "cable", "charger", "headphone")):
        return {
            "object_name": "Wired / Wireless Earbuds",
            "material_type": "E-Waste (ABS Plastic + Copper + Li-ion)",
            "recycling_potential": 78,
            "diy_potential": 45,
            "disposal_guidance": (
                "Never throw in regular trash. If working, sanitize and swap on Circular Exchange; "
                "otherwise drop at a certified e-waste collection center."
            ),
            "diy_ideas": [
                "Sanitize silicone tips and exchange working spares for ₹0.",
                "Salvage tiny neodymium driver magnets for desk clips.",
                "Drop copper cables at an e-waste recovery bin."
            ],
            "before_after_concept": {
                "before_label": "Tangled / Spare Earbuds",
                "before_summary": "E-waste with recoverable copper and battery cells.",
                "after_label": "Recovered & Re-Circulated",
                "after_summary": "Exchanged for reuse or routed to safe e-waste recovery.",
                "reuse_tag": "E-Waste Loop"
            }
        }

    if any(k in q for k in ("jar", "glass")):
        return {
            "object_name": "Glass Coffee / Mason Jar",
            "material_type": "100% Recyclable Soda-Lime Glass",
            "recycling_potential": 98,
            "diy_potential": 94,
            "disposal_guidance": (
                "Rinse out residue, remove metal lid separately, and reuse or place in glass recycling."
            ),
            "diy_ideas": [
                "Upcycle into an ambient fairy-light desk lantern.",
                "Use as airtight pantry storage for coffee, tea, or dry snacks.",
                "Turn into a propagation jar for indoor pothos cuttings."
            ],
            "before_after_concept": {
                "before_label": "Empty Glass Jar",
                "before_summary": "Heavy container headed for energy-intensive remelting.",
                "after_label": "Ambient Desk Lantern",
                "after_summary": "Cleaned and reused indefinitely at zero energy cost.",
                "reuse_tag": "Zero-Energy Reuse"
            }
        }

    if any(k in q for k in ("can", "tin", "alum", "metal")):
        return {
            "object_name": "Aluminum Beverage Can",
            "material_type": "100% Infinitely Recyclable Aluminum",
            "recycling_potential": 99,
            "diy_potential": 76,
            "disposal_guidance": (
                "Rinse, crush lightly, and recycle in metal/dry waste — saves 95% energy vs. raw ore."
            ),
            "diy_ideas": [
                "Smooth the rim and wrap with jute twine for a minimalist pen cup.",
                "Craft a lightweight DIY camping stove or tealight reflector.",
                "Recycle cleanly with local scrap collectors."
            ],
            "before_after_concept": {
                "before_label": "Discarded Soda Can",
                "before_summary": "High-value aluminum wasted in mixed trash.",
                "after_label": "Metallic Desk Organizer",
                "after_summary": "Repurposed into a durable stationery holder.",
                "reuse_tag": "Metal Upcycle"
            }
        }

    if any(k in q for k in ("box", "cardboard", "carton")):
        return {
            "object_name": "Corrugated Cardboard Box",
            "material_type": "Corrugated Kraft Paperboard",
            "recycling_potential": 94,
            "diy_potential": 90,
            "disposal_guidance": (
                "Remove plastic packing tape, flatten completely, and keep dry for paper recycling."
            ),
            "diy_ideas": [
                "Cut angled slots to build a magazine & notebook file rack.",
                "Turn into a hidden desk cable-management box.",
                "Shred unprinted panels as brown carbon for composting."
            ],
            "before_after_concept": {
                "before_label": "Bulky Shipping Carton",
                "before_summary": "Takes up bin volume and risks wet contamination.",
                "after_label": "Modular Desk File Rack",
                "after_summary": "Zero-cost organizer built in under 10 minutes.",
                "reuse_tag": "DIY Organizer"
            }
        }

    return {
        "object_name": hint.strip().title() if hint and not any(k in q for k in ("bottle", "plastic", "pet")) else "Reusable Plastic Bottle / Container",
        "material_type": "PET Plastic (Type 1) & Polypropylene Cap",
        "recycling_potential": 88,
        "diy_potential": 90,
        "disposal_guidance": (
            "Rinse thoroughly, remove the cap, flatten to save bin space, "
            "and place in your local dry-waste / plastic recycling bin."
        ),
        "diy_ideas": [
            "Self-watering hostel desk planter: cut in half, invert the top with a cotton wick.",
            "Cable & stationery organizer: trim the base and smooth edges with tape.",
            "Drip-irrigation bottle for campus balcony plants."
        ],
        "before_after_concept": {
            "before_label": "Single-Use Bottle",
            "before_summary": "Discarded PET bottle headed for landfill.",
            "after_label": "Self-Watering Desk Planter",
            "after_summary": "Upcycled 2-piece herb planter with cotton wick reservoir.",
            "reuse_tag": "DIY Upcycle"
        }
    }


def _analyze_with_gemini(image_b64, mime_type, hint=""):
    api_key = getattr(settings, 'GEMINI_API_KEY', '')
    if not api_key or not image_b64:
        return _fallback_analysis(hint), "fallback"

    prompt = (
        "Analyze this object for a student sustainability & circular-economy app (LoopCycle 2.0). "
        "Return ONLY valid JSON with these exact keys:\n"
        "- object_name (string)\n"
        "- material_type (string)\n"
        "- recycling_potential (integer 0-100)\n"
        "- diy_potential (integer 0-100)\n"
        "- disposal_guidance (string, concise actionable steps)\n"
        "- diy_ideas (array of 2-3 short student-friendly DIY/reuse ideas)\n"
        "- before_after_concept (object with keys: before_label, before_summary, after_label, after_summary, reuse_tag)"
    )

    url = f"https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key={api_key}"
    payload = {
        "contents": [
            {
                "parts": [
                    {"text": prompt},
                    {"inline_data": {"mime_type": mime_type, "data": image_b64}},
                ]
            }
        ],
        "generationConfig": {"response_mime_type": "application/json"},
    }

    try:
        res = requests.post(url, json=payload, timeout=20)
        res.raise_for_status()
        data = res.json()
        text = data["candidates"][0]["content"]["parts"][0]["text"]
        parsed = json.loads(text)
        return parsed, "gemini"
    except Exception:
        return _fallback_analysis(hint), "fallback"


class EcoLensAnalyzeView(APIView):
    """
    POST /api/ecolens/analyze/
    Accepts an uploaded image file ('image') or base64 data URL ('image_data'),
    returns object intelligence, recycling/DIY scores, disposal steps, DIY ideas,
    and a Before/After reuse concept. Increments user.objects_scanned if user_id is provided.
    """
    def post(self, request):
        image_file = request.FILES.get('image')
        image_data = request.data.get('image_data', '')
        object_hint = request.data.get('object_hint', '')
        user_id = request.data.get('user_id')

        image_b64 = ""
        mime_type = "image/jpeg"
        preview_data = ""
        hint = object_hint

        if image_file:
            raw = image_file.read()
            mime_type = image_file.content_type or "image/jpeg"
            image_b64 = base64.b64encode(raw).decode('utf-8')
            preview_data = f"data:{mime_type};base64,{image_b64}"
            if not hint:
                hint = image_file.name
        elif image_data and ',' in image_data:
            header, b64_part = image_data.split(',', 1)
            if ':' in header and ';' in header:
                mime_type = header.split(':', 1)[1].split(';', 1)[0]
            image_b64 = b64_part
            preview_data = image_data
        elif not object_hint:
            return Response(
                {"error": "Please upload an image file, provide image_data, or enter an object_hint."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        analysis, source = _analyze_with_gemini(image_b64, mime_type, hint=hint)

        user = None
        if getattr(request, 'user', None) and request.user.is_authenticated:
            user = request.user
        elif user_id:
            user = User.objects.filter(id=user_id).first()

        if user:
            user.objects_scanned += 1
            user.save(update_fields=['objects_scanned'])

        scan = EcoScan.objects.create(
            user=user,
            object_name=analysis.get('object_name', 'Unknown Object'),
            material_type=analysis.get('material_type', 'Mixed Material'),
            recycling_potential=int(analysis.get('recycling_potential', 50)),
            diy_potential=int(analysis.get('diy_potential', 50)),
            disposal_guidance=analysis.get('disposal_guidance', ''),
            diy_ideas=analysis.get('diy_ideas', []),
            before_after_concept=analysis.get('before_after_concept', {}),
            image_preview=preview_data[:500000] if preview_data else '',
        )

        return Response(
            {
                "source": source,
                "scan": EcoScanSerializer(scan).data,
                "user_objects_scanned": user.objects_scanned if user else None,
            },
            status=status.HTTP_201_CREATED,
        )


class EcoLensHistoryView(generics.ListAPIView):
    """
    GET /api/ecolens/history/?user_id=<uuid>
    Returns recent EcoLens scans.
    """
    serializer_class = EcoScanSerializer

    def get_queryset(self):
        queryset = EcoScan.objects.all().order_by('-created_at')
        user_id = self.request.query_params.get('user_id')
        if user_id:
            queryset = queryset.filter(user_id=user_id)
        return queryset[:20]


def _build_live_impact_payload():
    from listings.models import Listing, BarterOffer

    scans = list(EcoScan.objects.all().order_by('-created_at')[:50])
    total_scans = EcoScan.objects.count()
    diy_completed = sum(
        1 for s in EcoScan.objects.only('before_after_concept')
        if isinstance(s.before_after_concept, dict) and s.before_after_concept.get('completed')
    )
    items_exchanged = Listing.objects.filter(status='exchanged').count()
    active_listings = Listing.objects.filter(status='available').count()
    active_members = User.objects.count()
    waste_diverted_kg = round(total_scans * 0.8 + diy_completed * 1.5 + items_exchanged * 2.4, 1)
    co2_saved_kg = round(waste_diverted_kg * 2.5, 1)

    events = []
    for s in scans[:6]:
        is_diy = isinstance(s.before_after_concept, dict) and s.before_after_concept.get('completed')
        label = (
            f"DIY Completed: {s.before_after_concept.get('after_label', s.object_name)} (+1.5 kg)"
            if is_diy
            else f"EcoLens Scan: {s.object_name} ({s.recycling_potential}% recyclable)"
        )
        events.append({
            "type": "diy" if is_diy else "scan",
            "text": label,
            "timestamp": s.created_at.isoformat(),
        })

    for l in Listing.objects.all().order_by('-created_at')[:5]:
        action = "Exchanged" if l.status == 'exchanged' else "Listed for ₹0 Barter"
        events.append({
            "type": "exchange" if l.status == 'exchanged' else "listing",
            "text": f"{action}: {l.title}",
            "timestamp": l.created_at.isoformat(),
        })

    for o in BarterOffer.objects.select_related('listing').order_by('-created_at')[:4]:
        events.append({
            "type": "offer",
            "text": f"Barter Offer ({o.status}): {o.listing.title}",
            "timestamp": o.created_at.isoformat(),
        })

    events.sort(key=lambda x: x["timestamp"], reverse=True)

    return {
        "objects_scanned": total_scans,
        "diy_projects_completed": diy_completed,
        "items_exchanged": items_exchanged,
        "active_listings": active_listings,
        "active_members": active_members,
        "waste_diverted_kg": waste_diverted_kg,
        "co2_saved_kg": co2_saved_kg,
        "recent_activity": events[:8],
    }


class EcoLensCompleteDiyView(APIView):
    """
    POST /api/ecolens/complete-diy/
    Marks an EcoScan's DIY project as completed in the DB and awards +5 trust_score.
    """
    def post(self, request):
        scan_id = request.data.get('scan_id')
        user_id = request.data.get('user_id')

        scan = EcoScan.objects.filter(id=scan_id).first() if scan_id else EcoScan.objects.order_by('-created_at').first()
        already_done = False
        if scan:
            ba = dict(scan.before_after_concept or {})
            already_done = bool(ba.get('completed'))
            ba['completed'] = True
            scan.before_after_concept = ba
            scan.save(update_fields=['before_after_concept'])

        user = None
        if getattr(request, 'user', None) and request.user.is_authenticated:
            user = request.user
        elif user_id:
            user = User.objects.filter(id=user_id).first()

        if user and not already_done:
            user.trust_score += 5
            user.save(update_fields=['trust_score'])

        return Response({
            "status": "completed",
            "already_completed": already_done,
            "user_trust_score": user.trust_score if user else None,
            "impact": _build_live_impact_payload(),
        }, status=status.HTTP_200_OK)


class LiveImpactStatsView(APIView):
    """
    GET /api/impact/stats/
    Returns real-time aggregated sustainability impact metrics and recent activity from the database.
    """
    def get(self, request):
        return Response(_build_live_impact_payload(), status=status.HTTP_200_OK)
