from rest_framework import generics, status
from rest_framework.views import APIView
from rest_framework.response import Response
from .models import Listing, BarterOffer, DisposalCenter
from .serializers import ListingSerializer, BarterOfferSerializer, DisposalCenterSerializer


class ListingListCreateView(generics.ListCreateAPIView):
    """
    GET  /api/listings/ -> List all available barter listings (supports ?category=books)
    POST /api/listings/ -> Create a new zero-money barter listing
    """
    serializer_class = ListingSerializer

    def get_queryset(self):
        queryset = Listing.objects.filter(status='available').order_by('-created_at')
        category = self.request.query_params.get('category')
        if category:
            queryset = queryset.filter(category=category)
        return queryset


class ListingDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    GET    /api/listings/<id>/ -> View one listing
    PATCH  /api/listings/<id>/ -> Update listing
    DELETE /api/listings/<id>/ -> Delete listing
    """
    queryset = Listing.objects.all()
    serializer_class = ListingSerializer


class BarterOfferCreateView(generics.CreateAPIView):
    """
    POST /api/barter-offers/ -> Make a barter trade offer
    """
    queryset = BarterOffer.objects.all()
    serializer_class = BarterOfferSerializer


class BarterOfferUpdateView(generics.UpdateAPIView):
    """
    PATCH /api/barter-offers/<id>/ -> Accept, Reject, or Complete a barter offer
    """
    queryset = BarterOffer.objects.all()
    serializer_class = BarterOfferSerializer

    def patch(self, request, *args, **kwargs):
        offer = self.get_object()
        new_status = request.data.get('status')

        if new_status not in ['accepted', 'rejected', 'completed']:
            return Response(
                {"error": "Status must be 'accepted', 'rejected', or 'completed'"},
                status=status.HTTP_400_BAD_REQUEST,
            )

        offer.status = new_status
        offer.save()

        listing = offer.listing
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
    GET /api/e-waste-centers/?city=Bengaluru
    Returns authorized collection/disposal points from DisposalCenter model.
    """
    def get(self, request):
        city = request.query_params.get('city')
        queryset = DisposalCenter.objects.all().order_by('city', 'name')
        if city:
            queryset = queryset.filter(city__iexact=city.strip())
            serializer = DisposalCenterSerializer(queryset, many=True)
            return Response({"city": city, "centers": serializer.data}, status=status.HTTP_200_OK)

        serializer = DisposalCenterSerializer(queryset, many=True)
        return Response(
            {"total_centers": queryset.count(), "centers": serializer.data},
            status=status.HTTP_200_OK,
        )
