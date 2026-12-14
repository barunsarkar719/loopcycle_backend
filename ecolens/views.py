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


def _fallback_analysis():
    """Deterministic fallback when GEMINI_API_KEY is not configured or unreachable."""
    return {
        "object_name": "Reusable Plastic Bottle / Container",
        "material_type": "PET Plastic (Type 1) & Polypropylene Cap",
        "recycling_potential": 85,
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


def _analyze_with_gemini(image_b64, mime_type):
    api_key = getattr(settings, 'GEMINI_API_KEY', '')
    if not api_key:
        return _fallback_analysis(), "fallback"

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
        return _fallback_analysis(), "fallback"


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
        user_id = request.data.get('user_id')

        image_b64 = ""
        mime_type = "image/jpeg"
        preview_data = ""

        if image_file:
            raw = image_file.read()
            mime_type = image_file.content_type or "image/jpeg"
            image_b64 = base64.b64encode(raw).decode('utf-8')
            preview_data = f"data:{mime_type};base64,{image_b64}"
        elif image_data and ',' in image_data:
            header, b64_part = image_data.split(',', 1)
            if ':' in header and ';' in header:
                mime_type = header.split(':', 1)[1].split(';', 1)[0]
            image_b64 = b64_part
            preview_data = image_data
        else:
            return Response(
                {"error": "Please upload an image file or provide image_data."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        analysis, source = _analyze_with_gemini(image_b64, mime_type)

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
