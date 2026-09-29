from rest_framework.routers import DefaultRouter

from .views import BoutiqueViewSet, CommandeViewSet, CourseViewSet, LivreurViewSet, ProduitViewSet

router = DefaultRouter()
router.register('boutiques', BoutiqueViewSet, basename='boutique')
router.register('produits', ProduitViewSet, basename='produit')
router.register('commandes', CommandeViewSet, basename='commande')
router.register('livreurs', LivreurViewSet, basename='livreur')
router.register('courses', CourseViewSet, basename='course')

urlpatterns = router.urls
