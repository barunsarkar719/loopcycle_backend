from django.db.models import Q
from rest_framework import generics, status, permissions
from rest_framework.views import APIView
from rest_framework.response import Response
from .models import Listing, BarterOffer, DisposalCenter
from .serializers import ListingSerializer, BarterOfferSerializer, DisposalCenterSerializer


class ListingListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/listings/ -> List all available barter listings (supports ?category=books)
    POST /api/listings/ -> Create a new zero-money barter listing (authenticated)
    """
    serializer_class = ListingSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]

    def get_queryset(self):
        queryset = Listing.objects.filter(status='available').order_by('-created_at')
        category = self.request.query_params.get('category')
        if category:
            queryset = queryset.filter(category=category)
        return queryset

    def perform_create(self, serializer):
        serializer.save(seller=self.request.user)


class ListingDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    GET    /api/listings/<id>/ -> View one listing
    PATCH  /api/listings/<id>/ -> Update listing (authenticated)
    DELETE /api/listings/<id>/ -> Delete listing (authenticated)
    """
    queryset = Listing.objects.all()
    serializer_class = ListingSerializer
    permission_classes = [permissions.IsAuthenticatedOrReadOnly]


class BarterOfferListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/barter-offers/ -> List incoming & outgoing barter offers for the authenticated user
    POST /api/barter-offers/ -> Make a barter trade offer (authenticated)
    """
    serializer_class = BarterOfferSerializer
    permission_classes = [permissions.IsAuthenticated]

    def get_queryset(self):
        user = self.request.user
        return BarterOffer.objects.filter(
            Q(listing__seller=user) | Q(offering_user=user)
        ).select_related('listing', 'listing__seller', 'offering_user').order_by('-created_at')

    def perform_create(self, serializer):
        serializer.save(offering_user=self.request.user)


class BarterOfferUpdateView(generics.UpdateAPIView):
    """
    PATCH /api/barter-offers/<id>/ -> Accept, Reject, or Complete a barter offer
    """
    queryset = BarterOffer.objects.all()
    serializer_class = BarterOfferSerializer
    permission_classes = [permissions.IsAuthenticated]

    def patch(self, request, *args, **kwargs):
        offer = self.get_object()
        listing = offer.listing
        if request.user not in (listing.seller, offer.offering_user):
            return Response(
                {"error": "You are not a participant in this barter offer."},
                status=status.HTTP_403_FORBIDDEN,
            )

        new_status = request.data.get('status')
        if new_status not in ['accepted', 'rejected', 'completed']:
            return Response(
                {"error": "Status must be 'accepted', 'rejected', or 'completed'"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        offer.status = new_status
        offer.save()

        if new_status == 'accepted':
            listing.status = 'reserved'
            listing.save()
        elif new_status == 'completed':
            listing.status = 'exchanged'
            listing.save()
            for participant in (listing.seller, offer.offering_user):
                participant.trust_score += 10
                participant.items_exchanged += 1
                participant.save()

        return Response(BarterOfferSerializer(offer).data)


class EWasteCollectionCentersView(APIView):
    """
    GET /api/disposal-centers/?city=Bengaluru&material=Laptops
    GET /api/e-waste-centers/?city=Bengaluru
    Returns authorized collection/disposal points from DisposalCenter model.
    """
    def get(self, request):
        city = request.query_params.get('city', '').strip()
        material = request.query_params.get('material', '').strip().lower()
        queryset = DisposalCenter.objects.all().order_by('city', 'name')
        if city:
            queryset = queryset.filter(city__iexact=city)

        centers = list(queryset)
        if material:
            centers = [
                c for c in centers
                if any(material in str(item).lower() for item in (c.accepted_items or []))
            ]

        serializer = DisposalCenterSerializer(centers, many=True)
        return Response(
            {"total_centers": len(serializer.data), "centers": serializer.data},
            status=status.HTTP_200_OK,
        )
