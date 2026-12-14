from django.urls import path
from .views import (
    ListingListCreateView,
    ListingDetailView,
    BarterOfferListCreateView,
    BarterOfferUpdateView,
    EWasteCollectionCentersView,
)

urlpatterns = [
    path('listings/', ListingListCreateView.as_view(), name='listing-list-create'),
    path('listings/<uuid:pk>/', ListingDetailView.as_view(), name='listing-detail'),
    path('barter-offers/', BarterOfferListCreateView.as_view(), name='barter-list-create'),
    path('barter-offers/<uuid:pk>/', BarterOfferUpdateView.as_view(), name='barter-update'),
    path('disposal-centers/', EWasteCollectionCentersView.as_view(), name='disposal-centers'),
    path('e-waste-centers/', EWasteCollectionCentersView.as_view(), name='e-waste-centers'),
]
